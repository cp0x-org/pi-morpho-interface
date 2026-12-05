import Box from '@mui/material/Box';
import { Typography } from '@mui/material';
import Button from '@mui/material/Button';
import React, { useState, useMemo, useEffect, useCallback, FC } from 'react';
import { MarketInterface } from 'types/market';
import { MarketParams } from '@morpho-org/blue-sdk';
import { useAccount, useReadContract } from 'wagmi';
import { erc20ABIConfig } from '@/appconfig/abi/ERC20';
import { morphoContractConfig } from '@/appconfig/abi/Morpho';
import { type Address, formatUnits, parseUnits } from 'viem';
import { dispatchError, dispatchSuccess } from 'utils/snackbar';
import { useDebounce } from 'hooks/useDebounce';
import { BalanceReadError } from 'components/BalanceReadError';
import { useWriteTransaction } from 'hooks/useWriteTransaction';
import ApprovalLabel from 'components/ApprovalLabel';
import { TokenIcon } from 'components/TokenIcon';
import { useTheme } from '@mui/material/styles';
import { INPUT_DECIMALS, getMorphoAddress } from '@/appconfig';
import { CustomInput } from 'components/CustomInput';
import {
  formatAssetOutput,
  normalizePointAmount,
  parseAmountOrZero,
  percentOfAmount,
  shortenAddress,
  truncateDecimals
} from 'utils/formatters';
import { visuallyHidden } from 'utils/a11y';
import { FormattedMessage, useIntl } from 'react-intl';

interface AddTabProps {
  targetAccount: Address;
  isOther: boolean;
  market: MarketInterface;
  chainId: number;
  marketParams: MarketParams | null;
  marketId: string;
  onSuccess?: () => void;
  onBorrowAmountChange: (amount: bigint) => void;
  onCollateralAmountChange: (amount: bigint) => void;
}

const AddTab: FC<AddTabProps> = ({
  market,
  chainId,
  marketParams,
  marketId,
  onSuccess,
  onCollateralAmountChange,
  targetAccount,
  isOther
}) => {
  const theme = useTheme();
  const intl = useIntl();
  // Track when allowance checking is in progress (during debounce)
  const [allowanceChecking, setAllowanceChecking] = useState(false);
  const [addAmount, setAddAmount] = useState('');
  const [inputAmount, setInputAmount] = useState('');
  const [activePercentage, setActivePercentage] = useState<number | null>(null);
  const [txError, setTxError] = useState<string | null>(null);
  const { address: userAddress } = useAccount();
  const morphoAddress = getMorphoAddress(chainId);
  const debouncedAddAmount = useDebounce(addAmount, 500);

  // Track process completion
  const [isApproved, setIsApproved] = useState(false);

  // Use transaction hooks
  const approveTx = useWriteTransaction();
  const addCollateralTx = useWriteTransaction();

  // Read user's collateral token balance
  const {
    data: collateralBalance,
    isError: isCollateralBalanceError,
    refetch: refetchCollateralBalance
  } = useReadContract({
    abi: erc20ABIConfig.abi,
    chainId,
    address: market?.collateralAsset.address as `0x${string}` | undefined,
    functionName: 'balanceOf',
    args: userAddress ? [userAddress] : undefined,
    query: {
      enabled: !!userAddress && !!market?.collateralAsset
    }
  });

  // Format balances for display
  const formattedCollateralBalance = useMemo(() => {
    if (!collateralBalance) return '0';
    return formatUnits(collateralBalance as bigint, market?.collateralAsset?.decimals ? market.collateralAsset.decimals : 0);
  }, [collateralBalance, market]);

  // Check allowance to determine if approval is needed
  const { data: allowanceData, refetch: refetchAllowance } = useReadContract({
    abi: erc20ABIConfig.abi,
    chainId,
    address: market?.collateralAsset.address as `0x${string}` | undefined,
    functionName: 'allowance',
    args: [userAddress as `0x${string}`, morphoAddress as `0x${string}`],
    query: {
      enabled: !!userAddress && !!market?.collateralAsset && !!morphoAddress
    }
  });

  useEffect(() => {
    if (!market) {
      console.log('Market data not available');
      return;
    }

    onCollateralAmountChange(parseAmountOrZero(addAmount, market.collateralAsset.decimals));
  }, [addAmount, market]);

  useEffect(() => {
    if (debouncedAddAmount && refetchAllowance) {
      refetchAllowance();
      setAllowanceChecking(false); // Clear checking state when debounced value is processed
    }
  }, [debouncedAddAmount, refetchAllowance]);

  useEffect(() => {
    if (addAmount && addAmount !== debouncedAddAmount) {
      setAllowanceChecking(true); // Set checking state when amount changes
    }
  }, [addAmount, debouncedAddAmount]);

  // Check if approval is needed
  useEffect(() => {
    if (userAddress && debouncedAddAmount && allowanceData && market?.collateralAsset) {
      try {
        const amountBN = parseAmountOrZero(debouncedAddAmount, market.collateralAsset.decimals);
        const shouldBeApproved = allowanceData >= amountBN;

        // Only update state if it's different to avoid unnecessary re-renders
        if (shouldBeApproved !== isApproved) {
          console.log('Checking, allowanceData:', allowanceData);
          console.log('Checking, amountBN:', amountBN);
          setIsApproved(shouldBeApproved);
        }
      } catch (error) {
        console.error('Error checking allowance:', error);
      }
    }
  }, [userAddress, debouncedAddAmount, allowanceData, isApproved, market]);

  // Reset transaction states
  const resetTransactionStates = useCallback(() => {
    approveTx.resetTx();
    addCollateralTx.resetTx();
  }, [approveTx, addCollateralTx]);

  useEffect(() => {
    if (addCollateralTx.txState === 'confirmed') {
      resetTransactionStates();
    }
  }, [addCollateralTx, addCollateralTx.txState, resetTransactionStates]);

  // Handle percentage button clicks
  const handlePercentClick = useCallback(
    (percent: number) => {
      const value = percentOfAmount((collateralBalance as bigint | undefined) ?? 0n, percent, market?.collateralAsset?.decimals ?? 0);
      // The exact amount goes into the transaction; the field shows it cut to INPUT_DECIMALS.
      setAddAmount(value);
      setInputAmount(formatAssetOutput(truncateDecimals(value, INPUT_DECIMALS)));

      // Set active percentage
      setActivePercentage(percent);

      if (addAmount !== debouncedAddAmount) {
        setAllowanceChecking(true);
      }
      resetTransactionStates();
      setIsApproved(false);
    },
    [collateralBalance, market?.collateralAsset?.decimals, addAmount, debouncedAddAmount, resetTransactionStates]
  );

  // Handle success/error notifications and update states
  useEffect(() => {
    if (approveTx.txState === 'confirmed') {
      // Update approval status when confirmed
      setIsApproved(true);

      // Refresh allowance data to confirm
      if (refetchAllowance) {
        refetchAllowance();
      }

      dispatchSuccess(
        intl.formatMessage(
          { id: 'tx.approveSuccess' },
          { symbol: market?.collateralAsset.symbol || intl.formatMessage({ id: 'common.token' }) }
        )
      );
      console.log('Approval confirmed!');
    } else if (approveTx.txState === 'error') {
      dispatchError(
        intl.formatMessage(
          { id: 'tx.approveError' },
          { symbol: market?.collateralAsset.symbol || intl.formatMessage({ id: 'common.tokenLower' }) }
        )
      );
      setTxError(intl.formatMessage({ id: 'tx.approveRetry' }));
      console.log(approveTx.txError);

      console.error('Approval transaction failed');
    } else if (approveTx.txState === 'submitted') {
      console.log('Approval transaction submitted');
    }
  }, [approveTx.txState, market?.collateralAsset.symbol, refetchAllowance, intl]);

  useEffect(() => {
    if (addCollateralTx.txState === 'confirmed') {
      // Clear input and update states
      setAddAmount('');
      setInputAmount('');
      // Reset active percentage button
      setActivePercentage(null);

      // Show success message
      dispatchSuccess(
        intl.formatMessage(
          { id: 'addCollateral.success' },
          { symbol: market?.collateralAsset.symbol || intl.formatMessage({ id: 'table.collateral' }) }
        )
      );
      console.log('Add collateral confirmed!');

      // After successful transaction, we might want to refresh any balances
      if (refetchAllowance) {
        refetchAllowance();
      }

      if (onSuccess) {
        onSuccess();
      }
    } else if (addCollateralTx.txState === 'error') {
      dispatchError(
        intl.formatMessage(
          { id: 'addCollateral.error' },
          { symbol: market?.collateralAsset.symbol || intl.formatMessage({ id: 'table.collateral' }) }
        )
      );
      setTxError(intl.formatMessage({ id: 'addCollateral.errorRetry' }));
      console.error('Add collateral transaction failed');
    } else if (addCollateralTx.txState === 'submitted') {
      console.log('Add collateral transaction submitted');
    }
  }, [addCollateralTx.txState, market?.collateralAsset.symbol, refetchAllowance, onSuccess, intl]);

  const handleAddCollateral = useCallback(async () => {
    if (!userAddress || !marketId || !debouncedAddAmount || parseFloat(normalizePointAmount(debouncedAddAmount)) <= 0) {
      return;
    }

    setTxError(null);

    if (!market || !marketParams || !morphoAddress) {
      setTxError(intl.formatMessage({ id: 'tx.marketDataUnavailable' }));
      return;
    }

    // Reset error states if trying again
    console.log('Resetting transaction states...');
    if (approveTx.txState === 'error' || addCollateralTx.txState === 'error') {
      if (approveTx.txState === 'error') {
        approveTx.resetTx();
      }
      if (addCollateralTx.txState === 'error') {
        addCollateralTx.resetTx();
      }
    }

    const assetAddress = market.collateralAsset.address;
    const marketAddress = morphoAddress;
    const assetDecimals = market.collateralAsset.decimals;

    // Round down the amount to ensure we don't try to use more tokens than available
    // const amountFloat = parseFloat(normalizePointAmount(debouncedAddAmount));
    // const multiplier = Math.pow(10, assetDecimals);
    // const roundedAmount = BigInt(Math.floor(amountFloat * multiplier));
    const amountBN = parseUnits(normalizePointAmount(debouncedAddAmount), assetDecimals);
    // Calculate amount with decimals
    // const amountBN = Math.floor(roundedAmount * 10 ** assetDecimals));

    console.log('Attempting transaction with amount:', amountBN.toString());
    // console.log(debouncedAddAmount);
    // console.log(amountFloat);
    // console.log(multiplier);
    // console.log(roundedAmount);
    // console.log(Math.floor(roundedAmount * 10 ** assetDecimals).toFixed(18));
    console.log('Current states - Approved:', isApproved);

    try {
      // Step 1: Approve tokens if not already approved
      if (!isApproved) {
        console.log('Initiating approve transaction...');
        await approveTx.sendTransaction({
          abi: erc20ABIConfig.abi,
          chainId,
          address: assetAddress as `0x${string}`,
          functionName: 'approve',
          args: [marketAddress as `0x${string}`, amountBN]
        });
      }
      // Step 2: Add collateral if already approved
      else if (isApproved && market && marketId && userAddress && debouncedAddAmount && !addCollateralTx.isCompleted) {
        console.log('Initiating add collateral transaction...');
        await addCollateralTx.sendTransaction({
          address: morphoAddress,
          abi: morphoContractConfig.abi,
          chainId,
          functionName: 'supplyCollateral',
          args: [
            {
              loanToken: marketParams.loanToken,
              collateralToken: marketParams.collateralToken,
              oracle: marketParams.oracle,
              irm: marketParams.irm,
              lltv: marketParams.lltv
            },
            amountBN,
            targetAccount,
            '' as `0x${string}`
          ]
        });
      }
    } catch (error) {
      console.error('Transaction failed:', error);
      if (!isApproved) {
        dispatchError(intl.formatMessage({ id: 'tx.approveError' }, { symbol: market.collateralAsset.symbol }));
      } else {
        dispatchError(intl.formatMessage({ id: 'addCollateral.error' }, { symbol: market.collateralAsset.symbol }));
      }
      resetTransactionStates();
      setTxError(
        intl.formatMessage(
          { id: 'tx.failed' },
          { message: error instanceof Error ? error.message : intl.formatMessage({ id: 'tx.unknownError' }) }
        )
      );
    }
  }, [
    userAddress,
    targetAccount,
    marketId,
    debouncedAddAmount,
    market,
    isApproved,
    chainId,
    morphoAddress,
    marketParams,
    approveTx,
    addCollateralTx,
    resetTransactionStates,
    intl
  ]);

  // Check if any transaction is in progress
  const isTransactionInProgress =
    approveTx.txState === 'submitting' ||
    approveTx.txState === 'submitted' ||
    addCollateralTx.txState === 'submitting' ||
    addCollateralTx.txState === 'submitted';

  // Get button text based on transaction states
  const getButtonText = useCallback(() => {
    // Show checking status when amount is being debounced
    if (allowanceChecking) {
      return intl.formatMessage({ id: 'common.checkingAllowance' });
    }

    if (!addAmount) {
      return intl.formatMessage({ id: 'common.enterAmount' });
    }

    if (!isApproved) {
      if (approveTx.txState === 'submitting' || approveTx.txState === 'submitted') {
        return intl.formatMessage({ id: 'common.approving' });
      }
      if (approveTx.txState === 'error') {
        return intl.formatMessage({ id: 'common.approvalFailed' });
      }
      return <ApprovalLabel symbol={market?.collateralAsset.symbol} />;
    }

    if (addCollateralTx.txState === 'submitting' || addCollateralTx.txState === 'submitted') {
      return intl.formatMessage({ id: 'addCollateral.pending' });
    }
    if (addCollateralTx.txState === 'error') {
      return intl.formatMessage({ id: 'addCollateral.failed' });
    }

    return isOther
      ? intl.formatMessage({ id: 'addCollateral.forAccount' }, { address: shortenAddress(targetAccount) })
      : intl.formatMessage({ id: 'addCollateral.button' });
  }, [
    addAmount,
    isApproved,
    allowanceChecking,
    approveTx.txState,
    addCollateralTx.txState,
    market?.collateralAsset.symbol,
    intl,
    isOther,
    targetAccount
  ]);

  // Determine if button should be disabled
  const isButtonDisabled = useCallback(() => {
    if (!marketParams || !morphoAddress) return true;
    if (!addAmount || parseFloat(addAmount) <= 0) return true;
    if (parseFloat(addAmount) > parseFloat(formattedCollateralBalance)) return true;

    // Disable during allowance checking (debounce period)
    if (allowanceChecking) return true;

    // Disable during transactions
    if (isTransactionInProgress) return true;

    return false;
  }, [addAmount, formattedCollateralBalance, allowanceChecking, isTransactionInProgress, marketParams, morphoAddress]);

  // Determine if input and percentage buttons should be disabled
  const isInputDisabled = isTransactionInProgress;

  const collateralSymbol = market?.collateralAsset?.symbol || intl.formatMessage({ id: 'common.tokenLower' });
  const exceedsBalance = !!addAmount && parseFloat(addAmount) > parseFloat(formattedCollateralBalance);
  // Surfaced to assistive tech / automation only: the visual design has no slot
  // for these messages, but the state itself is real and must be machine readable.
  const statusMessage =
    txError || (exceedsBalance ? intl.formatMessage({ id: 'addCollateral.exceedsBalance' }, { symbol: collateralSymbol }) : '');

  if (!market) {
    return (
      <Box>
        <FormattedMessage id="market.incorrectData" />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, padding: 0 }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          padding: '20px',
          bgcolor: theme.palette.background.default,
          borderBottomLeftRadius: '12px',
          borderBottomRightRadius: '12px'
        }}
      >
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            width: '100%',
            height: '80px',
            alignItems: 'center',
            marginBottom: '20px',
            marginTop: '15px'
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              height: '100%',
              width: '100%'
            }}
          >
            <Typography variant="body2" color="text.main" fontWeight="bold">
              <FormattedMessage id="addCollateral.title" />
            </Typography>
            <Typography variant="body2">
              <FormattedMessage id="addCollateral.amountLabel" />
            </Typography>
          </Box>
          <Box
            sx={{
              paddingRight: '20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center'
            }}
          >
            {market.collateralAsset?.symbol && (
              <TokenIcon
                sx={{ width: '45px', height: '45px', display: 'flex', alignItems: 'center', zIndex: 1, marginBottom: '15px' }}
                avatarProps={{ sx: { width: 45, height: 45 }, alt: '' }}
                symbol={market.collateralAsset?.symbol}
              />
            )}
            <Typography fontWeight="bold">{market.collateralAsset?.symbol || intl.formatMessage({ id: 'common.na' })}</Typography>
          </Box>
        </Box>
        <CustomInput
          type="text"
          fullWidth
          value={inputAmount}
          onChange={(e) => {
            let val = formatAssetOutput(e.target.value);
            // State keeps the dot form: parseFloat("0,5") is 0 and would keep the button disabled.
            setAddAmount(normalizePointAmount(val));
            setInputAmount(val);
            // Clear active percentage when user manually enters a value
            if (activePercentage !== null) {
              setActivePercentage(null);
            }
          }}
          disabled={isInputDisabled}
          placeholder="0"
          inputProps={{
            inputMode: 'decimal',
            pattern: '[0-9]*,?[0-9]*',
            id: 'add-collateral-amount',
            'aria-label': intl.formatMessage({ id: 'addCollateral.inputAria' }, { symbol: collateralSymbol }),
            'aria-describedby': 'add-collateral-balance add-collateral-status',
            'aria-invalid': exceedsBalance || undefined
          }}
        />
        <Box
          sx={{
            display: 'flex',
            gap: 1,
            mb: 2
          }}
        >
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(25)}
            disabled={isInputDisabled}
            aria-pressed={activePercentage === 25}
            aria-label={intl.formatMessage({ id: 'addCollateral.percentAria' }, { percent: 25, symbol: collateralSymbol })}
            sx={{
              flex: 1,
              bgcolor: activePercentage === 25 ? theme.palette.secondary.main : 'transparent',
              color: activePercentage === 25 ? theme.palette.background.paper : 'inherit'
            }}
          >
            25%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(50)}
            disabled={isInputDisabled}
            aria-pressed={activePercentage === 50}
            aria-label={intl.formatMessage({ id: 'addCollateral.percentAria' }, { percent: 50, symbol: collateralSymbol })}
            sx={{
              flex: 1,
              bgcolor: activePercentage === 50 ? theme.palette.secondary.main : 'transparent',
              color: activePercentage === 50 ? theme.palette.background.paper : 'inherit'
            }}
          >
            50%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(75)}
            disabled={isInputDisabled}
            aria-pressed={activePercentage === 75}
            aria-label={intl.formatMessage({ id: 'addCollateral.percentAria' }, { percent: 75, symbol: collateralSymbol })}
            sx={{
              flex: 1,
              bgcolor: activePercentage === 75 ? theme.palette.secondary.main : 'transparent',
              color: activePercentage === 75 ? theme.palette.background.paper : 'inherit'
            }}
          >
            75%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(100)}
            disabled={isInputDisabled}
            aria-pressed={activePercentage === 100}
            aria-label={intl.formatMessage({ id: 'addCollateral.maxAria' }, { symbol: collateralSymbol })}
            sx={{
              flex: 1,
              bgcolor: activePercentage === 100 ? theme.palette.secondary.main : 'transparent',
              color: activePercentage === 100 ? theme.palette.background.paper : 'inherit'
            }}
          >
            <FormattedMessage id="common.max" />
          </Button>
        </Box>
      </Box>

      <Box
        sx={{
          width: '100%',
          padding: '25px 20px',
          border: '1px solid',
          borderTop: 'none',
          borderBottomLeftRadius: '12px',
          borderBottomRightRadius: '12px',
          borderColor: theme.palette.grey[800],
          mt: '-25px'
        }}
      >
        <Box
          id="add-collateral-balance"
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            width: '100%',
            backgroundColor: theme.palette.background.paper,
            margin: '10px 0'
          }}
        >
          <Typography variant="h4" fontWeight="normal">
            <FormattedMessage id="common.balance" />
          </Typography>
          <Typography variant="h4" fontWeight="normal">
            {formatAssetOutput(Number(formattedCollateralBalance).toFixed(6))}{' '}
            {market.collateralAsset?.symbol || intl.formatMessage({ id: 'common.na' })}
          </Typography>
        </Box>
        <BalanceReadError id="add-collateral-balance-error" isError={isCollateralBalanceError} onRetry={refetchCollateralBalance} />
        <Box id="add-collateral-status" role="alert" sx={visuallyHidden}>
          {statusMessage}
        </Box>
        <Button
          variant="contained"
          color="primary"
          onClick={handleAddCollateral}
          disabled={isButtonDisabled()}
          sx={{
            height: '58px',
            width: '100%',
            marginTop: '20px',
            fontFamily: 'Roboto, Arial, sans-serif',
            fontSize: '18px',
            fontWeight: 700
          }}
        >
          {getButtonText()}
        </Button>
      </Box>
    </Box>
  );
};

export default AddTab;
