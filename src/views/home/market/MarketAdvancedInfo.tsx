import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress, Collapse, Paper, Tab, Tabs, Tooltip, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { FormattedMessage, useIntl } from 'react-intl';

import { fetchMarketBorrowerPositions, fetchMarketVaultExposures, fetchPrivateApiStatus } from '@/api/morphoRest';
import type { MarketInterface } from 'types/market';
import type { MarketBorrowerPosition, MarketBorrowerPositionsSnapshot, MarketVaultExposure } from '@/api/morphoRest';
import TabPanel from 'views/home/components/TabPanel';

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
  const disabled = privateApiStatus.isPending || !privateApiAvailable;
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

  return (
    <Box sx={{ mt: 2.5 }}>
      <Tooltip title={disabled ? advancedHint : ''} arrow>
        <span>
          <Button
            onClick={() => setExpanded((current) => !current)}
            disabled={disabled}
            aria-expanded={expanded}
            aria-controls="market-advanced-information"
            startIcon={<ExpandMoreIcon sx={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 160ms ease' }} />}
            sx={{ px: 0, minWidth: 0, textTransform: 'none', fontWeight: 600, color: 'text.secondary' }}
          >
            <FormattedMessage id="market.advanced.title" />
          </Button>
        </span>
      </Tooltip>
      <Collapse in={expanded} unmountOnExit>
        <Paper id="market-advanced-information" variant="outlined" sx={{ mt: 1, p: { xs: 1.5, sm: 2 } }}>
          <Tabs
            value={tab}
            onChange={(_, value: number) => setTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label={intl.formatMessage({ id: 'market.advanced.tabsLabel' })}
            sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}
          >
            <Tab label={intl.formatMessage({ id: 'market.advanced.vaultExposure' })} id="market-advanced-tab-0" aria-controls="market-advanced-tabpanel-0" />
            <Tab label={intl.formatMessage({ id: 'market.advanced.borrowerPositions' })} id="market-advanced-tab-1" aria-controls="market-advanced-tabpanel-1" />
            <Tab label={intl.formatMessage({ id: 'market.advanced.liquidationRisk' })} id="market-advanced-tab-2" aria-controls="market-advanced-tabpanel-2" />
          </Tabs>
          <TabPanel value={tab} index={0} idPrefix="market-advanced">
            {vaultExposures.isPending ? (
              <Box sx={{ py: 3, display: 'flex', justifyContent: 'center' }}><CircularProgress size={24} aria-label={intl.formatMessage({ id: 'market.advanced.loading' })} /></Box>
            ) : vaultExposures.isError ? (
              <Alert severity="error"><FormattedMessage id="market.advanced.loadError" /></Alert>
            ) : vaultExposures.data?.length ? (
              <MarketVaultExposureTable market={market} exposures={vaultExposures.data} />
            ) : (
              <Typography variant="body2" color="text.secondary"><FormattedMessage id="market.advanced.noVaultExposure" /></Typography>
            )}
          </TabPanel>
          <TabPanel value={tab} index={1} idPrefix="market-advanced">
            <MarketPositionsPanel market={market} snapshot={borrowerPositions.data} loading={borrowerPositions.isPending} error={borrowerPositions.isError} />
          </TabPanel>
          <TabPanel value={tab} index={2} idPrefix="market-advanced">
            <LiquidationRiskPanel market={market} snapshot={borrowerPositions.data} loading={borrowerPositions.isPending} error={borrowerPositions.isError} />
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
      <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', minWidth: 600, '& th, & td': { py: 1, px: 1, borderBottom: 1, borderColor: 'divider', textAlign: 'right', whiteSpace: 'nowrap' }, '& th:first-of-type, & td:first-of-type': { textAlign: 'left' }, '& th': { color: 'text.secondary', fontSize: '0.75rem', fontWeight: 600 } }}>
        <Box component="thead">
          <Box component="tr">
            <Box component="th"><FormattedMessage id="market.advanced.vault" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.exposure" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.exposureUsd" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.shareOfVault" /></Box>
          </Box>
        </Box>
        <Box component="tbody">
          {exposures.map((exposure) => (
            <Box component="tr" key={`${exposure.version}:${exposure.address}`}>
              <Box component="td">
                <Typography component="span" variant="body2">{exposure.name || exposure.symbol || exposure.address}</Typography>
                <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.75 }}>{exposure.version.toUpperCase()}</Typography>
              </Box>
              <Box component="td">{formatTokenAmount(exposure.supplyAssets)} {market.loanAsset.symbol}</Box>
              <Box component="td">{formatUsd(exposure.supplyAssetsUsd, intl)}</Box>
              <Box component="td">{exposure.percentageOfVault == null ? intl.formatMessage({ id: 'common.naShort' }) : `${(exposure.percentageOfVault * 100).toFixed(2)}%`}</Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}

function MarketPositionsPanel({ market, snapshot, loading, error }: {
  market: MarketInterface;
  snapshot?: MarketBorrowerPositionsSnapshot;
  loading: boolean;
  error: boolean;
}) {
  const intl = useIntl();
  if (loading) return <AdvancedLoading label={intl.formatMessage({ id: 'market.advanced.loadingPositions' })} />;
  if (error) return <Alert severity="error"><FormattedMessage id="market.advanced.positionsLoadError" /></Alert>;
  const positions = snapshot?.positions ?? [];
  if (!positions.length) return <Typography variant="body2" color="text.secondary"><FormattedMessage id="market.advanced.noBorrowers" /></Typography>;
  return (
    <Box>
      {snapshot?.truncated && <Alert severity="info" sx={{ mb: 1.5 }}><FormattedMessage id="market.advanced.positionsTruncated" /></Alert>}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
        <FormattedMessage id="market.advanced.borrowerCount" values={{ visible: Math.min(positions.length, 100), count: positions.length }} />
      </Typography>
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={advancedTableSx}>
          <Box component="thead"><Box component="tr">
            <Box component="th"><FormattedMessage id="market.advanced.borrower" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.borrow" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.collateral" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.ltv" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.healthFactor" /></Box>
          </Box></Box>
          <Box component="tbody">
            {positions.slice(0, 100).map((position) => <PositionRow key={position.address} market={market} position={position} />)}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

function PositionRow({ market, position }: { market: MarketInterface; position: MarketBorrowerPosition }) {
  const intl = useIntl();
  return (
    <Box component="tr">
      <Box component="td"><Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{shortAddress(position.address)}</Typography></Box>
      <Box component="td">{formatTokenAmount(position.borrowAssets)} {market.loanAsset.symbol}<Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>({formatUsd(position.borrowAssetsUsd, intl)})</Typography></Box>
      <Box component="td">{formatTokenAmount(position.collateralAssets)} {market.collateralAsset.symbol}<Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>({formatUsd(position.collateralAssetsUsd, intl)})</Typography></Box>
      <Box component="td">{position.ltv == null ? intl.formatMessage({ id: 'common.naShort' }) : intl.formatNumber(position.ltv, { style: 'percent', maximumFractionDigits: 2 })}</Box>
      <Box component="td" sx={{ color: position.healthFactor != null && position.healthFactor <= 1 ? 'error.main' : position.healthFactor != null && position.healthFactor <= 1.1 ? 'warning.main' : undefined, fontWeight: 600 }}>
        {position.healthFactor == null ? intl.formatMessage({ id: 'common.naShort' }) : intl.formatNumber(position.healthFactor, { maximumFractionDigits: 3 })}
      </Box>
    </Box>
  );
}

function LiquidationRiskPanel({ market, snapshot, loading, error }: {
  market: MarketInterface;
  snapshot?: MarketBorrowerPositionsSnapshot;
  loading: boolean;
  error: boolean;
}) {
  const intl = useIntl();
  if (loading) return <AdvancedLoading label={intl.formatMessage({ id: 'market.advanced.loadingPositions' })} />;
  if (error) return <Alert severity="error"><FormattedMessage id="market.advanced.positionsLoadError" /></Alert>;
  const positions = snapshot?.positions ?? [];
  if (!positions.length) return <Typography variant="body2" color="text.secondary"><FormattedMessage id="market.advanced.noBorrowers" /></Typography>;
  const liquidatable = positions.filter((position) => position.healthFactor != null && position.healthFactor <= 1);
  const nearLiquidation = positions.filter((position) => position.healthFactor != null && position.healthFactor > 1 && position.healthFactor <= 1.05);
  const elevatedRisk = positions.filter((position) => position.healthFactor != null && position.healthFactor > 1.05 && position.healthFactor <= 1.1);
  const liquidatableDebt = liquidatable.reduce((sum, position) => sum + (position.borrowAssetsUsd ?? 0), 0);
  return (
    <Box>
      {snapshot?.truncated && <Alert severity="info" sx={{ mb: 1.5 }}><FormattedMessage id="market.advanced.positionsTruncated" /></Alert>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5, mb: 2 }}>
        <RiskMetric label={intl.formatMessage({ id: 'market.advanced.liquidatablePositions' })} count={liquidatable.length} color="error.main" />
        <RiskMetric label={intl.formatMessage({ id: 'market.advanced.nearLiquidation' })} count={nearLiquidation.length} color="warning.main" />
        <RiskMetric label={intl.formatMessage({ id: 'market.advanced.elevatedRisk' })} count={elevatedRisk.length} color="warning.dark" />
      </Box>
      {liquidatable.length > 0 && <Alert severity="error" sx={{ mb: 1.5 }}><FormattedMessage id="market.advanced.liquidatableDebt" values={{ value: formatUsd(liquidatableDebt, intl) }} /></Alert>}
      <Typography variant="subtitle2" sx={{ mb: 1 }}><FormattedMessage id="market.advanced.closestToLiquidation" /></Typography>
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={advancedTableSx}>
          <Box component="thead"><Box component="tr">
            <Box component="th"><FormattedMessage id="market.advanced.borrower" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.borrow" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.ltv" /></Box>
            <Box component="th"><FormattedMessage id="market.advanced.healthFactor" /></Box>
          </Box></Box>
          <Box component="tbody">
            {[...positions].filter((position) => position.healthFactor != null).sort((a, b) => a.healthFactor! - b.healthFactor!).slice(0, 25).map((position) => (
              <Box component="tr" key={position.address}>
                <Box component="td"><Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{shortAddress(position.address)}</Typography></Box>
                <Box component="td">{position.borrowAssetsUsd == null ? `${formatTokenAmount(position.borrowAssets)} ${market.loanAsset.symbol}` : formatUsd(position.borrowAssetsUsd, intl)}</Box>
                <Box component="td">{position.ltv == null ? intl.formatMessage({ id: 'common.naShort' }) : intl.formatNumber(position.ltv, { style: 'percent', maximumFractionDigits: 2 })}</Box>
                <Box component="td" sx={{ color: position.healthFactor! <= 1 ? 'error.main' : position.healthFactor! <= 1.05 ? 'warning.main' : undefined, fontWeight: 600 }}>{intl.formatNumber(position.healthFactor!, { maximumFractionDigits: 3 })}</Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

function RiskMetric({ label, count, color }: { label: string; count: number; color: string }) {
  return <Paper variant="outlined" sx={{ px: 1.5, py: 1.25 }}>
    <Typography variant="h5" sx={{ color }}>{count.toLocaleString()}</Typography>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
  </Paper>;
}

function AdvancedLoading({ label }: { label: string }) {
  return <Box sx={{ py: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}><CircularProgress size={20} /><Typography variant="body2" color="text.secondary">{label}</Typography></Box>;
}

const advancedTableSx = {
  width: '100%',
  borderCollapse: 'collapse',
  minWidth: 680,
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
