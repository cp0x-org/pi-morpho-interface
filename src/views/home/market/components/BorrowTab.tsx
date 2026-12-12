import Box from '@mui/material/Box';
import { InputAdornment, TextField, Typography } from '@mui/material';
import Button from '@mui/material/Button';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MarketInterface } from 'types/market';
import { useAccount } from 'wagmi';
import { formatUnits } from 'viem';
import { morphoContractConfig } from '@/appconfig/abi/Morpho';
import { AccrualPosition, MarketParams } from '@morpho-org/blue-sdk';
import { dispatchError, dispatchSuccess } from 'utils/snackbar';
import { useWriteTransaction } from 'hooks/useWriteTransaction';
import { useDebounce } from 'hooks/useDebounce';
import { useTheme } from '@mui/material/styles';
import { TokenIcon } from 'components/TokenIcon';
import { CustomInput } from 'components/CustomInput';
import { INPUT_DECIMALS, getMorphoAddress } from '@/appconfig';
import Divider from '@mui/material/Divider';
import { formatAssetOutput, normalizePointAmount, parseAmountOrZero, percentOfAmount, truncateDecimals } from 'utils/formatters';
import { visuallyHidden } from 'utils/a11y';
import { FormattedMessage, useIntl } from 'react-intl';

interface BorrowTabProps {
  market: MarketInterface;
  chainId: number;
  marketParams: MarketParams | null;
  accrualPosition: AccrualPosition | null;
  onSuccess?: () => void;

  onBorrowAmountChange: (amount: bigint) => void;
  onCollateralAmountChange: (amount: bigint) => void;
}

export default function BorrowTab({ market, chainId, marketParams, accrualPosition, onBorrowAmountChange, onSuccess }: BorrowTabProps) {
  const theme = useTheme();
  const intl = useIntl();
  const [borrowAmount, setBorrowAmount] = useState<string>('');
  const [inputAmount, setInputAmount] = useState('');
  const [activePercentage, setActivePercentage] = useState<number | null>(null);
  const [txError, setTxError] = useState<string | null>(null);

  const { address: userAddress } = useAccount();
  const morphoAddress = getMorphoAddress(chainId);

  useEffect(() => {
    if (!market) {
      console.log('Market data not available');
      return;
    }

    onBorrowAmountChange(parseAmountOrZero(borrowAmount, market.loanAsset.decimals));
  }, [borrowAmount, market]);

  // Use the transaction hook
  const borrowTx = useWriteTransaction();

  const formattedMaxBorrowable = useMemo(() => {
    if (!accrualPosition?.maxBorrowableAssets) return '0';

    return formatUnits(accrualPosition?.maxBorrowableAssets as bigint, market?.loanAsset?.decimals ? market.loanAsset.decimals : 0);
  }, [accrualPosition, market]);

  // 6% safety margin, in base units
  const safeMaxBorrowableBN = useMemo(
    () => (((accrualPosition?.maxBorrowableAssets as bigint | undefined) ?? 0n) * 94n) / 100n,
    [accrualPosition]
  );

  const formattedSafeMaxBorrowable = useMemo(
    () => formatUnits(safeMaxBorrowableBN, market?.loanAsset?.decimals ? market.loanAsset.decimals : 0),
    [safeMaxBorrowableBN, market]
  );

  const handlePercentClick = useCallback(
    (percent: number) => {
      const value = percentOfAmount(safeMaxBorrowableBN, percent, market?.loanAsset?.decimals ?? 0);
      // The exact amount goes into the transaction; the field shows it cut to INPUT_DECIMALS.
      setBorrowAmount(value);
      setInputAmount(formatAssetOutput(truncateDecimals(value, INPUT_DECIMALS)));

      // Set active percentage
      setActivePercentage(percent);
    },
    [safeMaxBorrowableBN, market?.loanAsset?.decimals]
  );

  // Handle transaction state changes
  useEffect(() => {
    if (borrowTx.txState === 'confirmed') {
      setBorrowAmount('');
      setInputAmount('');
      dispatchSuccess(
        intl.formatMessage({ id: 'borrowForm.success' }, { symbol: market.loanAsset?.symbol || intl.formatMessage({ id: 'common.token' }) })
      );
      if (onSuccess) {
        onSuccess();
      }
      borrowTx.resetTx();
    } else if (borrowTx.txState === 'error') {
      setTxError(intl.formatMessage({ id: 'borrowForm.txFailed' }));
      dispatchError(
        intl.formatMessage(
          { id: 'borrowForm.error' },
          { symbol: market.loanAsset?.symbol || intl.formatMessage({ id: 'common.tokenLower' }) }
        )
      );
    }
  }, [borrowTx.txState, borrowTx.txError, borrowTx.resetTx, market.loanAsset?.symbol, onSuccess, borrowTx, intl]);

  // Handle borrow loan asset
  const handleBorrow = useCallback(async () => {
    if (!userAddress || !market.marketId || !borrowAmount || parseFloat(borrowAmount) <= 0) {
      return;
    }

    setTxError(null);

    if (!market || !marketParams || !morphoAddress) {
      console.error('Market Not Found');
      setTxError(intl.formatMessage({ id: 'tx.marketNotFound' }));
      return;
    }

    try {
      const amountBN = parseAmountOrZero(borrowAmount, market.loanAsset.decimals);

      await borrowTx.sendTransaction({
        address: morphoAddress as `0x${string}`,
        abi: morphoContractConfig.abi,
        chainId,
        functionName: 'borrow',
        args: [
          {
            loanToken: marketParams.loanToken,
            collateralToken: marketParams.collateralToken,
            oracle: marketParams.oracle,
            irm: marketParams.irm,
            lltv: marketParams.lltv
          },
          amountBN,
          0n,
          userAddress as `0x${string}`,
          userAddress as `0x${string}`
        ]
      });
    } catch (error) {
      console.error('Error borrowing tokens:', error);
      setTxError(intl.formatMessage({ id: 'borrowForm.failedWithReason' }, { message: error instanceof Error ? error.message : '' }));
    }
  }, [userAddress, market, borrowAmount, borrowTx, chainId, morphoAddress, marketParams, intl]);

  // Check if transaction is in progress
  const isTransactionInProgress = borrowTx.txState === 'submitting' || borrowTx.txState === 'submitted';

  const loanSymbol = market?.loanAsset?.symbol || intl.formatMessage({ id: 'common.tokenLower' });
  const exceedsSafeLimit = !!borrowAmount && parseFloat(normalizePointAmount(borrowAmount)) > parseFloat(formattedSafeMaxBorrowable);
  // Surfaced to assistive tech / automation only: the visual design has no slot
  // for these messages, but the state itself is real and must be machine readable.
  const statusMessage =
    txError || (exceedsSafeLimit ? intl.formatMessage({ id: 'borrowForm.exceedsSafeLimit' }, { symbol: loanSymbol }) : '');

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
              <FormattedMessage id="borrowForm.title" />
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              <FormattedMessage id="borrowForm.amountLabel" />
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1
            }}
          >
            {market.loanAsset?.symbol && (
              <TokenIcon
                sx={{ flexShrink: 0 }}
                avatarProps={{ sx: { width: 45, height: 45 }, alt: '' }}
                symbol={market.loanAsset?.symbol}
              />
            )}
            <Typography fontWeight="bold">{market.loanAsset?.symbol || intl.formatMessage({ id: 'common.na' })}</Typography>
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
            setBorrowAmount(normalizePointAmount(val));
            setInputAmount(val);
            // Clear active percentage when user manually enters a value
            if (activePercentage !== null) {
              setActivePercentage(null);
            }
          }}
          disabled={isTransactionInProgress}
          placeholder="0"
          inputProps={{
            inputMode: 'decimal',
            pattern: '[0-9]*,?[0-9]*',
            id: 'borrow-amount',
            'aria-label': intl.formatMessage({ id: 'borrowForm.inputAria' }, { symbol: loanSymbol }),
            'aria-describedby': 'borrow-limits borrow-status',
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
            aria-label={intl.formatMessage({ id: 'borrowForm.percentAria' }, { percent: 25, symbol: loanSymbol })}
          >
            25%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(50)}
            disabled={isTransactionInProgress}
            aria-pressed={activePercentage === 50}
            aria-label={intl.formatMessage({ id: 'borrowForm.percentAria' }, { percent: 50, symbol: loanSymbol })}
          >
            50%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(75)}
            disabled={isTransactionInProgress}
            aria-pressed={activePercentage === 75}
            aria-label={intl.formatMessage({ id: 'borrowForm.percentAria' }, { percent: 75, symbol: loanSymbol })}
          >
            75%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(100)}
            disabled={isTransactionInProgress}
            aria-pressed={activePercentage === 100}
            aria-label={intl.formatMessage({ id: 'borrowForm.maxAria' }, { symbol: loanSymbol })}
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
          id="borrow-limits"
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
              <FormattedMessage id="borrowForm.maxBorrowable" />
            </Typography>
            <Typography variant="h4" fontWeight="normal" sx={{ typography: 'body1', fontWeight: 500, textAlign: 'end' }}>
              {Number(formattedMaxBorrowable).toFixed(6)} {market.loanAsset?.symbol || intl.formatMessage({ id: 'common.na' })}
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
              <FormattedMessage id="borrowForm.safeBorrowable" />
            </Typography>
            <Typography variant="h4" fontWeight="normal" sx={{ typography: 'body1', fontWeight: 500, textAlign: 'end' }}>
              {Number(formattedSafeMaxBorrowable).toFixed(6)} {market.loanAsset?.symbol || intl.formatMessage({ id: 'common.na' })}
            </Typography>
          </Box>
        </Box>
        <Box id="borrow-status" role="alert" sx={visuallyHidden}>
          {statusMessage}
        </Box>
        <Button
          variant="contained"
          color="primary"
          onClick={handleBorrow}
          disabled={
            !marketParams ||
            !morphoAddress ||
            !borrowAmount ||
            parseFloat(normalizePointAmount(borrowAmount)) <= 0 ||
            parseFloat(normalizePointAmount(borrowAmount)) > parseFloat(formattedSafeMaxBorrowable) ||
            isTransactionInProgress
          }
          sx={{ width: '100%', mt: 2 }}
        >
          {borrowTx.txState === 'submitting'
            ? intl.formatMessage({ id: 'borrowForm.preparing' })
            : borrowTx.txState === 'submitted'
              ? intl.formatMessage({ id: 'borrowForm.pending' })
              : intl.formatMessage({ id: 'borrowForm.button' })}
        </Button>
      </Box>
    </Box>
  );
}
