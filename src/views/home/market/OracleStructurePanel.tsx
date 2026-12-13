import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography
} from '@mui/material';
import { Fragment } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import type { UseQueryResult } from '@tanstack/react-query';
import type { MarketInterface } from 'types/market';
import { useExplorerUrl } from 'hooks/midnight/useExplorerUrl';
import {
  formatOraclePercentage,
  formatOracleValue,
  type UthOracleConstructionRow,
  type UthOraclePriceConstruction,
  type UthOracleResponse,
  type UthOracleValue
} from '@/api/uthOracle';

interface OracleStructurePanelProps {
  query: UseQueryResult<UthOracleResponse, Error>;
  market: MarketInterface;
}

export default function OracleStructurePanel({ query, market }: OracleStructurePanelProps) {
  const intl = useIntl();
  const explorer = useExplorerUrl(market.chain.id);
  const oracleAddress = market.oracle?.address;
  const uthUrl = oracleAddress ? `https://uth.unvariant.io/oracles/${market.chain.id}/${encodeURIComponent(oracleAddress)}` : undefined;

  if (query.isPending) {
    return <StateMessage severity="info" message={intl.formatMessage({ id: 'market.advanced.loadingOracle' })} uthUrl={uthUrl} loading />;
  }
  if (query.isError) {
    return <StateMessage severity="error" message={intl.formatMessage({ id: 'market.advanced.oracleLoadError' })} uthUrl={uthUrl} />;
  }

  const construction = query.data.latest_trace?.analysis?.price_construction;
  const supported = construction?.schema_version === 2;
  if (!supported) {
    if (query.data.status === 'pending' || query.data.job?.retrace_pending) {
      return (
        <Box sx={{ display: 'grid', gap: 1 }}>
          <Alert
            severity="info"
            action={
              <Button color="inherit" size="small" onClick={() => void query.refetch()}>
                <FormattedMessage id="market.advanced.retryOracle" />
              </Button>
            }
          >
            <FormattedMessage id="market.advanced.oraclePending" />
          </Alert>
          <UthAnalysisLink url={uthUrl} />
        </Box>
      );
    }
    return <StateMessage severity="info" message={intl.formatMessage({ id: 'market.advanced.oracleUnavailable' })} uthUrl={uthUrl} />;
  }

  return (
    <ConstructionView
      construction={construction}
      response={query.data}
      market={market}
      explorerAddress={explorer.address}
      uthUrl={uthUrl}
    />
  );
}

function ConstructionView({
  construction,
  response,
  market,
  explorerAddress,
  uthUrl
}: {
  construction: UthOraclePriceConstruction;
  response: UthOracleResponse;
  market: MarketInterface;
  explorerAddress: (address: string) => string | undefined;
  uthUrl?: string;
}) {
  const intl = useIntl();
  const rows = Array.isArray(construction.rows) ? construction.rows : [];
  const rowsWithSections = buildRowsWithSections(rows, construction, market, intl);
  const statements = materialStatements(construction, rows);

  return (
    <Box sx={{ display: 'grid', gap: 1.5, minWidth: 0 }}>
      <PriceSummary construction={construction} market={market} response={response} />

      <ConstructionTable rows={rowsWithSections} explorerAddress={explorerAddress} />

      {statements.length > 0 && (
        <Box sx={{ display: 'grid', gap: 0.25 }}>
          {statements.map((statement) => (
            <Typography key={statement} variant="caption" color="text.secondary">
              {statement === 'denomination' ? (
                <FormattedMessage id="market.advanced.oracleDenominationStatement" />
              ) : (
                <FormattedMessage id="market.advanced.oracleAssumptionStatement" />
              )}
            </Typography>
          ))}
        </Box>
      )}
      <UthAnalysisLink url={uthUrl} />
    </Box>
  );
}

function PriceSummary({
  construction,
  market,
  response
}: {
  construction: UthOraclePriceConstruction;
  market: MarketInterface;
  response: UthOracleResponse;
}) {
  const observed = hasValue(construction.price?.observed) ? construction.price.observed : undefined;
  const derived = hasValue(construction.price?.derived) ? construction.price.derived : undefined;
  const headlineValue = observed ?? derived;
  const formula = construction.formula;
  const symbolic = compactFormula(formula?.symbolic);
  const numeric = compactFormula(formula?.numeric);
  const freshness = freshnessMessage(construction, response);
  const formulaResult = hasValue(formula?.result) ? formula.result : undefined;
  const derivedResult = formulaResult ?? derived;
  const formulaUnit = formula?.unit_derivation === 'partial' ? undefined : resolvedUnit(formula?.unit);
  const hasEquation = Boolean(symbolic || numeric || formulaResult);

  return (
    <Box sx={{ display: 'grid', gap: 0.5, minWidth: 0 }}>
      {hasEquation && (
        <Box sx={{ p: { xs: 1.25, sm: 1.5 }, bgcolor: 'background.default', borderRadius: 2, display: 'grid', gap: 0.35, minWidth: 0 }}>
          <Typography variant="subtitle2">
            <FormattedMessage id="market.advanced.oracleDerivedFormula" />
          </Typography>
          {symbolic && <Typography sx={{ fontFamily: 'monospace', fontSize: '0.85rem', overflowWrap: 'anywhere' }}>{symbolic}</Typography>}
          {(numeric || formulaResult) && (
            <Typography sx={{ fontFamily: 'monospace', fontSize: '0.85rem', overflowWrap: 'anywhere' }}>
              = {numeric || <ExactValue value={formulaResult} />}
              {!numeric && formulaUnit && ` ${formulaUnit}`}
            </Typography>
          )}
          <PriceResult
            observed={observed}
            observedBasis={construction.price?.observed_basis}
            observedBlock={construction.price?.observed_block}
            derived={derivedResult}
            derivedBasis={formulaResult != null ? formula?.basis : construction.price?.derived_basis}
            derivedBlock={formulaResult != null ? formula?.block : construction.price?.derived_block}
            market={market}
          />
          {freshness && (
            <Typography variant="caption" color="text.secondary">
              <FormattedMessage id={`market.advanced.oracleFreshnessMessage.${freshness}`} />
            </Typography>
          )}
        </Box>
      )}
      {!hasEquation && headlineValue != null && (
        <PriceResult
          observed={observed}
          observedBasis={construction.price?.observed_basis}
          observedBlock={construction.price?.observed_block}
          derived={derived}
          derivedBasis={construction.price?.derived_basis}
          derivedBlock={construction.price?.derived_block}
          market={market}
          standalone
        />
      )}
    </Box>
  );
}

function PriceResult({
  observed,
  observedBasis,
  observedBlock,
  derived,
  derivedBasis,
  derivedBlock,
  market,
  standalone = false
}: {
  observed?: UthOracleValue;
  observedBasis?: string | null;
  observedBlock?: UthOracleValue;
  derived?: UthOracleValue;
  derivedBasis?: string | null;
  derivedBlock?: UthOracleValue;
  market: MarketInterface;
  standalone?: boolean;
}) {
  if (!hasValue(observed) && !hasValue(derived)) return null;
  const sameValue = hasValue(observed) && hasValue(derived) && formatOracleValue(observed, 8) === formatOracleValue(derived, 8);
  const sameBasis = samePriceBasis(observedBasis, observedBlock, derivedBasis, derivedBlock);
  const showBoth = hasValue(observed) && hasValue(derived) && (!sameValue || !sameBasis);
  const resultLines = showBoth
    ? [
        { value: derived, label: 'market.advanced.oracleDerivedResult' },
        { value: observed, label: 'market.advanced.oracleObservedPrice' }
      ]
    : [
        {
          value: hasValue(observed) ? observed : derived,
          label: !hasValue(observed) && hasValue(derived) ? 'market.advanced.oracleDerived' : undefined
        }
      ];

  return (
    <Box sx={{ display: 'grid', gap: 0.15, pt: standalone ? 0 : 0.35 }}>
      {resultLines.map(({ value, label }, index) => (
        <Typography key={`${index}:${String(value)}`} variant="body1" fontWeight={700}>
          {label && (
            <Typography component="span" variant="caption" color="text.secondary" sx={{ mr: 0.75 }}>
              <FormattedMessage id={label} />
            </Typography>
          )}
          {market.collateralAsset?.symbol && market.loanAsset?.symbol ? (
            <>
              1 {market.collateralAsset.symbol} = <ExactValue value={value} /> {market.loanAsset.symbol}
            </>
          ) : (
            <ExactValue value={value} />
          )}
        </Typography>
      ))}
    </Box>
  );
}

function samePriceBasis(
  observedBasis?: string | null,
  observedBlock?: UthOracleValue,
  derivedBasis?: string | null,
  derivedBlock?: UthOracleValue
): boolean {
  if (observedBasis && derivedBasis) return observedBasis.toLowerCase() === derivedBasis.toLowerCase();
  return hasValue(observedBlock) && hasValue(derivedBlock) && String(observedBlock) === String(derivedBlock);
}

function ConstructionTable({
  rows,
  explorerAddress
}: {
  rows: Array<{ row: UthOracleConstructionRow; section?: string; depth: number }>;
  explorerAddress: (address: string) => string | undefined;
}) {
  const intl = useIntl();
  return (
    <TableContainer component={Box} sx={{ overflowX: 'auto', minWidth: 0 }}>
      <Table
        size="small"
        sx={{
          width: '100%',
          minWidth: { xs: 560, md: 0 },
          tableLayout: 'fixed',
          '& th, & td': { px: 1, py: 0.5, borderColor: 'divider', verticalAlign: 'top' },
          '& th': { color: 'text.secondary', fontSize: '0.7rem', fontWeight: 600, whiteSpace: 'nowrap' }
        }}
      >
        <colgroup>
          <col style={{ width: '28%' }} />
          <col style={{ width: '21%' }} />
          <col style={{ width: '31%' }} />
          <col style={{ width: '20%' }} />
        </colgroup>
        <TableHead>
          <TableRow>
            <TableCell>
              <FormattedMessage id="market.advanced.oracleComponent" />
            </TableCell>
            <TableCell>
              <FormattedMessage id="market.advanced.oracleMechanism" />
            </TableCell>
            <TableCell>
              <FormattedMessage id="market.advanced.oracleParameters" />
            </TableCell>
            <TableCell>
              <FormattedMessage id="market.advanced.oracleValue" />
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(({ row, section, depth }) => {
            const branch = branchType(row.relation);
            const rowAddress = row.address || addressFromNodeId(row.node_id);
            const addressUrl = rowAddress ? explorerAddress(rowAddress) : undefined;
            const mechanism =
              row.mechanism_label ||
              (row.operation ? humanize(row.operation) : undefined) ||
              (row.mechanism ? humanize(row.mechanism) : undefined);
            const rawParameters = parameterEntries(row.parameters);
            const isPriceAdjustment = row.operation?.toUpperCase() === 'PRICE_ADJUSTMENT' || /price\s+adjustment/i.test(mechanism ?? '');
            const parameters = isPriceAdjustment
              ? rawParameters
              : rawParameters.filter((parameter) => !parameterRedundant(parameter.label, mechanism));
            const unit = row.partial ? undefined : resolvedUnit(row.unit);
            return (
              <Fragment key={row.id}>
                {section && (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      sx={{
                        pt: 1.25,
                        pb: 0.25,
                        color: 'text.secondary',
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase'
                      }}
                    >
                      {section}
                    </TableCell>
                  </TableRow>
                )}
                {branch && (
                  <TableRow>
                    <TableCell colSpan={4} sx={{ pt: 1, pb: 0.25, color: 'text.secondary', fontSize: '0.75rem', fontWeight: 600 }}>
                      <FormattedMessage
                        id={branch === 'primary' ? 'market.advanced.oraclePrimaryBranch' : 'market.advanced.oracleBackupBranch'}
                      />
                      {typeof row.active === 'boolean' && (
                        <Chip
                          size="small"
                          sx={{ ml: 1 }}
                          label={intl.formatMessage({
                            id: row.active ? 'market.advanced.oracleSelected' : 'market.advanced.oracleStandby'
                          })}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                )}
                {isImplicitQuoteFactor(row) ? (
                  <TableRow id={rowAnchor(row.id)}>
                    <TableCell colSpan={4} sx={{ pl: 1.5, color: 'text.secondary', fontSize: '0.8rem' }}>
                      <FormattedMessage id="market.advanced.oracleNoIndependentQuoteFeed" /> ·{' '}
                      <FormattedMessage id="market.advanced.oracleFactor" />: <ExactValue value={row.value} missingLabel="1" />
                    </TableCell>
                  </TableRow>
                ) : (
                  <TableRow id={rowAnchor(row.id)} hover>
                    <TableCell>
                      <Box
                        sx={{
                          position: 'relative',
                          pl: Math.min(depth, 8) * 1.5,
                          minWidth: 0,
                          ...(depth > 0 && {
                            '&::before': {
                              content: '""',
                              position: 'absolute',
                              left: Math.min(depth, 8) * 1.5 - 0.5,
                              top: -4,
                              bottom: 0,
                              borderLeft: '1px solid',
                              borderColor: 'divider',
                              opacity: 0.55
                            },
                            '&::after': {
                              content: '""',
                              position: 'absolute',
                              left: Math.min(depth, 8) * 1.5 - 0.5,
                              top: 10,
                              width: 8,
                              borderTop: '1px solid',
                              borderColor: 'divider',
                              opacity: 0.55
                            }
                          })
                        }}
                      >
                        {row.label && rowAddress && addressUrl ? (
                          <Link
                            href={addressUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            underline="hover"
                            variant="body2"
                            sx={{ overflowWrap: 'anywhere' }}
                          >
                            {row.label}
                          </Link>
                        ) : (
                          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                            {row.label || (rowAddress ? shortAddress(rowAddress) : intl.formatMessage({ id: 'common.naShort' }))}
                          </Typography>
                        )}
                        {providerText(row.provider) && (
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ overflowWrap: 'anywhere' }}>
                            {providerText(row.provider)}
                          </Typography>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                        {mechanism || intl.formatMessage({ id: 'common.naShort' })}
                      </Typography>
                      {(row.binding === 'binding' || row.binding === 'tied') && (
                        <Chip size="small" sx={{ mt: 0.5 }} label={intl.formatMessage({ id: bindingMessageId(row.binding) })} />
                      )}
                    </TableCell>
                    <TableCell>
                      <ParameterList parameters={parameters} />
                    </TableCell>
                    <TableCell>
                      <ExactValue
                        value={row.value}
                        missingLabel={intl.formatMessage({ id: 'common.naShort' })}
                        percentage={row.unit?.includes('%')}
                      />
                      {unit && !(typeof row.value === 'string' && row.value.trim().endsWith('%')) && (
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ overflowWrap: 'anywhere' }}>
                          {unit}
                        </Typography>
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
      {rows.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>
          <FormattedMessage id="market.advanced.oracleNoRows" />
        </Typography>
      )}
    </TableContainer>
  );
}

function ParameterList({ parameters }: { parameters: Array<{ label: string; value: UthOracleValue; display?: string | null }> }) {
  if (parameters.length === 0) return null;
  return (
    <Box sx={{ display: 'grid', gap: 0.25, minWidth: 0 }}>
      {parameters.map((parameter, index) => {
        const value = parameter.display ?? parameter.value;
        return (
          <Box
            key={`${parameter.label}:${index}`}
            sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, auto) minmax(0, 1fr)', gap: 0.75 }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
              {parameter.label}:
            </Typography>
            <Typography variant="caption" title={value == null ? undefined : String(value)} sx={{ overflowWrap: 'anywhere' }}>
              {value == null ? '—' : (formatOraclePercentage(value) ?? formatOracleValue(value, 8) ?? String(value))}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}

function ExactValue({
  value,
  missingLabel = '—',
  percentage = false
}: {
  value?: UthOracleValue | undefined;
  missingLabel?: string;
  percentage?: boolean;
}) {
  const display = formatOraclePercentage(value, percentage) ?? formatOracleValue(value, 8);
  const exact = hasValue(value) ? String(value) : undefined;
  return (
    <Typography component="span" variant="body2" title={exact}>
      {display ?? missingLabel}
    </Typography>
  );
}

function StateMessage({
  severity,
  message,
  uthUrl,
  loading = false
}: {
  severity: 'info' | 'warning' | 'error';
  message: string;
  uthUrl?: string;
  loading?: boolean;
}) {
  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      {loading ? (
        <Box sx={{ py: 2, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1 }}>
          <CircularProgress size={20} />
          <Typography variant="body2" color="text.secondary">
            {message}
          </Typography>
        </Box>
      ) : (
        <Alert severity={severity}>{message}</Alert>
      )}
      <UthAnalysisLink url={uthUrl} />
    </Box>
  );
}

function UthAnalysisLink({ url }: { url?: string }) {
  if (!url) return null;
  return (
    <Link
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      underline="hover"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, width: 'fit-content', fontSize: '0.8rem' }}
    >
      <FormattedMessage id="market.advanced.oracleFullAnalysis" />
      <OpenInNewIcon sx={{ fontSize: 14 }} />
    </Link>
  );
}

function buildRowsWithSections(
  rows: UthOracleConstructionRow[],
  construction: UthOraclePriceConstruction,
  market: MarketInterface,
  intl: ReturnType<typeof useIntl>
): Array<{ row: UthOracleConstructionRow; section?: string; depth: number }> {
  const rowById = new Map(rows.map((row) => [row.id, row]));
  type Resolution = { role?: 'collateral' | 'loan'; scope: string; depth: number };
  const resolved = new Map<string, Resolution>();
  const resolve = (row: UthOracleConstructionRow, path = new Set<string>()): Resolution => {
    const known = resolved.get(row.id);
    if (known) return known;
    if (path.has(row.id)) return { scope: '__root__', depth: row.depth ?? 0 };
    const nextPath = new Set(path).add(row.id);
    const parent = row.parent_id ? rowById.get(row.parent_id) : undefined;
    const parentInfo: Resolution = parent ? resolve(parent, nextPath) : { scope: '__root__', depth: -1 };
    const branch = branchType(row.relation);
    const ownRole = compositionRole(row, construction, market);
    const role = ownRole ?? (branch ? undefined : parentInfo.role);
    const scope = branch ? `${parentInfo.scope}/${row.id}` : parentInfo.scope;
    const depth = row.depth ?? parentInfo.depth + 1;
    const result = { role, scope, depth };
    resolved.set(row.id, result);
    return result;
  };

  const emitted = new Set<string>();
  return rows.map((row) => {
    const info = resolve(row);
    const sectionKey = info.role ? `${info.scope}:${info.role}` : undefined;
    const section = sectionKey && !emitted.has(sectionKey) ? compositionHeading(info.role!, market, intl) : undefined;
    if (sectionKey) emitted.add(sectionKey);
    return { row, section, depth: Math.max(0, Math.min(info.depth, 8)) };
  });
}

function compositionRole(
  row: UthOracleConstructionRow,
  construction: UthOraclePriceConstruction,
  market: MarketInterface
): 'collateral' | 'loan' | undefined {
  const role = row.asset_role?.toLowerCase();
  if (role === 'collateral' || role === 'loan') return role;
  if (role !== 'base' && role !== 'quote') return undefined;
  const address = construction.assets?.[role]?.address?.toLowerCase();
  if (address && address === market.collateralAsset?.address?.toLowerCase()) return 'collateral';
  if (address && address === market.loanAsset?.address?.toLowerCase()) return 'loan';
  const symbol = construction.assets?.[role]?.symbol?.toLowerCase();
  if (symbol && symbol === market.collateralAsset?.symbol?.toLowerCase()) return 'collateral';
  if (symbol && symbol === market.loanAsset?.symbol?.toLowerCase()) return 'loan';
  return undefined;
}

function compositionHeading(role: 'collateral' | 'loan', market: MarketInterface, intl: ReturnType<typeof useIntl>): string {
  const heading = intl.formatMessage({ id: `market.${role}` }).toUpperCase();
  const symbol = role === 'collateral' ? market.collateralAsset?.symbol : market.loanAsset?.symbol;
  return symbol ? `${heading} · ${symbol}` : heading;
}

function materialStatements(construction: UthOraclePriceConstruction, rows: UthOracleConstructionRow[]): string[] {
  const notes = [...normalizeNotes(construction.notes), ...rows.flatMap((row) => normalizeNotes(row.notes))];
  const statements = new Set<string>();
  for (const note of notes) {
    const normalized = note.toLowerCase().replaceAll('_', ' ');
    if (/denominat|unit.{0,20}mismatch|mismatch.{0,20}unit/.test(normalized)) statements.add('denomination');
    if (/pricing assumption|price assumption|assumed price|assumption/.test(normalized)) statements.add('assumption');
  }
  return Array.from(statements);
}

function freshnessMessage(construction: UthOraclePriceConstruction, response: UthOracleResponse): string | undefined {
  const status = construction.freshness?.status?.toLowerCase() ?? '';
  if (response.job?.retrace_pending || response.status === 'pending') return 'reanalysisPending';
  if (
    status.includes('fail') ||
    status.includes('error') ||
    response.status.toLowerCase().includes('fail') ||
    response.status.toLowerCase().includes('error')
  ) {
    return 'refreshFailed';
  }

  const bases = [construction.formula?.basis, ...(construction.rows ?? []).map((row) => row.value_basis)]
    .filter((basis): basis is string => Boolean(basis))
    .map((basis) => basis.toLowerCase());
  const historical = bases.some((basis) => basis.includes('snapshot') || basis.includes('historical'));
  const mixed = bases.some((basis) => basis.includes('mixed'));
  if (historical && hasNewerObservedPrice(construction)) return 'historicalObservedNewer';
  if (historical) return 'historicalAnalysis';
  if (mixed && hasNewerObservedPrice(construction)) return 'mixedObservedNewer';
  return undefined;
}

function hasNewerObservedPrice(construction: UthOraclePriceConstruction): boolean {
  const observed = numericBlock(construction.price?.observed_block);
  const derived = numericBlock(construction.formula?.block ?? construction.price?.derived_block ?? construction.freshness?.value_block);
  return observed !== undefined && derived !== undefined && observed > derived;
}

function numericBlock(value: UthOracleValue | undefined): bigint | undefined {
  if (value === undefined || value === null || !/^\d+$/.test(String(value))) return undefined;
  return BigInt(value);
}

function compactFormula(formula?: string | string[] | null): string | undefined {
  const text = formulaLines(formula).join(' ').trim();
  if (!text) return undefined;
  return text
    .replace(/^\s*(?:(?:1\s*)?[×x*])\s*/i, '')
    .replace(/[+-]?\d+(?:\.\d+)?\s*%/g, (percentage) => formatOraclePercentage(percentage) ?? percentage)
    .trim();
}

function parameterRedundant(label: string, mechanism?: string): boolean {
  if (!mechanism) return false;
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const normalizedLabel = normalize(label);
  const normalizedMechanism = normalize(mechanism);
  const labelWords = normalizedLabel.split(' ').filter(Boolean);
  const mechanismWords = new Set(normalizedMechanism.split(' '));
  return labelWords.length > 0 && labelWords.every((word) => mechanismWords.has(word));
}

function isImplicitQuoteFactor(row: UthOracleConstructionRow): boolean {
  if (row.operation?.toUpperCase() === 'FIXED_VALUE') return false;
  const descriptor = [row.relation, row.mechanism, row.operation, row.label].filter(Boolean).join(' ').toLowerCase().replaceAll('_', ' ');
  return descriptor.includes('implicit quote factor');
}

function resolvedUnit(unit?: string | null): string | undefined {
  const normalized = unit?.trim();
  if (!normalized || /^(?:unknown|unresolved|partial|n\/?a|[-—?]+)$/i.test(normalized)) return undefined;
  return normalized;
}

function branchType(relation?: string | null): 'primary' | 'backup' | undefined {
  const normalized = relation?.toLowerCase() ?? '';
  if (normalized.includes('primary_oracle')) return 'primary';
  if (normalized.includes('backup_oracle')) return 'backup';
  return undefined;
}

function bindingMessageId(binding: NonNullable<UthOracleConstructionRow['binding']>): string {
  return `market.advanced.oracleBinding.${binding}`;
}

function parameterEntries(
  parameters: UthOracleConstructionRow['parameters']
): Array<{ label: string; value: UthOracleValue; display?: string | null }> {
  if (Array.isArray(parameters)) {
    return parameters.map((item) => ({ label: item.label, value: item.value ?? null, display: item.display ?? item.value_display }));
  }
  if (parameters && typeof parameters === 'object') {
    return Object.entries(parameters).map(([label, value]) => ({ label, value }));
  }
  return [];
}

function providerText(provider: UthOracleConstructionRow['provider']): string | undefined {
  if (typeof provider === 'string') return provider;
  return provider?.name || provider?.address || undefined;
}

function formulaLines(formula?: string | string[] | null): string[] {
  if (typeof formula === 'string') return formula ? [formula] : [];
  return Array.isArray(formula) ? formula.filter((line): line is string => typeof line === 'string') : [];
}

function normalizeNotes(notes?: string | string[] | null): string[] {
  if (typeof notes === 'string') return notes ? [notes] : [];
  return Array.isArray(notes) ? notes.filter((note): note is string => typeof note === 'string' && note.length > 0) : [];
}

function hasValue(value: unknown): value is string | number {
  return value !== undefined && value !== null && value !== '';
}

function rowAnchor(id: string): string {
  return `oracle-row-${encodeURIComponent(id)}`;
}

function humanize(value: string): string {
  const expanded = value.replaceAll('_', ' ').replaceAll('-', ' ').toLowerCase();
  return expanded.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}

function addressFromNodeId(nodeId?: string | null): string | undefined {
  const candidate = nodeId?.split(':').at(-1);
  return candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate) ? candidate : undefined;
}
