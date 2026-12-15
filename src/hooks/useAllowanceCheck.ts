import { useSyncExternalStore } from 'react';
import type { QueryClient, UseQueryResult } from '@tanstack/react-query';
import { allowanceRefresh, subscribeAllowanceRefresh } from 'utils/onchainQueries';
import {
  encodeFunctionData,
  erc20Abi,
  getAddress,
  isAddress,
  parseAbi,
  parseEventLogs,
  zeroAddress,
  type Address,
  type TransactionReceipt
} from 'viem';
import { mainnet } from 'viem/chains';
import { useAccount, useReadContract } from 'wagmi';

// Receipts change the token's allowance for every amount. Inactive
// queries can finish later, so only reads started in the new generation
// may become current. No permission or balance is cached here.
let generation = 0;
let ethereumReceiptBlock = 0n;
const listeners = new Set<() => void>();
const snapshot = () => generation;
const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};

export function refreshAllowances(receipt?: unknown) {
  if (
    receipt &&
    typeof receipt === 'object' &&
    'chainId' in receipt &&
    receipt.chainId === mainnet.id &&
    'blockNumber' in receipt &&
    typeof receipt.blockNumber === 'bigint' &&
    receipt.blockNumber > ethereumReceiptBlock
  ) {
    ethereumReceiptBlock = receipt.blockNumber;
  }
  generation += 1;
  for (const notify of listeners) notify();
  return generation;
}

export interface ApprovalRequest {
  account: Address;
  address: Address;
  chainId: number;
  abi: typeof erc20Abi;
  functionName: 'approve';
  args: readonly [Address, bigint];
}

export interface AllowanceInput {
  owner?: string;
  token?: string;
  spender?: string;
  chainId?: number;
  input: string;
  settled: string;
  amount: bigint | null;
  balance: Pick<UseQueryResult, 'data' | 'isSuccess' | 'isPlaceholderData' | 'fetchStatus'>;
  spendAmount?: bigint;
  approvalAmount?: bigint;
  pendingApproval?: ApprovalRequest;
  required?: boolean;
}

const valid = (address?: string): address is Address => !!address && address !== zeroAddress && isAddress(address, { strict: false });
const normalize = (address?: string) => (valid(address) ? getAddress(address) : undefined);

// All amounts and all forms that draw on one allowance share a pending write.
export const approvalKey = ({ chainId, owner, token, spender }: AllowanceInput) =>
  ['tokenApproval', chainId, owner?.toLowerCase(), token?.toLowerCase(), spender?.toLowerCase()] as const;

export function findPendingApproval(client: QueryClient, input: AllowanceInput) {
  return client.getMutationCache().find<unknown, Error, ApprovalRequest>({
    mutationKey: approvalKey(input),
    exact: true,
    status: 'pending'
  })?.state.variables;
}

const ethereumUsdt = '0xdac17f958d2ee523a2206206994597c13d831ec7';
const isUsdt = (chainId?: number, token?: string) => chainId === mainnet.id && token?.toLowerCase() === ethereumUsdt;
const allowanceReadAbi = [
  ...erc20Abi,
  ...parseAbi(['function aggregate((address target, bytes callData)[] calls) view returns (uint256, bytes[])'])
] as const;

// A successful replacement can be a cancellation. A wallet may also
// change the grant amount. Only a zero Approval proves a reset.
export function approvalConfirmed(request: ApprovalRequest, receipt?: Pick<TransactionReceipt, 'logs' | 'status'>) {
  if (receipt?.status !== 'success') return false;
  const [spender, amount] = request.args;
  return parseEventLogs({ abi: erc20Abi, eventName: 'Approval', logs: receipt.logs }).some(
    ({ address, args }) =>
      address.toLowerCase() === request.address.toLowerCase() &&
      args.owner.toLowerCase() === request.account.toLowerCase() &&
      args.spender.toLowerCase() === spender.toLowerCase() &&
      (args.value === 0n) === (amount === 0n)
  );
}

// Multicall3 returns the height and the token's answer in the same eth_call.
// A separate block-number read could hit a different RPC behind a balancer.
function observedAllowance(data: unknown, minimumBlock: bigint): bigint | undefined {
  if (!Array.isArray(data) || typeof data[0] !== 'bigint' || data[0] < minimumBlock) return;
  const result = data[1]?.[0];
  if (typeof result === 'string' && /^0x[0-9a-f]{64}$/i.test(result)) return BigInt(result);
}

export function useAllowanceCheck(params: AllowanceInput) {
  const { chainId, input, settled, amount, approvalAmount, pendingApproval, required = true } = params;
  const owner = normalize(params.owner);
  const token = normalize(params.token);
  const spender = normalize(params.spender);
  const account = useAccount();
  const chain = chainId;
  const readGeneration = useSyncExternalStore(subscribe, snapshot, snapshot);
  const editing = input !== '' && input !== settled;
  const positive = !!input && !editing && amount !== null && amount > 0n;
  const payer = !!owner && account.address?.toLowerCase() === owner.toLowerCase();
  const context = payer && !!chain && account.chainId === chain;
  const enabled = required && positive && context && !!token && !!spender;
  const scopeKey = [chain, owner, token, spender, amount].join(':');
  const identity = `allowance:${scopeKey}:${readGeneration}`;
  const blockState = useSyncExternalStore(
    subscribeAllowanceRefresh,
    () => allowanceRefresh(identity),
    () => 'idle' as const
  );
  const usdt = isUsdt(chain, token);
  // A reset revokes a usable allowance. Require a settled balance covering
  // the spend, which can be smaller than the Max repayment approval.
  const { balance, spendAmount = amount } = params;
  const funded =
    !usdt ||
    (balance.isSuccess &&
      balance.fetchStatus === 'idle' &&
      !balance.isPlaceholderData &&
      typeof balance.data === 'bigint' &&
      spendAmount !== null &&
      spendAmount > 0n &&
      balance.data >= spendAmount);
  const args = owner && spender ? ([owner, spender] as const) : undefined;
  const minimumBlock = usdt ? ethereumReceiptBlock : 0n;
  const read =
    minimumBlock > 0n && args
      ? ({
          address: mainnet.contracts.multicall3.address,
          functionName: 'aggregate',
          args: [[{ target: ethereumUsdt, callData: encodeFunctionData({ abi: erc20Abi, functionName: 'allowance', args }) }]]
        } as const)
      : ({ address: token, functionName: 'allowance', args } as const);
  const query = useReadContract({
    ...read,
    abi: allowanceReadAbi,
    chainId: chain,
    scopeKey: identity,
    query: { enabled: enabled && blockState !== 'held', staleTime: 0, placeholderData: undefined }
  });

  // A previous successful response can remain on the query during a failed refresh.
  const paused = query.fetchStatus === 'paused';
  const pending =
    enabled &&
    !paused &&
    blockState !== 'retry' &&
    blockState !== 'held' &&
    Boolean(blockState === 'pending' || query.isFetching || query.isPending);
  const value = minimumBlock > 0n ? observedAllowance(query.data, minimumBlock) : query.data;
  const current =
    enabled &&
    !pendingApproval &&
    blockState === 'idle' &&
    !pending &&
    !paused &&
    !query.isError &&
    query.isSuccess &&
    !query.isPlaceholderData &&
    typeof value === 'bigint' &&
    value >= 0n;
  // Ethereum USDT rejects a nonzero-to-nonzero approval. Build one request
  // from the same payer, token and spender as the current allowance read.
  const grant = approvalAmount ?? amount;
  const isApproved = required ? current && funded && amount !== null && value >= amount : positive && context;
  const approvalRequest: ApprovalRequest | undefined =
    current && funded && !isApproved && amount !== null && grant !== null && grant >= amount
      ? {
          account: owner,
          address: token,
          chainId: chain,
          abi: erc20Abi,
          functionName: 'approve',
          args: [spender, usdt && value > 0n ? 0n : grant]
        }
      : undefined;

  return {
    ready: isApproved || !!approvalRequest,
    allowanceChecking: editing || pending,
    allowanceError: enabled && !pendingApproval && !pending && !current,
    isApproved,
    approvalRequest,
    allowanceValue: current ? value : undefined,
    refetchAllowance: refreshAllowances,
    readGeneration,
    scopeKey
  };
}
