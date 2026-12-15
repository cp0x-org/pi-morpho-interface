import { useCallback, useSyncExternalStore } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useIntl } from 'react-intl';
import { useConfig, useWriteContract } from 'wagmi';
import { approvalReader, receiptRetry, subscribeReceiptRetry, waitForApproval } from 'utils/approvalReceipt';
import { dispatchError, dispatchSuccess } from 'utils/snackbar';
import {
  approvalConfirmed,
  approvalKey,
  findPendingApproval,
  refreshAllowances,
  useAllowanceCheck,
  type AllowanceInput,
  type ApprovalRequest
} from './useAllowanceCheck';
import type { TxState } from './useWriteTransaction';

interface TokenApprovalInput extends AllowanceInput {
  symbol?: string;
  setTxError: (message: string) => void;
}

export function useTokenApproval({ symbol, setTxError, ...input }: TokenApprovalInput) {
  const intl = useIntl();
  const config = useConfig();
  const client = useQueryClient();
  const subscribe = useCallback((notify: () => void) => client.getMutationCache().subscribe(notify), [client]);
  const pending = useSyncExternalStore(subscribe, () => findPendingApproval(client, input));
  const recovery = useSyncExternalStore(subscribeReceiptRetry, () => receiptRetry(pending));
  const check = useAllowanceCheck({ ...input, pendingApproval: pending });
  const { writeContractAsync, isPending: signing } = useWriteContract({ mutation: { retry: false, networkMode: 'always' } });

  // The mutation outlives its form. Keep the allowance locked from the
  // wallet prompt through the receipt, even if the user changes tabs.
  const approval = useMutation({
    mutationKey: approvalKey(input),
    retry: false,
    networkMode: 'always',
    mutationFn: async (request: ApprovalRequest) => {
      const reader = config.getClient({ chainId: request.chainId });
      const hash = await writeContractAsync(request);
      // viem returns reverted receipts. A revert is conclusive, unlike an
      // RPC exception. Advance the read generation before unlocking either way.
      const receipt = await waitForApproval(request, hash, approvalReader(reader));
      refreshAllowances({ chainId: request.chainId, blockNumber: receipt.blockNumber });
      if (!approvalConfirmed(request, receipt)) throw new Error('Missing matching approval event');
    },
    onSuccess: (_, request) => {
      const id = request.args[1] === 0n ? 'tx.resetApprovalSuccess' : 'tx.approveSuccess';
      dispatchSuccess(intl.formatMessage({ id }, { symbol: symbol || intl.formatMessage({ id: 'common.token' }) }));
    },
    onError: (error, request) => {
      console.error('Token approval failed', error);
      const reset = request.args[1] === 0n;
      const id = reset ? 'tx.resetApprovalError' : 'tx.approveError';
      const message = intl.formatMessage({ id }, { symbol: symbol || intl.formatMessage({ id: 'common.tokenLower' }) });
      dispatchError(message);
    }
  });

  const sendApproval = () => {
    if (!check.approvalRequest || findPendingApproval(client, input)) return;
    // The notification belongs to the transaction. Only the observer for
    // this wallet and spender may update the current form's inline status.
    approval.mutate(check.approvalRequest, {
      onError: (_, request) => {
        setTxError(intl.formatMessage({ id: request.args[1] === 0n ? 'tx.resetApprovalError' : 'tx.approveRetry' }));
      }
    });
  };
  const txState: TxState = pending ? (signing ? 'submitting' : 'submitted') : approval.isError ? 'error' : 'idle';
  const reset = (pending ?? check.approvalRequest)?.args[1] === 0n;

  return {
    ...check,
    approveTx: {
      txState,
      recovery,
      resetTx: approval.reset,
      sendApproval,
      stepLabel: reset
        ? intl.formatMessage({ id: pending ? 'common.resettingApproval' : 'common.resetApproval' })
        : pending && !input.input
          ? intl.formatMessage({ id: 'common.approving' })
          : undefined
    }
  };
}
