import { Button, styled } from '@mui/material';

export const PercentButton = styled(Button)({
  paddingInline: 8,
  backgroundColor: 'var(--surface2)',
  color: 'var(--ink2)',
  '&:hover': {
    backgroundColor: 'var(--menu-hover)'
  },
  '&[aria-pressed="true"], &[aria-pressed="true"]:hover': {
    backgroundColor: 'var(--accent-bg)',
    color: 'var(--ink)'
  }
});
