import { Alert, Box, Button, CircularProgress, Link, Paper, Typography } from '@mui/material';
import { FormattedMessage, useIntl } from 'react-intl';
import type { UseQueryResult } from '@tanstack/react-query';
import type { MarketInterface } from 'types/market';
import { useExplorerUrl } from 'hooks/midnight/useExplorerUrl';
import { flattenPriceExpressionTree, stripLeadingMultiply, type UthOracleResponse } from '@/api/uthOracle';

export default function OracleStructurePanel({ query, market }: { query: UseQueryResult<UthOracleResponse, Error>; market: MarketInterface }) {
  const intl = useIntl();
  const explorer = useExplorerUrl(market.chain.id);
  if (query.isPending) return <Box sx={{ py: 3, display: 'flex', justifyContent: 'center' }}><CircularProgress size={24} aria-label={intl.formatMessage({ id: 'market.advanced.loadingOracle' })} /></Box>;
  if (query.isError) return <Alert severity="error"><FormattedMessage id="market.advanced.oracleLoadError" /></Alert>;
  if (query.data.status === 'pending') return <Alert severity="info" action={<Button color="inherit" size="small" onClick={() => void query.refetch()}><FormattedMessage id="market.advanced.retryOracle" /></Button>}><FormattedMessage id="market.advanced.oraclePending" /></Alert>;

  const analysis = query.data.latest_trace?.analysis;
  const formula = analysis?.price_explanation?.formula;
  const structure = analysis?.oracle_structure;
  const rows = flattenPriceExpressionTree(analysis?.price_expression, structure);
  if (!formula && !rows.length) return <Typography variant="body2" color="text.secondary"><FormattedMessage id="market.advanced.oracleNoData" /></Typography>;
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {formula && <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, bgcolor: 'background.default' }}>
        <Typography variant="subtitle2" sx={{ mb: 1 }}><FormattedMessage id="market.advanced.oracleFormula" /></Typography>
        <Box sx={{ fontFamily: 'monospace', fontSize: { xs: '0.8rem', sm: '0.9rem' }, lineHeight: 1.8, overflowWrap: 'anywhere' }}>
          <div>{formula.left}</div>
          {(formula.symbolic_steps ?? []).map((step, index) => <div key={`s-${index}`}><span>{index === 0 ? '= ' : '  '}</span>{index === 0 ? stripLeadingMultiply(step) : step}</div>)}
          <Box sx={{ height: 8 }} />
          {(formula.numeric_steps ?? []).map((step, index) => <div key={`n-${index}`}><span>{index === 0 ? '= ' : '  '}</span>{index === 0 ? stripLeadingMultiply(step) : step}</div>)}
          {formula.result && <div><span>= </span>{formula.result}{(formula.result_display_unit || formula.result_unit) ? ` ${formula.result_display_unit || formula.result_unit}` : ''}</div>}
        </Box>
      </Paper>}
      {rows.length > 0 && <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', minWidth: 440, '& th, & td': { py: 1, px: 1, borderBottom: 1, borderColor: 'divider', textAlign: 'left', whiteSpace: 'nowrap' }, '& th': { color: 'text.secondary', fontSize: '0.75rem', fontWeight: 600 }, '& td:last-of-type, & th:last-of-type': { textAlign: 'right' } }}>
          <Box component="thead"><Box component="tr"><Box component="th"><FormattedMessage id="market.advanced.oracleContract" /></Box><Box component="th"><FormattedMessage id="market.advanced.oraclePrice" /></Box></Box></Box>
          <Box component="tbody">{rows.map((row) => {
            const addressUrl = row.address ? explorer.address(row.address) : undefined;
            const parsedValue = row.value == null ? undefined : Number(row.value);
            const formattedValue = row.value == null ? intl.formatMessage({ id: 'common.naShort' }) : parsedValue !== undefined && Number.isFinite(parsedValue)
              ? intl.formatNumber(parsedValue, { maximumSignificantDigits: 10 })
              : String(row.value);
            return <Box component="tr" key={row.key}>
              <Box component="td" sx={{ pl: `${8 + row.depth * 20}px !important` }}>
                {row.relation && <Typography component="span" variant="caption" color="text.secondary" sx={{ mr: 1 }}>{row.relation}</Typography>}
                {addressUrl ? <Link href={addressUrl} target="_blank" rel="noopener noreferrer" underline="hover">{row.contractName}</Link> : <Typography component="span" variant="body2">{row.contractName}</Typography>}
              </Box>
              <Box component="td">{formattedValue}{row.valueUnit ? ` ${row.valueUnit}` : ''}</Box>
            </Box>;
          })}</Box>
        </Box>
      </Box>}
    </Box>
  );
}
