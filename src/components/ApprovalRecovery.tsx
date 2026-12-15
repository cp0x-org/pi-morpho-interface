import { Box, Button, Link, Typography } from '@mui/material';
import { FormattedMessage } from 'react-intl';
import { useExplorerUrl } from 'hooks/midnight/useExplorerUrl';
import type { ReceiptRetry } from 'utils/approvalReceipt';
import { shortenAddress } from 'utils/formatters';

export default function ApprovalRecovery({ chainId, recovery }: { chainId?: number; recovery?: ReceiptRetry }) {
  const explorer = useExplorerUrl(chainId);
  if (!recovery) return null;
  const url = explorer.tx(recovery.hash);
  return (
    <Box role="status" sx={{ mt: 2 }}>
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        <FormattedMessage id="common.approvalUnconfirmed" />{' '}
        {url ? (
          <Link href={url} target="_blank" rel="noopener noreferrer">
            {shortenAddress(recovery.hash)}
          </Link>
        ) : (
          recovery.hash
        )}
      </Typography>
      <Button size="small" variant="text" onClick={recovery.retry}>
        <FormattedMessage id="common.checkConfirmation" />
      </Button>
    </Box>
  );
}
