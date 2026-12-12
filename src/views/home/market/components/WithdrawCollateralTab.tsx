import Box from '@mui/material/Box';
import { Typography } from '@mui/material';
import Button from '@mui/material/Button';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { MarketInterface } from 'types/market';
import { useAccount } from 'wagmi';
import { formatUnits, parseUnits } from 'viem';
import { morphoContractConfig } from '@/appconfig/abi/Morpho';
import { AccrualPosition, MarketParams } from '@morpho-org/blue-sdk';
import { useWriteTransaction } from 'hooks/useWriteTransaction';
import { dispatchError, dispatchSuccess } from 'utils/snackbar';
import { TokenIcon } from 'components/TokenIcon';
import { CustomInput } from 'components/CustomInput';
import { useTheme } from '@mui/material/styles';
import { INPUT_DECIMALS, getMorphoAddress } from '@/appconfig';
import { formatAssetOutput, normalizePointAmount } from 'utils/formatters';
import { visuallyHidden } from 'utils/a11y';
import { FormattedMessage, useIntl } from 'react-intl';
import Divider from '@mui/material/Divider';
import { SAFETY_FACTOR_BPS } from 'utils/midnight';

interface WithdrawTabProps {
  market: MarketInterface;
  chainId: number;
  marketParams: MarketParams | null;
  accrualPosition: AccrualPosition | null;
  marketId: string;
  onSuccess?: () => void;

  onBorrowAmountChange: (amount: bigint) => void;
  onCollateralAmountChange: (amount: bigint) => void;
}

export default function WithdrawCollateralTab({
  market,
  chainId,
  marketParams,
  accrualPosition,
  marketId,
  onCollateralAmountChange,
  onSuccess
}: WithdrawTabProps) {
  // Internal state management
  const theme = useTheme();
  const intl = useIntl();
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [inputAmount, setInputAmount] = useState('');
  const [activePercentage, setActivePercentage] = useState<number | null>(null);
  const { address: userAddress } = useAccount();
  const morphoAddress = getMorphoAddress(chainId);
  const [txError, setTxError] = useState<string | null>(null);
  // Use the custom transaction hook
  const { sendTransaction, txState, txError: txRawError, isCompleted, resetTx } = useWriteTransaction();

  const collateralDecimals = market?.collateralAsset?.decimals ?? 0;
  const withdrawableCollateral = accrualPosition?.withdrawableCollateral ?? 0n;
  // Withdrawing right up to the liquidation limit leaves nothing for the interest that accrues before the
  // transaction lands or for the oracle moving, so it reverts; and a position left at the limit is liquidatable
  // anyway. Keep the same 6% of headroom as BorrowTab and the fixed-rate forms. Without debt it is all collateral.
  const safeWithdrawableCollateral = useMemo(() => {
    if (!accrualPosition) return 0n;
    const maxLtv = (accrualPosition.market.params.lltv * SAFETY_FACTOR_BPS) / 10_000n;
    return accrualPosition.market.getWithdrawableCollateral(accrualPosition, { maxLtv }) ?? 0n;
  }, [accrualPosition]);

  // Limits are compared in base units: going through floats lets an 18-decimal amount round up past the limit.
  const withdrawAmountBN = useMemo(() => {
    try {
      return withdrawAmount ? parseUnits(normalizePointAmount(withdrawAmount), collateralDecimals) : 0n;
    } catch {
      return 0n;
    }
  }, [withdrawAmount, collateralDecimals]);

  useEffect(() => {
    if (!market) {
      console.log('Market data not available');
      return;
    }

    let amount = withdrawAmount ? normalizePointAmount(withdrawAmount) : '0';

    const assetDecimals = market.collateralAsset.decimals;
    const amountBN = parseUnits(amount, assetDecimals);
    // const amountFloat = parseFloat(amount);
    // const multiplier = Math.pow(10, assetDecimals);
    // const roundedAmount = Math.floor(amountFloat * multiplier) / multiplier;
    // const amountBN = BigInt(Math.floor(roundedAmount * 10 ** assetDecimals));
    onCollateralAmountChange(-amountBN);
  }, [withdrawAmount, market]);

  // Handle successful transaction completion
  useEffect(() => {
    if (isCompleted && txState === 'confirmed') {
      dispatchSuccess(
        intl.formatMessage({ id: 'withdrawCollateral.success' }, { amount: withdrawAmount, symbol: market.collateralAsset.symbol })
      );
      setWithdrawAmount('');

      // Call onSuccess to refresh the position data
      if (onSuccess) {
        onSuccess();
      }

      resetTx();
    }
  }, [isCompleted, txState, withdrawAmount, market.collateralAsset.symbol, onSuccess, resetTx, intl]);

  // Handle transaction errors
  useEffect(() => {
    if (txState === 'error' && txRawError) {
      dispatchError(intl.formatMessage({ id: 'withdrawCollateral.error' }));
      setTxError(intl.formatMessage({ id: 'withdrawCollateral.error' }));
    }
  }, [txState, txRawError, intl]);

  // Handle withdraw collateral
  const handleWithdraw = async () => {
    if (!userAddress || !marketId || !withdrawAmount || parseFloat(normalizePointAmount(withdrawAmount)) <= 0) {
      return;
    }

    if (!market || !marketParams || !morphoAddress) {
      dispatchError(intl.formatMessage({ id: 'tx.marketNotFound' }));
      return;
    }
    try {
      // Execute transaction using the custom hook
      await sendTransaction({
        address: morphoAddress as `0x${string}`,
        abi: morphoContractConfig.abi,
        chainId,
        functionName: 'withdrawCollateral',
        args: [
          {
            loanToken: marketParams.loanToken,
            collateralToken: marketParams.collateralToken,
            oracle: marketParams.oracle,
            irm: marketParams.irm,
            lltv: marketParams.lltv
          },
          withdrawAmountBN,
          userAddress as `0x${string}`,
          userAddress as `0x${string}`
        ]
      });
    } catch (error) {
      console.error('Error withdrawing collateral:', error);
      const message = error instanceof Error ? error.message : String(error);
      dispatchError(intl.formatMessage({ id: 'withdrawCollateral.errorWithReason' }, { message }));
      setTxError(intl.formatMessage({ id: 'withdrawCollateral.errorWithReason' }, { message }));
    }
  };

  // Handle percentage button clicks
  const handlePercentClick = useCallback(
    (percent: number) => {
      const value = formatUnits((safeWithdrawableCollateral * BigInt(percent)) / 100n, collateralDecimals);
      const [whole, fraction] = value.split('.');

      // The exact amount goes into the transaction; the field shows it cut to INPUT_DECIMALS, never rounded up.
      setWithdrawAmount(value);
      setInputAmount(formatAssetOutput(fraction ? `${whole}.${fraction.slice(0, INPUT_DECIMALS)}` : whole));

      // Set active percentage
      setActivePercentage(percent);
    },
    [safeWithdrawableCollateral, collateralDecimals]
  );

  // Determine if the button should be disabled
  const isButtonDisabled =
    !marketParams ||
    !morphoAddress ||
    withdrawAmountBN <= 0n ||
    withdrawAmountBN > safeWithdrawableCollateral ||
    txState === 'submitting' ||
    txState === 'submitted';

  // Determine button text based on transaction state
  const getButtonText = () => {
    switch (txState) {
      case 'submitting':
        return intl.formatMessage({ id: 'common.preparingTransaction' });
      case 'submitted':
        return intl.formatMessage({ id: 'common.withdrawing' });
      default:
        return intl.formatMessage({ id: 'common.withdraw' });
    }
  };

  const isTransactionInProgress = txState === 'submitting' || txState === 'submitted';
  const collateralSymbol = market?.collateralAsset?.symbol || intl.formatMessage({ id: 'common.tokenLower' });
  const exceedsWithdrawable = withdrawAmountBN > withdrawableCollateral;
  const exceedsSafeLimit = withdrawAmountBN > safeWithdrawableCollateral;
  // Surfaced to assistive tech / automation only: the visual design has no slot
  // for these messages, but the state itself is real and must be machine readable.
  const statusMessage =
    txError ||
    (exceedsWithdrawable
      ? intl.formatMessage({ id: 'withdrawCollateral.exceeds' }, { symbol: collateralSymbol })
      : exceedsSafeLimit
        ? intl.formatMessage({ id: 'withdrawCollateral.exceedsSafeLimit' }, { symbol: collateralSymbol })
        : '');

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
              <FormattedMessage id="withdrawCollateral.title" />
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              <FormattedMessage id="withdrawCollateral.amountLabel" />
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1
            }}
          >
            {market.collateralAsset?.symbol && (
              <TokenIcon
                sx={{ flexShrink: 0 }}
                avatarProps={{ sx: { width: 45, height: 45 }, alt: '' }}
                symbol={market.collateralAsset?.symbol}
              />
            )}
            <Typography fontWeight="bold">{market.collateralAsset?.symbol || intl.formatMessage({ id: 'common.na' })}</Typography>
          </Box>
        </Box>
        <CustomInput
          autoFocus
          type="text"
          fullWidth
          value={inputAmount}
          onChange={(e) => {
            let val = formatAssetOutput(e.target.value);
            setWithdrawAmount(val);
            setInputAmount(val);
            // Clear active percentage when user manually enters a value
            if (activePercentage !== null) {
              setActivePercentage(null);
            }
          }}
          disabled={txState === 'submitting' || txState === 'submitted'}
          placeholder="0"
          inputProps={{
            inputMode: 'decimal',
            pattern: '[0-9]*,?[0-9]*',
            id: 'withdraw-collateral-amount',
            'aria-label': intl.formatMessage({ id: 'withdrawCollateral.inputAria' }, { symbol: collateralSymbol }),
            'aria-describedby': 'withdraw-collateral-limit withdraw-collateral-status',
            'aria-invalid': exceedsSafeLimit || undefined
          }}
        />
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(25)}
            disabled={isTransactionInProgress}
            aria-pressed={activePercentage === 25}
            aria-label={intl.formatMessage({ id: 'withdrawCollateral.percentAria' }, { percent: 25, symbol: collateralSymbol })}
          >
            25%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(50)}
            disabled={isTransactionInProgress}
            aria-pressed={activePercentage === 50}
            aria-label={intl.formatMessage({ id: 'withdrawCollateral.percentAria' }, { percent: 50, symbol: collateralSymbol })}
          >
            50%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(75)}
            disabled={isTransactionInProgress}
            aria-pressed={activePercentage === 75}
            aria-label={intl.formatMessage({ id: 'withdrawCollateral.percentAria' }, { percent: 75, symbol: collateralSymbol })}
          >
            75%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(100)}
            disabled={isTransactionInProgress}
            aria-pressed={activePercentage === 100}
            aria-label={intl.formatMessage({ id: 'withdrawCollateral.maxAria' }, { symbol: collateralSymbol })}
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
          id="withdraw-collateral-limit"
          sx={{
            display: 'flex',
            flexDirection: 'column',
            width: '100%',
            margin: '10px 0'
          }}
        >
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              width: '100%',
              margin: '10px 0 20px 0'
            }}
          >
            <Typography variant="h4" fontWeight="normal" sx={{ typography: 'body2', color: 'text.secondary' }}>
              <FormattedMessage id="common.withdrawable" />
            </Typography>
            <Typography variant="h4" fontWeight="normal" sx={{ typography: 'body1', fontWeight: 500, textAlign: 'end' }}>
              {Number(formatUnits(withdrawableCollateral, collateralDecimals)).toFixed(6)}{' '}
              {market.collateralAsset?.symbol || intl.formatMessage({ id: 'common.na' })}
            </Typography>
          </Box>
          <Divider sx={{ border: 0, bgcolor: 'var(--divider)', height: '1px' }} />
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              width: '100%',
              margin: '20px 0 0 0'
            }}
          >
            <Typography variant="h4" fontWeight="normal" sx={{ typography: 'body2', color: 'text.secondary' }}>
              <FormattedMessage id="withdrawCollateral.safeWithdrawable" />
            </Typography>
            <Typography variant="h4" fontWeight="normal" sx={{ typography: 'body1', fontWeight: 500, textAlign: 'end' }}>
              {Number(formatUnits(safeWithdrawableCollateral, collateralDecimals)).toFixed(6)}{' '}
              {market.collateralAsset?.symbol || intl.formatMessage({ id: 'common.na' })}
            </Typography>
          </Box>
        </Box>
        <Box id="withdraw-collateral-status" role="alert" sx={visuallyHidden}>
          {statusMessage}
        </Box>
        <Button
          variant="contained"
          color="primary"
          onClick={handleWithdraw}
          disabled={isButtonDisabled}
          sx={{ width: '100%', mt: 2 }}
        >
          {getButtonText()}
        </Button>
      </Box>
    </Box>
  );
}
