import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import { Typography, CircularProgress, Paper, Grid, Tabs, Tab, Tooltip, IconButton, Stack, Card } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import React, { useMemo, useState } from 'react';
import { VaultVersionChip } from 'components/VaultVersionChip';
import { fetchVault } from '@/api/morphoRest';
import { useCopyToClipboard } from 'hooks/useCopyToClipboard';
import DepositTab from 'views/home/vault/Deposit';
import WithdrawTab from 'views/home/vault/Withdraw';
import SubCard from 'ui-component/cards/SubCard';
import { useAccount, useReadContract } from 'wagmi';
import { useWalletChainSync } from 'hooks/useWalletChainSync';
import { useSearchParams } from 'react-router-dom';
import { fitValueFontSize } from 'utils/fitValue';
import { formatShortUSDS } from 'utils/formatters';
import { TokenIcon } from 'components/TokenIcon';
import { BalanceReadError } from 'components/BalanceReadError';
import { useRefreshOnNewBlock } from 'hooks/useRefreshOnNewBlock';
import { vaultConfig } from '@/appconfig/abi/Vault';
import { formatUnits } from 'viem';
import TabPanel from './components/TabPanel';
import { FormattedMessage, useIntl } from 'react-intl';

export default function VaultDetailsPage() {
  const intl = useIntl();
  const { vaultAddress } = useParams<{ vaultAddress: string }>();
  const [searchParams] = useSearchParams();
  const targetChainId = Number(searchParams.get('chainId')) || undefined;
  const navigate = useNavigate();
  const [tabValue, setTabValue] = useState(0);
  const { copySuccessMsg, copyToClipboard } = useCopyToClipboard();
  const { address: userAddress } = useAccount();

  const { data: vault, isLoading: loading, error } = useQuery({
    queryKey: ['morpho', 'vault', targetChainId, vaultAddress?.toLowerCase()],
    queryFn: () => fetchVault(vaultAddress!, targetChainId),
    enabled: !!vaultAddress,
    staleTime: 5 * 60_000,
    retry: 1
  });

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  // Reads and writes target the vault's chain, not the chain the wallet happens to be on.
  const vaultChainId = targetChainId ?? vault?.chain?.id;
  useWalletChainSync(vaultChainId);
  // Token and vault balances follow the chain, including changes made outside the interface (a swap in the wallet).
  useRefreshOnNewBlock(vaultChainId);

  // Read user's vault balance
  const {
    data: vaultBalance,
    isLoading: isBalanceLoading,
    isError: isBalanceError,
    refetch: refetchVaultBalance
  } = useReadContract({
    abi: vaultConfig.abi,
    address: vaultAddress as `0x${string}` | undefined,
    chainId: vaultChainId,
    functionName: 'maxWithdraw',
    args: userAddress ? [userAddress] : undefined,
    query: {
      enabled: !!userAddress && !!vaultAddress && !!vaultChainId
    }
  });
  const formattedVaultBalance = useMemo(() => {
    if (!vaultBalance || !vault) return '0';
    return formatUnits(vaultBalance as bigint, vault.asset.decimals);
  }, [vaultBalance, vault]);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', padding: 4 }}>
        <CircularProgress aria-label={intl.formatMessage({ id: 'vault.loading' })} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ padding: 2 }}>
        <Typography role="alert" color="error">
          <FormattedMessage id="vault.error" values={{ message: error.message }} />
        </Typography>
      </Box>
    );
  }

  if (!vault) {
    return (
      <Box sx={{ padding: 2 }}>
        <Typography variant="h5" component="p" role="alert" color="error">
          <FormattedMessage id="vault.notFound" />
        </Typography>
      </Box>
    );
  }

  const netApy = (vault.state.avgNetApy * 100).toFixed(2);
  const totalAssetsUsd = formatShortUSDS(vault.state.totalAssetsUsd);
  const liquidityUsd = vault.version === 'v2' && vault.state.liquidityUsd != null ? formatShortUSDS(vault.state.liquidityUsd) : null;
  const balance = vaultBalance ? parseFloat(formatUnits(vaultBalance, vault.asset.decimals || 18)).toFixed(4) : '0';

  return (
    <Box sx={{ padding: '16px 0px' }}>
      <Box sx={{ mb: 3 }}>
        <Grid container spacing={12.5}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Box
              sx={{
                padding: '10px 20px',
                display: 'flex',
                flexDirection: 'column',
                marginBottom: '40px',
                width: '100%',
                bgcolor: 'background.paper',
                boxShadow: 'var(--sh-card)',
                borderRadius: 'var(--r-card)'
              }}
            >
              <Grid container sx={{ width: '100%', marginBottom: '40px', paddingTop: '20px' }}>
                <Grid size={{ xs: 12, md: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', height: '70px' }}>
                    {vault.asset.symbol && (
                      <TokenIcon
                        sx={{ width: '50px', height: '50px', display: 'flex', alignItems: 'center', zIndex: 1 }}
                        avatarProps={{ sx: { width: 45, height: 45 }, alt: '' }}
                        symbol={vault.asset.symbol}
                      />
                    )}
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, md: 10 }}>
                  <Typography variant="overline" component="p" color="text.secondary">
                    <FormattedMessage id="vault.details" />
                  </Typography>
                  <Box display="flex" alignItems="center" flexWrap="wrap" rowGap={0.5}>
                    <Typography variant="h2" component="h1" sx={{ display: 'inline', minWidth: 0, overflowWrap: 'anywhere' }}>
                      {vault.name || intl.formatMessage({ id: 'common.na' })}
                    </Typography>
                    <Box sx={{ ml: 1 }}>
                      <VaultVersionChip version={vault.version} />
                    </Box>
                    {vault.address && (
                      <Tooltip title={copySuccessMsg || intl.formatMessage({ id: 'common.copyAddress' })} placement="top">
                        <IconButton
                          aria-label={intl.formatMessage({ id: 'vault.copyVaultAria' }, { address: vault.address })}
                          onClick={() => copyToClipboard(vault.address || '')}
                          sx={{ ml: 0.2, padding: '5px', marginLeft: '10px', flexShrink: 0 }}
                        >
                          <ContentCopyIcon sx={{ fontSize: '22px', color: 'text.secondary' }} />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Box>
                </Grid>
              </Grid>

              <Grid container size={{ xs: 12 }} spacing={2}>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <SubCard sx={{ bgcolor: 'background.default', boxShadow: 'none', height: '100%' }}>
                    <Stack spacing={1}>
                      <Box display="flex" alignItems="center" flexWrap="wrap" rowGap={0.5}>
                        <Typography variant="h2" component="span" sx={{ display: 'inline', minWidth: 0, overflowWrap: 'anywhere' }}>
                          {vault.asset.symbol || intl.formatMessage({ id: 'common.na' })}
                        </Typography>
                        {vault.asset.address && (
                          <Tooltip title={copySuccessMsg || intl.formatMessage({ id: 'common.copyAddress' })} placement="top">
                            <IconButton
                              aria-label={intl.formatMessage(
                                { id: 'vault.copyAssetAria' },
                                { symbol: vault.asset.symbol || intl.formatMessage({ id: 'vault.asset' }), address: vault.asset.address }
                              )}
                              onClick={() => copyToClipboard(vault.asset.address || '')}
                              sx={{ ml: 0.2, padding: '5px', marginLeft: '10px', flexShrink: 0 }}
                            >
                              <ContentCopyIcon sx={{ fontSize: '22px', color: 'text.secondary' }} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                      <Typography variant="overline" component="div" color="text.secondary">
                        <FormattedMessage id="vault.asset" />
                      </Typography>
                    </Stack>
                  </SubCard>
                </Grid>
                <Grid size={{ xs: 12, sm: 4 }}>
                  <SubCard sx={{ bgcolor: 'background.default', boxShadow: 'none', height: '100%', overflow: 'visible' }}>
                    <Stack spacing={1} sx={{ containerType: 'inline-size' }}>
                      <Typography variant="h2" component="p" sx={{ fontSize: fitValueFontSize(`${netApy} %`) }}>
                        <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
                          {netApy}
                        </Box>
                        {' %'}
                      </Typography>
                      <Typography variant="overline" component="div" color="text.secondary">
                        <FormattedMessage id="vault.apy" />
                      </Typography>
                    </Stack>
                  </SubCard>
                </Grid>

                <Grid size={{ xs: 12, sm: 4 }}>
                  <SubCard sx={{ bgcolor: 'background.default', boxShadow: 'none', height: '100%', overflow: 'visible' }}>
                    <Stack spacing={1} sx={{ containerType: 'inline-size' }}>
                      <Typography variant="h2" component="p" sx={{ fontSize: fitValueFontSize(totalAssetsUsd), whiteSpace: 'nowrap' }}>
                        {totalAssetsUsd}
                      </Typography>
                      <Typography variant="overline" component="div" color="text.secondary">
                        <FormattedMessage id="vault.totalDepositsUsd" />
                      </Typography>
                    </Stack>
                  </SubCard>
                </Grid>
                {liquidityUsd != null && (
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <SubCard sx={{ bgcolor: 'background.default', boxShadow: 'none', height: '100%', overflow: 'visible' }}>
                      <Stack spacing={1} sx={{ containerType: 'inline-size' }}>
                        <Typography variant="h2" component="p" sx={{ fontSize: fitValueFontSize(liquidityUsd), whiteSpace: 'nowrap' }}>
                          {liquidityUsd}
                        </Typography>
                        <Typography variant="overline" component="div" color="text.secondary">
                          <FormattedMessage id="vault.liquidityUsd" />
                        </Typography>
                      </Stack>
                    </SubCard>
                  </Grid>
                )}
              </Grid>
            </Box>

            {!isBalanceLoading && vaultBalance !== 0n && (
              <Grid size={{ xs: 12 }}>
                <Paper sx={{ p: { xs: 2, sm: 2.5 } }}>
                  <Typography variant="overline" component="h2" color="text.secondary" sx={{ mb: 2 }}>
                    <FormattedMessage id="common.yourPosition" />
                  </Typography>
                  <Grid container spacing={2} sx={{ padding: '0px' }}>
                    <Grid size={{ xs: 12, sm: 6 }} sx={{ padding: '0px' }}>
                      <Card sx={{ bgcolor: 'background.default', boxShadow: 'none', p: 2, overflow: 'visible' }}>
                        <Stack spacing={1.5} sx={{ containerType: 'inline-size' }}>
                          <Typography variant="overline" component="div" color="text.secondary">
                            <FormattedMessage
                              id="vault.balanceWithSymbol"
                              values={{ symbol: <span style={{ textTransform: 'none' }}>{vault.asset.symbol}</span> }}
                            />
                          </Typography>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                            <Typography variant="h2" component="p" sx={{ fontSize: fitValueFontSize(balance), whiteSpace: 'nowrap' }}>
                              {balance}
                            </Typography>
                          </Box>
                          <BalanceReadError id="vault-balance-error" isError={isBalanceError} onRetry={refetchVaultBalance} />
                        </Stack>
                      </Card>
                    </Grid>
                  </Grid>
                </Paper>
              </Grid>
            )}
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Paper sx={{ mb: 3, p: 2 }}>
              <Box sx={{ mb: 2 }}>
                <Tabs
                  value={tabValue}
                  onChange={handleTabChange}
                  aria-label={intl.formatMessage({ id: 'vault.tabsAria' })}
                  variant="fullWidth"
                >
                  <Tab
                    label={intl.formatMessage({ id: 'vault.tabDeposit' })}
                    id="vault-tab-0"
                    aria-controls="vault-tabpanel-0"
                  />
                  <Tab
                    label={intl.formatMessage({ id: 'vault.tabWithdraw' })}
                    id="vault-tab-1"
                    aria-controls="vault-tabpanel-1"
                  />
                </Tabs>
              </Box>
              <TabPanel value={tabValue} index={0} idPrefix="vault">
                <DepositTab vaultAddress={vaultAddress as string} vaultData={vault} chainId={vaultChainId} />
              </TabPanel>
              <TabPanel value={tabValue} index={1} idPrefix="vault">
                <WithdrawTab vaultAddress={vaultAddress as string} vaultData={vault} chainId={vaultChainId} />
              </TabPanel>
            </Paper>
          </Grid>
        </Grid>
      </Box>
    </Box>
  );
}
