import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import { Typography, CircularProgress, Button, TextField, InputAdornment, useTheme } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import React, { useState, useMemo, useEffect, FC, useCallback } from 'react';
import { useAccount, useReadContract } from 'wagmi';
import { formatUnits } from 'viem';
import { vaultConfig } from '@/appconfig/abi/Vault';
import { dispatchError, dispatchSuccess } from 'utils/snackbar';
import { useWriteTransaction } from 'hooks/useWriteTransaction';
import { useRefreshAfterTransaction } from 'hooks/useRefreshAfterTransaction';
import { BalanceReadError } from 'components/BalanceReadError';

import { Vault } from 'types/vaults';
import { TokenIcon } from 'components/TokenIcon';
import { INPUT_DECIMALS } from '@/appconfig';
import { CustomInput } from 'components/CustomInput';
import {
  DECIMALS_SCALE_FACTOR,
  formatAssetOutput,
  normalizePointAmount,
  parseAmountOrZero,
  percentOfAmount,
  truncateDecimals
} from 'utils/formatters';
import { visuallyHidden } from 'utils/a11y';
import { FormattedMessage, useIntl } from 'react-intl';

interface WithdrawProps {
  vaultAddress: string;
  chainId?: number;
  vaultData: Vault;
}

const WithdrawTab: FC<WithdrawProps> = ({ vaultAddress = '', vaultData, chainId }) => {
  const theme = useTheme();
  const intl = useIntl();
  const [inputAmount, setInputAmount] = useState('');
  const [activePercentage, setActivePercentage] = useState<number | null>(null);
  const navigate = useNavigate();
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [txError, setTxError] = useState<string | null>(null);
  const { address: userAddress } = useAccount();

  // Use transaction hooks
  const {
    sendTransaction: writeWithdraw,
    txState: withdrawTxState,
    txHash: withdrawTxHash,
    isCompleted: isWithdrawCompleted,
    resetTx: resetWithdrawTx
  } = useWriteTransaction();

  // Handle withdraw transaction
  const handleWithdraw = useCallback(async () => {
    if (!userAddress || !vaultAddress || !withdrawAmount || parseFloat(withdrawAmount) <= 0) {
      return;
    }

    setTxError(null);

    if (!vaultData) {
      setTxError(intl.formatMessage({ id: 'tx.vaultDataUnavailable' }));
      return;
    }

    // Reset error states if trying again
    if (withdrawTxState === 'error') {
      resetWithdrawTx();
    }

    const assetDecimals = vaultData.asset.decimals;

    const amountBN = parseAmountOrZero(withdrawAmount, assetDecimals);

    console.log('Attempting withdrawal with amount:', withdrawAmount, 'Wei:', amountBN.toString());

    try {
      // This only sends the transaction to the network, doesn't mean it's confirmed
      // No success notification here - we'll notify only after blockchain confirmation
      writeWithdraw({
        abi: vaultConfig.abi,
        chainId,
        address: vaultAddress as `0x${string}`,
        functionName: 'withdraw',
        args: [amountBN, userAddress as `0x${string}`, userAddress as `0x${string}`]
      });

      // Log that we've started the transaction process, but don't notify user yet
      console.log('Withdrawal transaction initiated');
    } catch (error) {
      console.error('Error initiating withdrawal:', error);
      setTxError(
        intl.formatMessage(
          { id: 'withdrawVault.failedWithReason' },
          { message: error instanceof Error ? error.message : intl.formatMessage({ id: 'tx.unknownError' }) }
        )
      );
      dispatchError(intl.formatMessage({ id: 'withdrawVault.initiateError' }, { symbol: vaultData.asset.symbol }));
    }
  }, [userAddress, vaultAddress, withdrawAmount, vaultData, withdrawTxState, resetWithdrawTx, writeWithdraw, chainId, intl]);

  // Read user's vault balance
  // Re-reads the vault balance (here and in the page header) and the token balance after a withdrawal.
  const refreshAfterTransaction = useRefreshAfterTransaction(chainId);

  const {
    data: vaultBalance,
    isError: isVaultBalanceError,
    refetch: refetchVaultBalance
  } = useReadContract({
    abi: vaultConfig.abi,
    chainId,
    address: vaultAddress as `0x${string}` | undefined,
    functionName: 'maxWithdraw',
    args: userAddress ? [userAddress] : undefined,
    query: {
      enabled: !!userAddress && !!vaultAddress
    }
  });

  // Handle success/error notifications only after blockchain confirmation
  useEffect(() => {
    // For submitted transactions, just log but don't notify user yet
    if (withdrawTxState === 'submitted') {
      console.log('Withdrawal transaction submitted:', withdrawTxHash);
    }
    // Only show success notification after the transaction is confirmed on blockchain
    else if (withdrawTxState === 'confirmed') {
      // Update UI and show success message
      setWithdrawAmount('');

      // Show success notification only after blockchain confirmation
      dispatchSuccess(
        intl.formatMessage(
          { id: 'withdrawVault.success' },
          { symbol: vaultData?.asset.symbol || intl.formatMessage({ id: 'common.token' }) }
        )
      );
      console.log('Withdrawal confirmed on blockchain!');

      // After successful withdrawal, refresh the vault balance now and a few blocks later
      refreshAfterTransaction();

      // Reset the transaction state to enable the percentage buttons
      resetWithdrawTx();
    }
    // Handle error state
    else if (withdrawTxState === 'error') {
      dispatchError(
        intl.formatMessage(
          { id: 'withdrawVault.error' },
          { symbol: vaultData?.asset.symbol || intl.formatMessage({ id: 'common.tokenLower' }) }
        )
      );
      setTxError(intl.formatMessage({ id: 'withdrawVault.errorRetry' }));
      console.error('Withdrawal transaction failed');
    }
  }, [withdrawTxState, withdrawTxHash, refreshAfterTransaction, vaultData?.asset.symbol, resetWithdrawTx, intl]);

  // Reset form after confirmed withdrawal
  useEffect(() => {
    if (isWithdrawCompleted) {
      setWithdrawAmount('');
      // Reset transaction state after the transaction is completed
      resetWithdrawTx();
    }
  }, [isWithdrawCompleted, resetWithdrawTx]);

  // Format vault balance for display
  const formattedVaultBalance = useMemo(() => {
    if (!vaultBalance || !vaultData) return '0';
    return formatUnits(vaultBalance as bigint, vaultData.asset.decimals);
  }, [vaultBalance, vaultData]);

  // Get button text based on transaction states
  const getButtonText = useCallback(() => {
    if (!withdrawAmount) {
      return intl.formatMessage({ id: 'common.enterAmount' });
    }

    if (withdrawTxState === 'submitting' || withdrawTxState === 'submitted') {
      return intl.formatMessage({ id: 'withdrawVault.pending' });
    }
    if (withdrawTxState === 'error') {
      return intl.formatMessage({ id: 'withdrawVault.failed' });
    }
    if (withdrawTxState === 'confirmed') {
      return intl.formatMessage({ id: 'withdrawVault.successState' });
    }

    return intl.formatMessage({ id: 'withdrawVault.button' });
  }, [withdrawAmount, withdrawTxState, intl]);

  // Determine if button should be disabled
  const isButtonDisabled = useCallback(() => {
    if (!withdrawAmount || parseFloat(withdrawAmount) <= 0) return true;

    // Disable during transactions
    if (withdrawTxState === 'submitting' || withdrawTxState === 'submitted') return true;

    // Disable when withdraw is already completed
    return withdrawTxState === 'confirmed';
  }, [withdrawAmount, withdrawTxState]);

  // Determine if input and percentage buttons should be disabled
  const isInputDisabled = withdrawTxState === 'submitting' || withdrawTxState === 'submitted';

  // Handle percentage button clicks with better formatting
  const handleWithdrawPercentClick = useCallback(
    (percent: number) => {
      const value = percentOfAmount((vaultBalance as bigint | undefined) ?? 0n, percent, vaultData?.asset?.decimals ?? 0);

      // The exact amount goes into the transaction; the field shows it cut to INPUT_DECIMALS.
      setWithdrawAmount(value);
      setInputAmount(formatAssetOutput(truncateDecimals(value, INPUT_DECIMALS)));

      // Set active percentage
      setActivePercentage(percent);
      // Reset transaction states if changing amount
      if (withdrawTxState === 'error' || withdrawTxState === 'confirmed') {
        resetWithdrawTx();
      }
    },
    [vaultBalance, vaultData?.asset?.decimals, withdrawTxState, resetWithdrawTx]
  );

  const assetSymbol = vaultData?.asset?.symbol || intl.formatMessage({ id: 'common.tokenLower' });
  const exceedsBalance = !!withdrawAmount && parseFloat(withdrawAmount) > parseFloat(formattedVaultBalance);
  // Surfaced to assistive tech / automation only: the visual design has no slot
  // for these messages, but the state itself is real and must be machine readable.
  const statusMessage =
    txError || (exceedsBalance ? intl.formatMessage({ id: 'withdrawVault.exceedsBalance' }, { symbol: assetSymbol }) : '');

  if (!vaultData) {
    return (
      <Box sx={{ padding: 2 }}>
        <Typography variant="h5" component="p" role="alert" color="error">
          <FormattedMessage id="vault.notFound" />
        </Typography>
        <CircularProgress aria-label={intl.formatMessage({ id: 'vault.loadingData' })} />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, padding: 0 }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          p: { xs: 2, sm: 2.5 },
          bgcolor: theme.palette.background.default,
          borderRadius: 'var(--r-card)'
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 1.5
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 0.5
            }}
          >
            <Typography variant="body2" color="text.main" fontWeight="bold" sx={{ typography: 'overline', color: 'text.secondary' }}>
              <FormattedMessage id="withdrawVault.title" />
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              <FormattedMessage id="withdrawVault.amountLabel" />
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1
            }}
          >
            {vaultData.asset.symbol && (
              <TokenIcon
                sx={{ flexShrink: 0 }}
                avatarProps={{ sx: { width: 45, height: 45 }, alt: '' }}
                symbol={vaultData.asset.symbol}
              />
            )}
            <Typography fontWeight="bold">{vaultData.asset.symbol || intl.formatMessage({ id: 'common.na' })}</Typography>
          </Box>
        </Box>
        <CustomInput
          autoFocus
          type="text"
          fullWidth
          value={inputAmount}
          onChange={(e) => {
            let val = formatAssetOutput(e.target.value);
            // State keeps the dot form: parseFloat("0,5") is 0 and would keep the button disabled.
            setWithdrawAmount(normalizePointAmount(val));
            setInputAmount(val);
            // Clear active percentage when user manually enters a value
            if (activePercentage !== null) {
              setActivePercentage(null);
            }
            if (withdrawTxState === 'error' || withdrawTxState === 'confirmed') {
              resetWithdrawTx();
            }
          }}
          disabled={isInputDisabled}
          placeholder="0"
          inputProps={{
            inputMode: 'decimal',
            pattern: '[0-9]*,?[0-9]*',
            id: 'vault-withdraw-amount',
            'aria-label': intl.formatMessage({ id: 'withdrawVault.inputAria' }, { symbol: assetSymbol }),
            'aria-describedby': 'vault-withdraw-limit vault-withdraw-status',
            'aria-invalid': exceedsBalance || undefined
          }}
        />

        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handleWithdrawPercentClick(25)}
            disabled={isInputDisabled}
            aria-pressed={activePercentage === 25}
            aria-label={intl.formatMessage({ id: 'withdrawVault.percentAria' }, { percent: 25, symbol: assetSymbol })}
          >
            25%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handleWithdrawPercentClick(50)}
            disabled={isInputDisabled}
            aria-pressed={activePercentage === 50}
            aria-label={intl.formatMessage({ id: 'withdrawVault.percentAria' }, { percent: 50, symbol: assetSymbol })}
          >
            50%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handleWithdrawPercentClick(75)}
            disabled={isInputDisabled}
            aria-pressed={activePercentage === 75}
            aria-label={intl.formatMessage({ id: 'withdrawVault.percentAria' }, { percent: 75, symbol: assetSymbol })}
          >
            75%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handleWithdrawPercentClick(100)}
            disabled={isInputDisabled}
            aria-pressed={activePercentage === 100}
            aria-label={intl.formatMessage({ id: 'withdrawVault.maxAria' }, { symbol: assetSymbol })}
          >
            <FormattedMessage id="common.max" />
          </Button>
        </Box>
      </Box>
      <Box
        sx={{
          width: '100%',
          p: { xs: 2, sm: 2.5 },
          bgcolor: 'var(--surface3)',
          borderRadius: 'var(--r-card)'
        }}
      >
        <Box
          id="vault-withdraw-limit"
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            width: '100%',
            margin: '10px 0'
          }}
        >
          <Typography variant="h4" fontWeight="normal" sx={{ typography: 'body2', color: 'text.secondary' }}>
            <FormattedMessage id="common.withdrawable" />
          </Typography>
          <Typography variant="h4" fontWeight="normal" sx={{ typography: 'body1', fontWeight: 500, textAlign: 'end' }}>
            {formatAssetOutput(Number(formattedVaultBalance).toFixed(vaultData.asset.decimals / DECIMALS_SCALE_FACTOR))}{' '}
            {vaultData.asset.symbol}
          </Typography>
        </Box>
        <BalanceReadError id="vault-withdraw-limit-error" isError={isVaultBalanceError} onRetry={refetchVaultBalance} />
        <Box id="vault-withdraw-status" role="alert" sx={visuallyHidden}>
          {statusMessage}
        </Box>
        <Button
          variant="contained"
          color="primary"
          onClick={handleWithdraw}
          disabled={isButtonDisabled()}
          sx={{ width: '100%', mt: 2 }}
        >
          {getButtonText()}
        </Button>
      </Box>
    </Box>
  );
};

export default WithdrawTab;
