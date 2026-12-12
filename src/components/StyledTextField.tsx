import { styled } from '@mui/material/styles';
import TextField from '@mui/material/TextField';

export const StyledTextField = styled(TextField)({
  '& .MuiInputBase-root': {
    borderRadius: 'var(--r-control)'
  }
});
