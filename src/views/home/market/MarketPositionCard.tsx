import { formatUnits } from 'viem';
import { AccrualPosition } from '@morpho-org/blue-sdk';
import { FormattedMessage, useIntl } from 'react-intl';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import { Card, Paper, Stack, Typography } from '@mui/material';
import { ArrowRightAlt } from '@mui/icons-material';

import { MarketInterface } from 'types/market';
import { visuallyHidden } from 'utils/a11y';
import { fitValueFontSize } from 'utils/fitValue';
import { shortenAddress } from 'utils/formatters';

/** Matches both the simulated position and an `AccrualPosition`, whose `ltv` is null while there is no debt. */
interface FuturePosition {
  borrowAssets?: bigint | null;
  collateral?: bigint | null;
  ltv?: bigint | null;
  healthFactor?: bigint | null;
}

interface MarketPositionCardProps {
  market: MarketInterface;
  position: AccrualPosition | null;
  futurePosition?: FuturePosition | null;
  isChanged?: boolean;
  viewedAccount?: string;
}

const formatAmount = (amount: bigint | null | undefined, decimals: number | undefined, symbol?: string) => {
  if (amount == null) return '0';
  const value = amount <= 0n ? 0 : parseFloat(formatUnits(amount, decimals ?? 18));
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 4 })}${symbol ? ` ${symbol}` : ''}`;
};

const formatPercent = (value: bigint | null | undefined) =>
  value == null ? '0%' : `${(parseFloat(formatUnits(value, 18)) * 100).toFixed(2)}%`;

// ==============================|| VARIABLE-RATE POSITION ||============================== //
//
// Only what belongs to the user. Market-wide parameters such as the liquidation LTV moved to MarketDetailsCard:
// they never change per user, so mixing them in here made the card read as if LLTV were part of the position.

export default function MarketPositionCard({ market, position, futurePosition, isChanged, viewedAccount }: MarketPositionCardProps) {
  const intl = useIntl();

  const title = (
    <Typography variant="overline" component="h2" color="text.secondary" sx={{ mb: 2 }}>
      {viewedAccount ? (
        <FormattedMessage
          id="position.viewedTitle"
          values={{ address: <span style={{ textTransform: 'none' }}>{shortenAddress(viewedAccount)}</span> }}
        />
      ) : (
        <FormattedMessage id="common.yourPosition" />
      )}
    </Typography>
  );

  if (!position) {
    return (
      <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
        {title}
        <Typography variant="body1" sx={{ color: 'text.secondary' }}>
          <FormattedMessage id="market.noPosition" />
        </Typography>
      </Paper>
    );
  }

  const loanDecimals = market.loanAsset?.decimals;
  const collateralDecimals = market.collateralAsset?.decimals;
  const hasDebt = position.borrowAssets > 0n;

  const cells: { labelId: string; values?: Record<string, string>; value: string; future?: string }[] = [
    {
      labelId: 'market.loanWithSymbol',
      values: { symbol: market.loanAsset?.symbol ?? '' },
      value: formatAmount(position.borrowAssets, loanDecimals),
      future: isChanged && futurePosition ? formatAmount(futurePosition.borrowAssets, loanDecimals) : undefined
    },
    {
      labelId: 'market.collateralWithSymbol',
      values: { symbol: market.collateralAsset?.symbol ?? '' },
      value: formatAmount(position.collateral, collateralDecimals),
      future: isChanged && futurePosition ? formatAmount(futurePosition.collateral, collateralDecimals) : undefined
    }
  ];

  if (position.supplyAssets > 0n) {
    cells.push({
      labelId: 'market.suppliedWithSymbol',
      values: { symbol: market.loanAsset?.symbol ?? '' },
      value: formatAmount(position.supplyAssets, loanDecimals)
    });
  }

  if (hasDebt || position.collateral > 0n) {
    cells.push({
      labelId: 'market.ltv',
      value: formatPercent(position.ltv),
      future: isChanged && futurePosition ? formatPercent(futurePosition.ltv) : undefined
    });
  }

  if (hasDebt && position.healthFactor != null) {
    // Below 1 the position is liquidatable, so the number carries more weight than the raw LTV.
    cells.push({
      labelId: 'market.healthFactor',
      value: parseFloat(formatUnits(position.healthFactor, 18)).toFixed(2),
      future:
        isChanged && futurePosition
          ? // Max repay can leave residual (or negative) shares after rounding, so anything at or below zero is fully repaid.
            (futurePosition.borrowAssets ?? 0n) <= 0n
            ? '∞'
            : futurePosition.healthFactor != null
              ? parseFloat(formatUnits(futurePosition.healthFactor, 18)).toFixed(2)
              : undefined
          : undefined
    });
  }

  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
      {title}
      <Grid container spacing={2}>
        {cells.map((cell) => (
          <Grid key={cell.labelId} size={{ xs: 12, sm: 6 }}>
            <Card sx={{ bgcolor: 'background.default', p: 2, boxShadow: 'none', height: '100%', overflow: 'visible' }}>
              <Stack spacing={'12px'} sx={{ containerType: 'inline-size' }}>
                <Typography variant="overline" component="div" color="text.secondary">
                  <FormattedMessage id={cell.labelId} values={cell.values} />
                </Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography
                    variant="h2"
                    component="p"
                    sx={{
                      fontSize: fitValueFontSize(cell.value),
                      whiteSpace: 'nowrap',
                      color: cell.future ? 'text.secondary' : 'inherit'
                    }}
                  >
                    {cell.value}
                  </Typography>
                  {cell.future && (
                    <>
                      <ArrowRightAlt sx={{ color: 'text.secondary' }} />
                      <Box component="span" sx={visuallyHidden}>
                        <FormattedMessage id="market.changesTo" />
                      </Box>
                      <Typography variant="h2" component="p" sx={{ fontSize: fitValueFontSize(cell.future), whiteSpace: 'nowrap' }}>
                        {cell.future}
                      </Typography>
                    </>
                  )}
                </Box>
              </Stack>
            </Card>
          </Grid>
        ))}
      </Grid>
      {hasDebt && position.isLiquidatable && (
        <Typography role="alert" color="error" variant="body2" sx={{ marginTop: 2 }}>
          {intl.formatMessage({ id: 'market.liquidatable' })}
        </Typography>
      )}
    </Paper>
  );
}
