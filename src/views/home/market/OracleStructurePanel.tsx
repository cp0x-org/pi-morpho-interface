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
import { Fragment, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import type { UseQueryResult } from '@tanstack/react-query';
import type { MarketInterface } from 'types/market';
import { useExplorerUrl } from 'hooks/midnight/useExplorerUrl';
import {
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
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const price = construction.price;
  const formula = construction.formula;
  const observedPrice = hasValue(price?.observed) ? price.observed : undefined;
  const shownPrice = observedPrice ?? price?.derived;
  const isReconstructed = observedPrice === undefined && hasValue(price?.derived);
  const baseSymbol = construction.assets?.base?.symbol || '—';
  const quoteSymbol = construction.assets?.quote?.symbol || '—';
  const freshnessStatus = construction.freshness?.status;
  const stale = freshnessStatus === 'structurally_stale';
  const retracePending = response.job?.retrace_pending === true;
  const lastSectionByParent = new Map<string, string | null>();

  const rowsWithSections = rows.map((row) => {
    const parentKey = row.parent_id ?? '__root__';
    const section = compositionSection(row, construction, market, intl);
    const showSection = Boolean(section && lastSectionByParent.get(parentKey) !== section);
    lastSectionByParent.set(parentKey, section ?? null);
    return { row, section: showSection ? section : undefined };
  });

  return (
    <Box sx={{ display: 'grid', gap: 1.5, minWidth: 0 }}>
      {(stale || retracePending || response.status === 'pending') && (
        <Alert severity={stale ? 'warning' : 'info'}>
          <FormattedMessage
            id={
              stale
                ? retracePending
                  ? 'market.advanced.oracleStaleReanalysis'
                  : 'market.advanced.oracleStale'
                : 'market.advanced.oraclePending'
            }
          />
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 0.75 }}>
        <Typography variant="body1" fontWeight={600}>
          1 {baseSymbol} = <ExactValue value={shownPrice} missingLabel={intl.formatMessage({ id: 'common.naShort' })} /> {quoteSymbol}
        </Typography>
        {isReconstructed && <Chip size="small" label={intl.formatMessage({ id: 'market.advanced.oracleReconstructed' })} />}
      </Box>

      <FreshnessSummary construction={construction} />

      {formula && <FormulaBlock formula={formula} />}

      <ConstructionTable rows={rowsWithSections} rowById={rowById} explorerAddress={explorerAddress} />

      <NotesBlock notes={construction.notes} />
      <UthAnalysisLink url={uthUrl} />
    </Box>
  );
}

function FormulaBlock({ formula }: { formula: NonNullable<UthOraclePriceConstruction['formula']> }) {
  const symbolic = formulaLines(formula.symbolic);
  const numeric = formulaLines(formula.numeric);
  const result = formatOracleValue(formula.result);
  if (!symbolic.length && !numeric.length && result == null) return null;

  return (
    <Box sx={{ p: { xs: 1.25, sm: 1.5 }, bgcolor: 'background.default', borderRadius: 2, minWidth: 0 }}>
      <Typography variant="subtitle2" sx={{ mb: 0.75 }}>
        <FormattedMessage id="market.advanced.oracleFormula" />
      </Typography>
      {symbolic.length > 0 && <FormulaLines label={<FormattedMessage id="market.advanced.oracleSymbolic" />} lines={symbolic} />}
      {numeric.length > 0 && <FormulaLines label={<FormattedMessage id="market.advanced.oracleNumeric" />} lines={numeric} />}
      {result != null && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
          <Typography variant="caption" color="text.secondary">
            <FormattedMessage id="market.advanced.oracleFormulaResult" />:
          </Typography>
          <ExactValue value={formula.result} />
          {formula.unit && (
            <Typography variant="caption" color="text.secondary">
              {formula.unit}
            </Typography>
          )}
          <BasisMeta basis={formula.basis} block={formula.block} />
        </Box>
      )}
    </Box>
  );
}

function FormulaLines({ label, lines }: { label: ReactNode; lines: string[] }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'auto minmax(0, 1fr)' }, columnGap: 1.25, rowGap: 0.25, mt: 0.5 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Box sx={{ fontFamily: 'monospace', fontSize: '0.8rem', lineHeight: 1.65, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {lines.map((line, index) => (
          <Box key={`${index}:${line}`}>{line}</Box>
        ))}
      </Box>
    </Box>
  );
}

function FreshnessSummary({ construction }: { construction: UthOraclePriceConstruction }) {
  const freshness = construction.freshness;
  const status = freshness?.status;
  const statusLabel = status
    ? ((
        {
          structurally_stale: 'market.advanced.oracleFreshness.structurally_stale',
          snapshot: 'market.advanced.oracleFreshness.snapshot',
          mixed: 'market.advanced.oracleFreshness.mixed',
          refreshed: 'market.advanced.oracleFreshness.refreshed'
        } as Record<string, string>
      )[status] ?? status)
    : undefined;
  const derivedBlock = construction.price?.derived_block;
  const observedBlock = construction.price?.observed_block;
  const formulaBlock = construction.formula?.block;
  const freshnessBlock = freshness?.block;
  const hasMetadata =
    status ||
    hasValue(derivedBlock) ||
    hasValue(observedBlock) ||
    hasValue(formulaBlock) ||
    hasValue(freshnessBlock) ||
    hasValue(freshness?.analysis_block) ||
    hasValue(freshness?.value_block) ||
    construction.price?.derived_basis ||
    construction.formula?.basis;
  if (!hasMetadata) return null;

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
      {status && <Chip size="small" variant="outlined" label={<FormattedMessage id={statusLabel!} defaultMessage={humanize(status)} />} />}
      {construction.price?.observed_basis && (
        <BasisMeta basis={construction.price.observed_basis} block={observedBlock} labelId="market.advanced.oracleObservedBasis" />
      )}
      {construction.price?.derived_basis && (
        <BasisMeta basis={construction.price.derived_basis} block={derivedBlock} labelId="market.advanced.oracleDerivedBasis" />
      )}
      {hasValue(observedBlock) && !construction.price?.observed_basis && (
        <BasisMeta block={observedBlock} labelId="market.advanced.oracleObservedBlock" />
      )}
      {hasValue(freshness?.analysis_block) && <BasisMeta block={freshness?.analysis_block} labelId="market.advanced.oracleAnalysisBlock" />}
      {hasValue(freshness?.value_block) && (!hasValue(derivedBlock) || String(freshness.value_block) !== String(derivedBlock)) && (
        <BasisMeta block={freshness?.value_block} labelId="market.advanced.oracleValueBlock" />
      )}
      {construction.formula?.basis && (
        <BasisMeta basis={construction.formula.basis} block={formulaBlock} labelId="market.advanced.oracleFormulaBasis" />
      )}
      {!construction.formula?.basis && hasValue(formulaBlock) && (
        <BasisMeta block={formulaBlock} labelId="market.advanced.oracleFormulaBlock" />
      )}
      {!hasValue(derivedBlock) && hasValue(freshnessBlock) && (
        <BasisMeta block={freshnessBlock} labelId="market.advanced.oracleFreshnessBlock" />
      )}
    </Box>
  );
}

function BasisMeta({ basis, block, labelId }: { basis?: string | null; block?: UthOracleValue; labelId?: string }) {
  if (!basis && !hasValue(block)) return null;
  return (
    <Typography variant="caption" color="text.secondary">
      {labelId && (
        <>
          <FormattedMessage id={labelId} />:{' '}
        </>
      )}
      {basis && (
        <>
          {basis}
          {hasValue(block) ? ' · ' : ''}
        </>
      )}
      {hasValue(block) && (
        <>
          <FormattedMessage id="market.advanced.oracleBlock" /> {String(block)}
        </>
      )}
    </Typography>
  );
}

function ConstructionTable({
  rows,
  rowById,
  explorerAddress
}: {
  rows: Array<{ row: UthOracleConstructionRow; section?: string }>;
  rowById: Map<string, UthOracleConstructionRow>;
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
          '& th, & td': { px: 1, py: 0.75, borderColor: 'divider', verticalAlign: 'top' },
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
          {rows.map(({ row, section }) => {
            const branch = branchType(row.relation);
            const reference = row.reference_row_id ? rowById.get(row.reference_row_id) : undefined;
            const rowAddress = row.address || addressFromNodeId(row.node_id);
            const addressUrl = rowAddress ? explorerAddress(rowAddress) : undefined;
            const mechanism =
              row.mechanism_label ||
              (row.mechanism ? humanize(row.mechanism) : undefined) ||
              (row.operation ? humanize(row.operation) : undefined);
            const parameters = parameterEntries(row.parameters);
            return (
              <Fragment key={row.id}>
                {section && (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      sx={{
                        pt: 2,
                        pb: 0.5,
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
                    <TableCell colSpan={4} sx={{ pt: 1.5, pb: 0.5, color: 'text.secondary', fontSize: '0.75rem', fontWeight: 600 }}>
                      <FormattedMessage
                        id={branch === 'primary' ? 'market.advanced.oraclePrimaryBranch' : 'market.advanced.oracleBackupBranch'}
                      />
                      {typeof row.active === 'boolean' && (
                        <Chip
                          size="small"
                          sx={{ ml: 1 }}
                          label={intl.formatMessage({ id: row.active ? 'market.advanced.oracleActive' : 'market.advanced.oracleInactive' })}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                )}
                <TableRow id={rowAnchor(row.id)} hover>
                  <TableCell>
                    <Box sx={{ pl: Math.min(Math.max(row.depth ?? 0, 0), 8) * 1.5, minWidth: 0 }}>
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
                      {row.relation && !branch && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {humanize(row.relation)}
                        </Typography>
                      )}
                      {reference && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          <FormattedMessage id="market.advanced.oracleReference" />{' '}
                          <Link href={`#${rowAnchor(reference.id)}`} underline="hover">
                            {reference.label || reference.id}
                          </Link>
                        </Typography>
                      )}
                      {row.reference_row_id && !reference && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          <FormattedMessage id="market.advanced.oracleReferenceMissing" />
                        </Typography>
                      )}
                      {row.partial && (
                        <Typography variant="caption" color="warning.main" display="block">
                          <FormattedMessage id="market.advanced.oraclePartialUnit" />
                          {typeof row.partial === 'string' ? ` · ${row.partial}` : ''}
                        </Typography>
                      )}
                      {typeof row.active === 'boolean' && !branch && (
                        <Chip
                          size="small"
                          sx={{ mt: 0.5 }}
                          label={intl.formatMessage({ id: row.active ? 'market.advanced.oracleActive' : 'market.advanced.oracleInactive' })}
                        />
                      )}
                      <NotesBlock notes={row.notes} compact />
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                      {mechanism || intl.formatMessage({ id: 'common.naShort' })}
                    </Typography>
                    {row.binding && (
                      <Chip size="small" sx={{ mt: 0.5 }} label={intl.formatMessage({ id: bindingMessageId(row.binding) })} />
                    )}
                  </TableCell>
                  <TableCell>
                    <ParameterList parameters={parameters} />
                  </TableCell>
                  <TableCell>
                    <ExactValue value={row.value} missingLabel={intl.formatMessage({ id: 'common.naShort' })} />
                    {row.unit && (
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ overflowWrap: 'anywhere' }}>
                        {row.unit}
                      </Typography>
                    )}
                    <BasisMeta
                      basis={row.value_basis}
                      block={row.value_block}
                      labelId={row.value_basis ? 'market.advanced.oracleValueBasis' : 'market.advanced.oracleValueBlock'}
                    />
                  </TableCell>
                </TableRow>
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
  if (parameters.length === 0)
    return (
      <Typography variant="body2" color="text.secondary">
        —
      </Typography>
    );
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
            <Typography variant="caption" sx={{ overflowWrap: 'anywhere' }}>
              {value == null ? '—' : String(value)}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}

function ExactValue({ value, missingLabel = '—' }: { value?: UthOracleValue | undefined; missingLabel?: string }) {
  const display = formatOracleValue(value);
  const exact = hasValue(value) ? String(value) : undefined;
  return (
    <Typography component="span" variant="body2" title={exact}>
      {display ?? missingLabel}
    </Typography>
  );
}

function NotesBlock({ notes, compact = false }: { notes?: string | string[] | null; compact?: boolean }) {
  const list = normalizeNotes(notes);
  const intl = useIntl();
  if (!list.length) return null;
  if (compact) {
    return (
      <Box component="details" sx={{ mt: 0.5, color: 'text.secondary', fontSize: '0.75rem' }}>
        <Box component="summary" sx={{ cursor: 'pointer' }}>
          {intl.formatMessage({ id: 'market.advanced.oracleNotes' })} ({list.length})
        </Box>
        <Box component="ul" sx={{ pl: 2, my: 0.5 }}>
          {list.map((note, index) => (
            <Box component="li" key={`${index}:${note}`}>
              {note}
            </Box>
          ))}
        </Box>
      </Box>
    );
  }
  return (
    <Box component="details" sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>
      <Box component="summary" sx={{ cursor: 'pointer' }}>
        <FormattedMessage id="market.advanced.oracleNotes" /> ({list.length})
      </Box>
      <Box component="ul" sx={{ pl: 2, my: 0.5 }}>
        {list.map((note, index) => (
          <Box component="li" key={`${index}:${note}`}>
            {note}
          </Box>
        ))}
      </Box>
    </Box>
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

function compositionSection(
  row: UthOracleConstructionRow,
  construction: UthOraclePriceConstruction,
  market: MarketInterface,
  intl: ReturnType<typeof useIntl>
): string | undefined {
  const role = row.asset_role?.toLowerCase();
  if (role === 'collateral') return intl.formatMessage({ id: 'market.collateral' });
  if (role === 'loan') return intl.formatMessage({ id: 'market.loan' });
  if (role !== 'base' && role !== 'quote') return undefined;

  const address = construction.assets?.[role]?.address?.toLowerCase();
  const collateralAddress = market.collateralAsset?.address?.toLowerCase();
  const loanAddress = market.loanAsset?.address?.toLowerCase();
  if (address && collateralAddress && address === collateralAddress) return intl.formatMessage({ id: 'market.collateral' });
  if (address && loanAddress && address === loanAddress) return intl.formatMessage({ id: 'market.loan' });
  return intl.formatMessage({ id: role === 'base' ? 'market.advanced.oracleBase' : 'market.advanced.oracleQuote' });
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
  return value.replaceAll('_', ' ').replaceAll('-', ' ');
}

function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}

function addressFromNodeId(nodeId?: string | null): string | undefined {
  const candidate = nodeId?.split(':').at(-1);
  return candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate) ? candidate : undefined;
}
