import {
  TransactionNotFoundError,
  TransactionReceiptNotFoundError,
  zeroHash,
  type Client,
  type GetTransactionReturnType,
  type Hash,
  type TransactionReceipt
} from 'viem';
import { getBlock, getBlockNumber, getTransaction, getTransactionCount, getTransactionReceipt } from 'viem/actions';
import { tempo } from 'viem/chains';
import type { ApprovalRequest } from 'hooks/useAllowanceCheck';

export interface ReceiptRetry {
  hash: Hash;
  retry: () => void;
}

// The mutation keeps its request until settlement. An old retry button
// cannot wake another check, even for the same token and spender.
const retries = new WeakMap<ApprovalRequest, ReceiptRetry>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export function subscribeReceiptRetry(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const receiptRetry = (request?: ApprovalRequest) => request && retries.get(request);

// Search backwards from the tip so short gaps only require recent state.
export async function nonceBlock(tip: bigint, spent: (block: bigint) => Promise<boolean>) {
  if (!(await spent(tip))) return;
  let high = tip;
  let step = 1n;
  while (high >= step && (await spent(high - step))) {
    high -= step;
    step *= 2n;
  }
  let low = high >= step ? high - step + 1n : 0n;
  while (low < high) {
    const mid = (low + high) / 2n;
    if (await spent(mid)) high = mid;
    else low = mid + 1n;
  }
  return high;
}

type Read = <T>(run: () => Promise<T>) => Promise<T>;

// A transaction count can only identify a replacement for an ordinary
// Ethereum nonce. Keyed and expiring nonces have independent sequences.
function ordinaryNonce(tx: GetTransactionReturnType) {
  return (
    !('nonceKey' in tx) &&
    ['legacy', 'eip2930', 'eip1559', 'eip4844', 'eip7702'].includes(tx.type) &&
    Number.isSafeInteger(tx.nonce) &&
    tx.nonce >= 0
  );
}

async function minedReceipt(client: Client, hash: Hash, within: Read) {
  const receipt = await within(() => getTransactionReceipt(client, { hash }));
  if (
    receipt.transactionHash?.toLowerCase() !== hash.toLowerCase() ||
    typeof receipt.blockNumber !== 'bigint' ||
    receipt.blockNumber <= 0n ||
    receipt.blockHash === zeroHash ||
    !/^0x[0-9a-f]{64}$/i.test(receipt.blockHash) ||
    (receipt.status !== 'success' && receipt.status !== 'reverted') ||
    !Array.isArray(receipt.logs)
  ) {
    throw new Error('Incomplete or mismatched approval receipt');
  }
  return receipt;
}

async function minedReplacement(client: Client, original: GetTransactionReturnType, within: Read) {
  const { from, nonce } = original;
  const tip = await within(() => getBlockNumber(client, { cacheTime: 0 }));
  const blockNumber = await nonceBlock(
    tip,
    async (height) => (await within(() => getTransactionCount(client, { address: from, blockNumber: height }))) > nonce
  );
  if (blockNumber === undefined) return;
  const block = await within(() => getBlock(client, { blockNumber, includeTransactions: true }));
  const match = block.transactions.find((tx) => ordinaryNonce(tx) && tx.nonce === nonce && tx.from.toLowerCase() === from.toLowerCase());
  if (!match) throw new Error('No transaction matches the observed sender and nonce');
  const receipt = await minedReceipt(client, match.hash, within);
  if (receipt.blockHash !== block.hash || receipt.blockNumber !== blockNumber) throw new Error('Inconsistent replacement receipt');
  return receipt;
}

// One reader per wallet submission. Retain the observed nonce across
// attempts, but never leave a block watcher or a poll running between them.
export function approvalReader(client: Client) {
  let original: GetTransactionReturnType | undefined;
  return async ({ hash, timeout }: { hash: Hash; timeout: number }) => {
    const end = performance.now() + timeout;
    const expired = new Error('Approval receipt check timed out');
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pause: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(expired), timeout);
    });
    // Race each individual call. A late RPC response cannot resume this
    // loop or start the next step in the replacement lookup.
    const within: Read = async (run) => {
      if (performance.now() >= end) throw expired;
      return Promise.race([run(), limit]);
    };

    try {
      for (;;) {
        try {
          return await minedReceipt(client, hash, within);
        } catch (error) {
          if (!(error instanceof TransactionReceiptNotFoundError)) throw error;
        }
        if (!original && client.chain?.id !== tempo.id) {
          try {
            const tx = await within(() => getTransaction(client, { hash }));
            if (tx.hash?.toLowerCase() !== hash.toLowerCase()) throw new Error('Mismatched approval transaction');
            original = tx;
          } catch (error) {
            if (!(error instanceof TransactionNotFoundError)) throw error;
          }
        }
        if (original && ordinaryNonce(original)) {
          const mined = await minedReplacement(client, original, within);
          if (mined) return mined;
        }
        await within(
          () =>
            new Promise<void>((resolve) => {
              pause = setTimeout(resolve, client.pollingInterval);
            })
        );
      }
    } finally {
      clearTimeout(timer);
      clearTimeout(pause);
    }
  };
}

export async function waitForApproval(
  request: ApprovalRequest,
  hash: Hash,
  read: (options: { hash: Hash; timeout: number }) => Promise<TransactionReceipt>
) {
  for (;;) {
    try {
      return await read({ hash, timeout: 180_000 });
    } catch (error) {
      console.error('Approval receipt unavailable', error);
      // Stop polling but keep the mutation pending. Only the receipt read
      // can be retried here. This function has no access to the wallet.
      await new Promise<void>((resolve) => {
        const retry = () => {
          if (retries.get(request)?.retry !== retry) return;
          retries.delete(request);
          notify();
          resolve();
        };
        retries.set(request, { hash, retry });
        notify();
      });
    }
  }
}
