import { FormattedMessage } from 'react-intl';

// The theme capitalizes button text, which turns wstETH into WstETH and cbBTC into CbBTC.
// The ticker keeps the casing its token uses. The outer span keeps the label one flex item
// inside the button, so the space before the ticker survives.
export default function ApprovalLabel({ symbol = '' }: { symbol?: string }) {
  const display = symbol.toLowerCase() === 'wsteth' ? 'wstETH' : symbol;
  return (
    <span>
      <FormattedMessage id="common.approve" values={{ symbol: <span style={{ textTransform: 'none' }}>{display}</span> }} />
    </span>
  );
}
