import { useEffect, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  Link,
  Paper,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link as RouterLink } from 'react-router-dom';

import { fetchMarketBorrowerPositions, fetchMarketVaultExposures, fetchPrivateApiStatus } from '@/api/morphoRest';
import { fetchUthOracle, fetchUthOracleApiStatus } from '@/api/uthOracle';
import type { MarketInterface } from 'types/market';
import type { MarketBorrowerPosition, MarketBorrowerPositionsSnapshot, MarketVaultExposure } from '@/api/morphoRest';
import { useExplorerUrl } from 'hooks/midnight/useExplorerUrl';
import { routes } from 'utils/routes';
import { tooltipPosition } from 'utils/tooltipPosition';
import TabPanel from 'views/home/components/TabPanel';
import OracleStructurePanel from './OracleStructurePanel';

interface MarketAdvancedInfoProps {
  market: MarketInterface;
}

export default function MarketAdvancedInfo({ market }: MarketAdvancedInfoProps) {
  const intl = useIntl();
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState(0);
  const privateApiStatus = useQuery({
    queryKey: ['morpho', 'private-api-status'],
    queryFn: fetchPrivateApiStatus,
    staleTime: 5 * 60_000,
    retry: 1
  });
  const privateApiAvailable = privateApiStatus.data?.privateApiKeyConfigured === true;
  const uthApiStatus = useQuery({
    queryKey: ['uth-oracle', 'api-status'],
    queryFn: ({ signal }) => fetchUthOracleApiStatus(signal),
    staleTime: 5 * 60_000,
    retry: 1
  });
  const uthApiAvailable = uthApiStatus.data?.apiKeyConfigured === true;
  const disabled = !privateApiAvailable && !uthApiAvailable;
  useEffect(() => {
    if (!privateApiAvailable && uthApiAvailable && tab < 3) setTab(3);
    else if (privateApiAvailable && tab === 3 && !uthApiAvailable) setTab(0);
  }, [privateApiAvailable, uthApiAvailable, tab]);
  const advancedHint = intl.formatMessage({ id: 'market.advanced.privateApiHint' });
  const vaultExposures = useQuery({
    queryKey: ['morpho', 'market-vault-exposures', market.chain.id, market.marketId.toLowerCase()],
    queryFn: () => fetchMarketVaultExposures(market),
    enabled: expanded && privateApiAvailable && tab === 0,
    staleTime: 24 * 60 * 60_000,
    gcTime: 24 * 60 * 60_000,
    retry: 1
  });
  const borrowerPositions = useQuery({
    queryKey: ['morpho', 'market-borrower-positions', market.chain.id, market.marketId.toLowerCase()],
    queryFn: () => fetchMarketBorrowerPositions(market),
    enabled: expanded && privateApiAvailable && (tab === 1 || tab === 2),
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    retry: 1
  });
  const oracleAddress = market.oracle?.address;
  const oracleStructure = useQuery({
    queryKey: ['uth-oracle', market.chain.id, oracleAddress?.toLowerCase()],
    queryFn: ({ signal }) => fetchUthOracle(market.chain.id, oracleAddress!, signal),
    enabled: expanded && uthApiAvailable && tab === 3 && Boolean(oracleAddress),
    staleTime: 15 * 60_000,
    gcTime: 60 * 60_000,
    retry: 0
  });

  return (
    <Box sx={{ mt: 2.5 }}>
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 1,
          borderRadius: 2,
          px: 1.25,
          py: 0.5,
          transition: (theme) => theme.transitions.create('background-color'),
          '&:hover': { bgcolor: 'action.hover' }
        }}
      >
        <Tooltip title={disabled ? advancedHint : ''} arrow>
          <span>
            <Button
              onClick={() => setExpanded((current) => !current)}
              disabled={disabled}
              aria-expanded={expanded}
              aria-controls="market-advanced-information"
              startIcon={<ExpandMoreIcon sx={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 160ms ease' }} />}
              sx={{
                px: 0,
                minWidth: 0,
                textTransform: 'none',
                fontWeight: 600,
                color: 'text.secondary',
                '&:hover': { bgcolor: 'transparent' }
              }}
            >
              <FormattedMessage id="market.advanced.title" />
            </Button>
          </span>
        </Tooltip>
        <Link
          href={`https://uth.unvariant.io/markets/${market.chain.id}/${market.marketId.toLowerCase()}`}
          target="_blank"
          rel="noopener noreferrer"
          underline="hover"
          variant="caption"
          sx={{ lineHeight: 1, whiteSpace: 'nowrap' }}
        >
          <FormattedMessage id="market.advanced.attributionLink" />
        </Link>
      </Box>
      <Collapse in={expanded} unmountOnExit>
        <Paper id="market-advanced-information" sx={{ mt: 1, p: { xs: 1.5, sm: 2 } }}>
          <Tabs
            value={tab}
            onChange={(_, value: number) => setTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label={intl.formatMessage({ id: 'market.advanced.tabsLabel' })}
            sx={{ mb: 2 }}
          >
            <Tab
              disabled={!privateApiAvailable}
              title={!privateApiAvailable ? advancedHint : undefined}
              label={intl.formatMessage({ id: 'market.advanced.vaultExposure' })}
              id="market-advanced-tab-0"
              aria-controls="market-advanced-tabpanel-0"
            />
            <Tab
              disabled={!privateApiAvailable}
              title={!privateApiAvailable ? advancedHint : undefined}
              label={intl.formatMessage({ id: 'market.advanced.borrowerPositions' })}
              id="market-advanced-tab-1"
              aria-controls="market-advanced-tabpanel-1"
            />
            <Tab
              disabled={!privateApiAvailable}
              title={!privateApiAvailable ? advancedHint : undefined}
              label={intl.formatMessage({ id: 'market.advanced.liquidationRisk' })}
              id="market-advanced-tab-2"
              aria-controls="market-advanced-tabpanel-2"
            />
            <Tab
              disabled={!uthApiAvailable || !oracleAddress}
              title={!uthApiAvailable ? intl.formatMessage({ id: 'market.advanced.uthApiHint' }) : undefined}
              label={intl.formatMessage({ id: 'market.advanced.oracleStructure' })}
              id="market-advanced-tab-3"
              aria-controls="market-advanced-tabpanel-3"
            />
          </Tabs>
          <TabPanel value={tab} index={0} idPrefix="market-advanced">
            {vaultExposures.isPending ? (
              <Box sx={{ py: 3, display: 'flex', justifyContent: 'center' }}>
                <CircularProgress size={24} aria-label={intl.formatMessage({ id: 'market.advanced.loading' })} />
              </Box>
            ) : vaultExposures.isError ? (
              <Alert severity="error">
                <FormattedMessage id="market.advanced.loadError" />
              </Alert>
            ) : vaultExposures.data?.length ? (
              <MarketVaultExposureTable market={market} exposures={vaultExposures.data} />
            ) : (
              <Typography variant="body2" color="text.secondary">
                <FormattedMessage id="market.advanced.noVaultExposure" />
              </Typography>
            )}
          </TabPanel>
          <TabPanel value={tab} index={1} idPrefix="market-advanced">
            <MarketPositionsPanel
              market={market}
              snapshot={borrowerPositions.data}
              loading={borrowerPositions.isPending}
              error={borrowerPositions.isError}
            />
          </TabPanel>
          <TabPanel value={tab} index={2} idPrefix="market-advanced">
            <LiquidationRiskPanel
              market={market}
              snapshot={borrowerPositions.data}
              loading={borrowerPositions.isPending}
              error={borrowerPositions.isError}
            />
          </TabPanel>
          <TabPanel value={tab} index={3} idPrefix="market-advanced">
            <OracleStructurePanel query={oracleStructure} market={market} />
          </TabPanel>
        </Paper>
      </Collapse>
    </Box>
  );
}

function MarketVaultExposureTable({ market, exposures }: { market: MarketInterface; exposures: MarketVaultExposure[] }) {
  const intl = useIntl();
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Box
        component="table"
        sx={{
          width: '100%',
          borderCollapse: 'collapse',
          minWidth: 600,
          '& th, & td': { py: 1, px: 1, borderBottom: 1, borderColor: 'divider', textAlign: 'right', whiteSpace: 'nowrap' },
          '& th:first-of-type, & td:first-of-type': { textAlign: 'left' },
          '& th': { color: 'text.secondary', fontSize: '0.75rem', fontWeight: 600 }
        }}
      >
        <Box component="thead">
          <Box component="tr">
            <Box component="th">
              <FormattedMessage id="market.advanced.vault" />
            </Box>
            <Box component="th">
              <FormattedMessage id="market.advanced.exposure" />
            </Box>
            <Box component="th">
              <FormattedMessage id="market.advanced.exposureUsd" />
            </Box>
            <Box component="th">
              <FormattedMessage id="market.advanced.shareOfVault" />
            </Box>
          </Box>
        </Box>
        <Box component="tbody">
          {exposures.map((exposure) => (
            <Box component="tr" key={`${exposure.version}:${exposure.address}`}>
              <Box component="td">
                <Link
                  component={RouterLink}
                  to={routes.vault(exposure.address, market.chain.id, exposure.name || exposure.symbol)}
                  variant="body2"
                  underline="hover"
                  aria-label={intl.formatMessage(
                    { id: 'market.advanced.openVaultAria' },
                    { name: exposure.name || exposure.symbol || exposure.address }
                  )}
                >
                  {exposure.name || exposure.symbol || exposure.address}
                </Link>
                <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.75 }}>
                  {exposure.version.toUpperCase()}
                </Typography>
              </Box>
              <Box component="td">
                {formatTokenAmount(exposure.supplyAssets)} {market.loanAsset.symbol}
              </Box>
              <Box component="td">{formatUsd(exposure.supplyAssetsUsd, intl)}</Box>
              <Box component="td">
                {exposure.percentageOfVault == null
                  ? intl.formatMessage({ id: 'common.naShort' })
                  : `${(exposure.percentageOfVault * 100).toFixed(2)}%`}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}

function MarketPositionsPanel({
  market,
  snapshot,
  loading,
  error
}: {
  market: MarketInterface;
  snapshot?: MarketBorrowerPositionsSnapshot;
  loading: boolean;
  error: boolean;
}) {
  const intl = useIntl();
  const [visibleCount, setVisibleCount] = useState(100);
  if (loading) return <AdvancedLoading label={intl.formatMessage({ id: 'market.advanced.loadingPositions' })} />;
  if (error)
    return (
      <Alert severity="error">
        <FormattedMessage id="market.advanced.positionsLoadError" />
      </Alert>
    );
  const positions = snapshot?.positions ?? [];
  if (!positions.length)
    return (
      <Typography variant="body2" color="text.secondary">
        <FormattedMessage id="market.advanced.noBorrowers" />
      </Typography>
    );
  const sortedPositions = [...positions].sort((a, b) => b.borrowAssets - a.borrowAssets);
  const liquidationBonusRate = liquidationBonusRateFromLltv(Number(market.lltv) / 1e18);
  return (
    <Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={advancedTableSx}>
          <Box component="thead">
            <Box component="tr">
              <Box component="th">
                <FormattedMessage id="market.advanced.borrower" />
              </Box>
              <Box component="th">
                <FormattedMessage id="market.advanced.borrow" />
              </Box>
              <Box component="th">
                <FormattedMessage id="market.advanced.collateral" />
              </Box>
              <Box component="th">
                <FormattedMessage id="market.advanced.ltv" />
              </Box>
              <Box component="th">
                <FormattedMessage id="market.advanced.healthFactor" />
              </Box>
              <Box component="th">
                <FormattedMessage id="market.advanced.liquidationPrice" />
              </Box>
              <Box component="th">
                <FormattedMessage id="market.advanced.grossIncentive" />
              </Box>
            </Box>
          </Box>
          <Box component="tbody">
            {sortedPositions.slice(0, visibleCount).map((position) => (
              <PositionRow
                key={position.address}
                market={market}
                position={position}
                oraclePrice={snapshot?.oraclePrice ?? null}
                liquidationBonusRate={liquidationBonusRate}
              />
            ))}
          </Box>
        </Box>
      </Box>
      {visibleCount < sortedPositions.length && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1 }}>
          <Button size="small" onClick={() => setVisibleCount((count) => Math.min(count + 100, sortedPositions.length))}>
            <FormattedMessage
              id="market.advanced.loadMorePositions"
              values={{ visible: Math.min(visibleCount + 100, sortedPositions.length), count: sortedPositions.length }}
            />
          </Button>
        </Box>
      )}
    </Box>
  );
}

function PositionRow({
  market,
  position,
  oraclePrice,
  liquidationBonusRate
}: {
  market: MarketInterface;
  position: MarketBorrowerPosition;
  oraclePrice: number | null;
  liquidationBonusRate: number | null;
}) {
  const intl = useIntl();
  const explorer = useExplorerUrl(market.chain.id);
  const addressUrl = explorer.address(position.address);
  return (
    <Box component="tr">
      <Box component="td">
        {addressUrl ? (
          <Link
            href={addressUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="body2"
            sx={{ fontFamily: 'monospace' }}
            aria-label={intl.formatMessage({ id: 'market.advanced.borrowerAddressAria' }, { address: position.address })}
          >
            {shortAddress(position.address)}
          </Link>
        ) : (
          <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
            {shortAddress(position.address)}
          </Typography>
        )}
      </Box>
      <Box component="td">
        {formatTokenAmount(position.borrowAssets)}
        <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
          ({formatUsd(position.borrowAssetsUsd, intl)})
        </Typography>
      </Box>
      <Box component="td">
        {formatTokenAmount(position.collateralAssets)}
        <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
          ({formatUsd(position.collateralAssetsUsd, intl)})
        </Typography>
      </Box>
      <Box component="td">
        {position.ltv == null
          ? intl.formatMessage({ id: 'common.naShort' })
          : intl.formatNumber(position.ltv, { style: 'percent', maximumFractionDigits: 2 })}
      </Box>
      <Box
        component="td"
        sx={{ color: position.healthFactor != null && position.healthFactor <= 1 ? 'error.main' : undefined, fontWeight: 600 }}
      >
        {position.healthFactor == null
          ? intl.formatMessage({ id: 'common.naShort' })
          : intl.formatNumber(position.healthFactor, { maximumFractionDigits: 3 })}
      </Box>
      <Box component="td">
        <LiquidationPriceValue healthFactor={position.healthFactor} oraclePrice={oraclePrice} intl={intl} />
      </Box>
      <Box component="td">
        {liquidationBonusRate == null || position.borrowAssetsUsd == null
          ? intl.formatMessage({ id: 'common.naShort' })
          : formatUsd(position.borrowAssetsUsd * liquidationBonusRate, intl)}
      </Box>
    </Box>
  );
}

function LiquidationPriceValue({
  healthFactor,
  oraclePrice,
  intl
}: {
  healthFactor: number | null;
  oraclePrice: number | null;
  intl: ReturnType<typeof useIntl>;
}) {
  if (healthFactor == null || !Number.isFinite(healthFactor) || healthFactor <= 0) {
    return (
      <Typography component="span" variant="body2">
        {intl.formatMessage({ id: 'common.naShort' })}
      </Typography>
    );
  }
  if (healthFactor <= 1) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
        <Typography variant="body2" color="error.main">
          <FormattedMessage id="market.advanced.liquidatable" />
        </Typography>
        <Typography variant="caption" color="text.secondary">
          HF ≤ 1
        </Typography>
      </Box>
    );
  }
  const movePct = (1 / healthFactor - 1) * 100;
  const price = oraclePrice != null && oraclePrice > 0 ? oraclePrice / healthFactor : null;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      <Typography variant="body2">{intl.formatNumber(movePct, { maximumFractionDigits: 2 })}%</Typography>
      {price == null ? (
        <Typography variant="caption" color="text.secondary">
          {intl.formatMessage({ id: 'common.naShort' })}
        </Typography>
      ) : (
        <Typography variant="caption" color="text.secondary">
          @ {intl.formatNumber(price, { maximumFractionDigits: 8 })}
        </Typography>
      )}
    </Box>
  );
}

function liquidationBonusRateFromLltv(lltv: number): number | null {
  if (!Number.isFinite(lltv) || lltv <= 0) return null;
  return Math.min(1.15, 1 / (0.7 + 0.3 * lltv)) - 1;
}

function LiquidationRiskPanel({
  market,
  snapshot,
  loading,
  error
}: {
  market: MarketInterface;
  snapshot?: MarketBorrowerPositionsSnapshot;
  loading: boolean;
  error: boolean;
}) {
  const intl = useIntl();
  if (loading) return <AdvancedLoading label={intl.formatMessage({ id: 'market.advanced.loadingPositions' })} />;
  if (error)
    return (
      <Alert severity="error">
        <FormattedMessage id="market.advanced.positionsLoadError" />
      </Alert>
    );
  if (!snapshot)
    return (
      <Typography variant="body2" color="text.secondary">
        <FormattedMessage id="market.advanced.noBorrowers" />
      </Typography>
    );
  const positions = snapshot?.positions ?? [];
  if (!positions.length)
    return (
      <Typography variant="body2" color="text.secondary">
        <FormattedMessage id="market.advanced.noBorrowers" />
      </Typography>
    );
  const curve = buildLiquidationRiskCurve(positions, snapshot.totalBorrowUsd, Number(market.lltv) / 1e18);
  return <LiquidationRiskChart points={curve} market={market} oraclePrice={snapshot.oraclePrice} />;
}

interface LiquidationRiskPoint {
  shockPct: number;
  newPositions: number;
  newDebtUsd: number;
  cumulativePositions: number;
  cumulativeDebtUsd: number;
  cumulativeDebtPct: number | null;
  cumulativeGrossIncentiveUsd: number | null;
}

function buildLiquidationRiskCurve(
  positions: MarketBorrowerPosition[],
  totalBorrowUsd: number | null,
  lltv: number
): LiquidationRiskPoint[] {
  const debtByShock = new Map<number, { debtUsd: number; count: number }>();
  for (const position of positions) {
    if (position.borrowAssetsUsd == null || position.borrowAssetsUsd <= 0 || position.healthFactor == null || position.healthFactor <= 0)
      continue;
    const shockPct = position.healthFactor <= 1 ? 0 : (1 - 1 / position.healthFactor) * 100;
    if (shockPct > 80) continue;
    const bucket = debtByShock.get(shockPct) ?? { debtUsd: 0, count: 0 };
    bucket.debtUsd += position.borrowAssetsUsd;
    bucket.count += 1;
    debtByShock.set(shockPct, bucket);
  }
  const liquidationBonusRate = Number.isFinite(lltv) && lltv > 0 ? Math.min(1.15, 1 / (0.7 + 0.3 * lltv)) - 1 : null;
  const curve: LiquidationRiskPoint[] = [];
  let cumulativeDebtUsd = 0;
  let cumulativePositions = 0;
  for (const [shockPct, bucket] of [...debtByShock.entries()].sort(([a], [b]) => a - b)) {
    cumulativeDebtUsd += bucket.debtUsd;
    cumulativePositions += bucket.count;
    curve.push({
      shockPct,
      newPositions: bucket.count,
      newDebtUsd: bucket.debtUsd,
      cumulativePositions,
      cumulativeDebtUsd,
      cumulativeDebtPct: totalBorrowUsd != null && totalBorrowUsd > 0 ? (cumulativeDebtUsd / totalBorrowUsd) * 100 : null,
      cumulativeGrossIncentiveUsd: liquidationBonusRate == null ? null : cumulativeDebtUsd * liquidationBonusRate
    });
  }
  if (curve.length <= 150) return curve;
  return Array.from({ length: 150 }, (_, index) => curve[Math.round((index * (curve.length - 1)) / 149)]);
}

function LiquidationRiskChart({
  points,
  market,
  oraclePrice
}: {
  points: LiquidationRiskPoint[];
  market: MarketInterface;
  oraclePrice: number | null;
}) {
  const intl = useIntl();
  const [fullRange, setFullRange] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState<{ point: LiquidationRiskPoint; left: number; top: number } | null>(null);
  const updateTooltip = (point: LiquidationRiskPoint, event: ReactMouseEvent<SVGCircleElement>) => {
    const scale = Number.parseFloat(getComputedStyle(document.documentElement).zoom);
    const viewport = { width: window.innerWidth, height: window.innerHeight };
    setHoveredPoint({ point, ...tooltipPosition(event, viewport, scale) });
  };
  const hasFullRange = (points[points.length - 1]?.shockPct ?? 0) > 30;
  const displayRangePct = fullRange && hasFullRange ? Math.min(80, Math.ceil(points[points.length - 1].shockPct / 10) * 10) : 30;
  const visiblePoints = points.filter((point) => point.shockPct <= displayRangePct);
  const lastPoint = visiblePoints[visiblePoints.length - 1];
  const chartPoints =
    lastPoint && lastPoint.shockPct < displayRangePct
      ? [...visiblePoints, { ...lastPoint, shockPct: displayRangePct, newPositions: 0, newDebtUsd: 0 }]
      : visiblePoints;
  const plot = { left: 78, top: 16, right: 750, bottom: 258 };
  const maxDebt = Math.max(...chartPoints.map((point) => point.cumulativeDebtUsd), 1);
  const x = (shockPct: number) => plot.left + (shockPct / displayRangePct) * (plot.right - plot.left);
  const y = (debtUsd: number) => plot.bottom - (debtUsd / maxDebt) * (plot.bottom - plot.top);
  let path = `M ${x(0)} ${y(0)}`;
  for (let index = 0; index < chartPoints.length; index += 1) {
    path += ` H ${x(chartPoints[index].shockPct)} V ${y(chartPoints[index].cumulativeDebtUsd)}`;
  }
  const formatCompactUsd = (value: number) =>
    intl.formatNumber(value, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
  const xTicks = Array.from({ length: Math.floor(displayRangePct / 5) + 1 }, (_, index) => index * 5);
  if (xTicks[xTicks.length - 1] !== displayRangePct) xTicks.push(displayRangePct);
  return (
    <Box sx={{ width: '100%', overflowX: 'auto' }}>
      {hasFullRange && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            color="secondary"
            value={fullRange}
            onChange={(_, value: boolean | null) => {
              if (value !== null) setFullRange(value);
            }}
            aria-label={intl.formatMessage({ id: 'market.advanced.oraclePriceMove' })}
          >
            <ToggleButton value={false} sx={{ px: 3 }}>
              <FormattedMessage id="market.advanced.defaultRiskRange" />
            </ToggleButton>
            <ToggleButton value={true} sx={{ px: 3 }}>
              <FormattedMessage id="market.advanced.fullRiskRange" />
            </ToggleButton>
          </ToggleButtonGroup>
        </Box>
      )}
      <Box
        component="svg"
        role="img"
        aria-label={intl.formatMessage({ id: 'market.advanced.liquidationRisk' })}
        viewBox="0 0 780 306"
        sx={{ display: 'block', width: '100%', minWidth: 440, height: 'auto', fontFamily: 'inherit', color: 'text.primary' }}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const value = maxDebt * fraction;
          const yy = y(value);
          return (
            <g key={fraction}>
              <line x1={plot.left} x2={plot.right} y1={yy} y2={yy} stroke="currentColor" opacity="0.12" />
              <text x={plot.left - 10} y={yy + 4} textAnchor="end" fill="currentColor" opacity="0.65" fontSize="10">
                {formatCompactUsd(value)}
              </text>
            </g>
          );
        })}
        {xTicks.map((value) => (
          <g key={value}>
            <line x1={x(value)} x2={x(value)} y1={plot.top} y2={plot.bottom} stroke="currentColor" opacity="0.08" />
            <text x={x(value)} y={plot.bottom + 18} textAnchor="middle" fill="currentColor" opacity="0.65" fontSize="10">
              {value === 0 ? '0%' : `−${value}%`}
            </text>
          </g>
        ))}
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2" />
        {chartPoints.map((point) => (
          <circle
            key={point.shockPct}
            cx={x(point.shockPct)}
            cy={y(point.cumulativeDebtUsd)}
            r="7"
            fill="transparent"
            style={{ cursor: 'pointer' }}
            onMouseEnter={(event) => updateTooltip(point, event)}
            onMouseMove={(event) => updateTooltip(point, event)}
            onMouseLeave={() => setHoveredPoint(null)}
          />
        ))}
        <text x={(plot.left + plot.right) / 2} y="296" textAnchor="middle" fill="currentColor" opacity="0.75" fontSize="10">
          <FormattedMessage id="market.advanced.oraclePriceMove" />
        </text>
        <text
          transform={`translate(28 ${(plot.top + plot.bottom) / 2}) rotate(-90)`}
          textAnchor="middle"
          fill="currentColor"
          opacity="0.75"
          fontSize="10"
        >
          <FormattedMessage id="market.advanced.cumulativeLiquidatableDebt" />
        </text>
      </Box>
      {hoveredPoint && (
        <Paper
          role="tooltip"
          elevation={5}
          sx={{
            position: 'fixed',
            zIndex: 'tooltip',
            left: hoveredPoint.left,
            top: hoveredPoint.top,
            width: 'max-content',
            minWidth: 280,
            maxWidth: 'min(460px, calc(100vw - 32px))',
            px: 1.5,
            py: 0,
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            pointerEvents: 'none',
            fontSize: 13
          }}
        >
          <Box sx={{ py: 1.25, display: 'grid', gap: 0.4 }}>
            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
              {hoveredPoint.point.shockPct === 0 ? '0.00%' : `-${hoveredPoint.point.shockPct.toFixed(2)}%`}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {oraclePrice == null
                ? intl.formatMessage({ id: 'common.naShort' })
                : `${intl.formatNumber(oraclePrice * (1 - hoveredPoint.point.shockPct / 100), { maximumFractionDigits: 8 })} ${market.loanAsset.symbol} / ${market.collateralAsset.symbol}`}
            </Typography>
          </Box>
          <Box sx={{ py: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
            <LiquidationTooltipRow
              label={intl.formatMessage({ id: 'market.advanced.stepPositions' }, { count: hoveredPoint.point.newPositions })}
              value={formatUsd(hoveredPoint.point.newDebtUsd, intl)}
            />
            <LiquidationTooltipRow
              label={`${intl.formatMessage({ id: 'market.advanced.positionCount' }, { count: hoveredPoint.point.cumulativePositions })} / ${hoveredPoint.point.cumulativeDebtPct == null ? intl.formatMessage({ id: 'common.naShort' }) : `${hoveredPoint.point.cumulativeDebtPct.toFixed(1)}%`}`}
              value={formatUsd(hoveredPoint.point.cumulativeDebtUsd, intl)}
            />
          </Box>
          <Box sx={{ py: 1.25, borderTop: '1px dashed', borderColor: 'divider' }}>
            <LiquidationTooltipRow
              label={intl.formatMessage({ id: 'market.advanced.grossIncentive' })}
              value={formatUsd(hoveredPoint.point.cumulativeGrossIncentiveUsd, intl)}
            />
          </Box>
        </Paper>
      )}
    </Box>
  );
}

function LiquidationTooltipRow({ label, value }: { label: string; value: string }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto',
        alignItems: 'baseline',
        gap: 2,
        lineHeight: 1.35,
        '& + &': { mt: 0.875 }
      }}
    >
      <Typography variant="caption">{label}</Typography>
      <Typography
        variant="caption"
        sx={{ fontFamily: 'monospace', fontWeight: 400, maxWidth: 260, overflowWrap: 'anywhere', textAlign: 'right' }}
      >
        {value}
      </Typography>
    </Box>
  );
}

function AdvancedLoading({ label }: { label: string }) {
  return (
    <Box sx={{ py: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
      <CircularProgress size={20} />
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
    </Box>
  );
}

const advancedTableSx = {
  width: '100%',
  borderCollapse: 'collapse',
  minWidth: 980,
  '& th, & td': { py: 1, px: 1, borderBottom: 1, borderColor: 'divider', textAlign: 'right', whiteSpace: 'nowrap' },
  '& th:first-of-type, & td:first-of-type': { textAlign: 'left' },
  '& th': { color: 'text.secondary', fontSize: '0.75rem', fontWeight: 600 }
};

function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}

function formatTokenAmount(value: number): string {
  return value.toLocaleString(undefined, { maximumFractionDigits: 4 });
}

function formatUsd(value: number | null, intl: ReturnType<typeof useIntl>): string {
  return value == null || !Number.isFinite(value)
    ? intl.formatMessage({ id: 'common.naShort' })
    : intl.formatNumber(value, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
}
