import { forwardRef, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { styled } from '@mui/material/styles';
import { TextField, type TextFieldProps } from '@mui/material';
import { useForkRef } from '@mui/material/utils';

const StyledAmountTextField = styled(TextField)(({ value, defaultValue }) => {
  const length = String(value ?? defaultValue ?? '').length;
  // Cp0xGrotesk tabular digits are 0.62em wide. Allow for the separator as another digit.
  const textWidthEm = Math.max(length, 1) * 0.62;
  // Reserve space for the caret after accounting for the input's inline padding.
  const extraWidth = '2 * var(--amount-input-padding) + 2px';

  return {
    // MUI's full-width InputBase wrapper focuses the input when its empty area is clicked.
    '& .MuiInputBase-root': {
      fontSize: 'var(--amount-input-font-size, clamp(18px, 4vw, 24px))',
      fontWeight: 600,
      fontVariantNumeric: 'tabular-nums',
      letterSpacing: '-0.6px',
      '&.MuiInputBase-fullWidth': {
        containerType: 'inline-size'
      },
      '&:has(.MuiInputBase-input[aria-invalid="true"])': {
        boxShadow: 'inset 0 0 0 1px var(--red)'
      }
    },
    '& .MuiInputBase-input': {
      '--amount-input-padding': '14px',
      '--amount-input-width': `calc(${length}ch + ${extraWidth})`,
      boxSizing: 'border-box',
      height: 'auto',
      letterSpacing: 'inherit',
      overflowX: 'auto',
      paddingBlock: 10,
      paddingInline: 'var(--amount-input-padding)',
      MozAppearance: 'textfield',
      '&::placeholder': {
        color: 'var(--dim)'
      },
      '&::-webkit-outer-spin-button, &::-webkit-inner-spin-button': {
        WebkitAppearance: 'none',
        margin: 0
      }
    },
    '& .MuiInputBase-fullWidth .MuiInputBase-input': {
      fontSize: `max(16px, min(1em, (100cqi - (${extraWidth})) / ${textWidthEm}))`
    }
  };
});

const AmountFull = styled('span')({
  display: 'block',
  color: 'var(--muted)',
  fontSize: '13px',
  overflowWrap: 'anywhere',
  whiteSpace: 'pre-wrap'
});

export const AmountTextField = forwardRef<HTMLDivElement, TextFieldProps>(function AmountTextField(
  { helperText, inputRef, ...props },
  ref
) {
  const [input, setInput] = useState<HTMLInputElement | null>(null);
  const [fullAmount, setFullAmount] = useState('');
  const amountInputRef = useForkRef(inputRef, setInput);
  const uncontrolled = props.value == null;

  const measureOverflow = useCallback(() => {
    setFullAmount(input instanceof HTMLInputElement && input.scrollWidth > input.clientWidth ? input.value : '');
  }, [input]);

  useLayoutEffect(measureOverflow);

  useEffect(() => {
    if (!(input instanceof HTMLInputElement)) return;

    const observer = new ResizeObserver(measureOverflow);
    observer.observe(input);
    if (uncontrolled) input.addEventListener('input', measureOverflow);
    // Loading the font can change the text width even if the input stays the same size.
    const fonts = input.ownerDocument.fonts;
    fonts?.addEventListener('loadingdone', measureOverflow);

    return () => {
      observer.disconnect();
      if (uncontrolled) input.removeEventListener('input', measureOverflow);
      fonts?.removeEventListener('loadingdone', measureOverflow);
    };
  }, [input, measureOverflow, uncontrolled]);

  return (
    <StyledAmountTextField
      {...props}
      ref={ref}
      inputRef={amountInputRef}
      helperText={
        fullAmount ? (
          <>
            <AmountFull data-ui="amount-full" aria-live="polite">
              {fullAmount}
            </AmountFull>
            {helperText}
          </>
        ) : (
          helperText
        )
      }
    />
  );
});

export const CustomInput = styled(AmountTextField)({
  '& .MuiInputBase-input': {
    width: 'var(--amount-input-width)',
    minWidth: 'min(14ch, 100%)',
    maxWidth: '100%',
    '@supports (field-sizing: content)': {
      width: 'auto',
      fieldSizing: 'content'
    },
    '&::placeholder': {
      fontWeight: 400
    }
  }
});
