import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link as RouterLink, type To } from 'react-router-dom';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import Box from '@mui/material/Box';
import { IconButton, Link, Tooltip, useMediaQuery } from '@mui/material';

/**
 * Shared first-column sizing for every table on the portfolio dashboard.
 * Keeping the name column fixed in pixels while leaving the remaining columns `auto`
 * aligns the vertical boundary between name and metrics regardless of how many columns a table has.
 */
export const DASHBOARD_NAME_COLUMN_SX = {
  width: { xs: 240, md: 300 },
  minWidth: { xs: 240, md: 300 },
  maxWidth: { xs: 240, md: 300 }
} as const;

const HOVER_LEAVE_GRACE_MS = 150;

const ELLIPSIS_SX = {
  display: 'block',
  minWidth: 0,
  maxWidth: '100%',
  flex: '0 1 auto',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap'
} as const;

const READONLY_FOCUS_SX = {
  '&:focus-visible': {
    outline: '2px solid currentColor',
    outlineOffset: '2px',
    borderRadius: '2px'
  }
} as const;

const TOUCH_REVEAL_BUTTON_SX = {
  flexShrink: 0,
  p: 0.5,
  minWidth: 24,
  minHeight: 24,
  color: 'text.secondary'
} as const;

const hasTouchInput = (): boolean => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

const matchesFocusVisible = (el: HTMLElement): boolean => {
  try {
    return el.matches(':focus-visible');
  } catch {
    return true;
  }
};

const isElementClipped = (el: HTMLElement | null, container: HTMLElement | null): boolean => {
  if (!el) return false;
  const target = container ?? el;
  const availableWidth = target.getBoundingClientRect().width;
  if (availableWidth > 0) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const textWidth = range.getBoundingClientRect().width;
    if (textWidth > 0) {
      return textWidth > availableWidth + 0.05;
    }
    return false;
  }
  return el.scrollWidth > target.clientWidth;
};

const isAnchorVisible = (el: HTMLElement | null): boolean => {
  if (!el || !el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  if (rect.right <= 0 || rect.left >= window.innerWidth || rect.bottom <= 0 || rect.top >= window.innerHeight) {
    return false;
  }
  let parent = el.parentElement;
  while (parent && parent !== document.body && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent);
    const clipsX = style.overflowX === 'auto' || style.overflowX === 'scroll' || style.overflowX === 'hidden' || style.overflowX === 'clip';
    const clipsY = style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflowY === 'hidden' || style.overflowY === 'clip';
    if (clipsX || clipsY) {
      const pRect = parent.getBoundingClientRect();
      if (clipsX && (rect.right <= pRect.left + 1 || rect.left >= pRect.right - 1)) {
        return false;
      }
      if (clipsY && (rect.bottom <= pRect.top + 1 || rect.top >= pRect.bottom - 1)) {
        return false;
      }
    }
    parent = parent.parentElement;
  }
  return true;
};

interface TruncatedNameProps {
  text: string;
  to?: To;
  ariaLabel?: string;
  underline?: 'none' | 'hover' | 'always';
  onClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Single-line label that truncates with an ellipsis and reveals the full text in a tooltip.
 * Desktop users reveal clipped names on hover or keyboard focus; touch-capable devices get a compact
 * tap-to-toggle button next to clipped labels so links and table scrolling keep native behavior.
 */
export const TruncatedName: React.FC<TruncatedNameProps> = ({ text, to, ariaLabel, underline = 'none', onClick }) => {
  const isCoarseOrNoHover = useMediaQuery('(hover: none), (pointer: coarse), (any-pointer: coarse)');
  const isTouchCapable = isCoarseOrNoHover || hasTouchInput();
  const [node, setNode] = useState<HTMLElement | null>(null);
  const nodeRef = useRef<HTMLElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [buttonNode, setButtonNode] = useState<HTMLButtonElement | null>(null);
  const buttonNodeRef = useRef<HTMLButtonElement | null>(null);
  const tooltipNodeRef = useRef<HTMLDivElement | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const triggerHoveredRef = useRef(false);
  const popperHoveredRef = useRef(false);
  const keyboardFocusedRef = useRef(false);
  const buttonToggledRef = useRef(false);
  const isOverflowingRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [buttonToggled, setButtonToggled] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);

  const attachRef = useCallback((el: HTMLElement | null) => {
    nodeRef.current = el;
    setNode(el);
  }, []);

  const attachButtonRef = useCallback((el: HTMLButtonElement | null) => {
    buttonNodeRef.current = el;
    setButtonNode(el);
  }, []);

  const getActiveAnchor = useCallback(
    () => (buttonToggledRef.current && buttonNodeRef.current ? buttonNodeRef.current : nodeRef.current),
    []
  );

  const clearLeaveTimer = useCallback(() => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  const syncOpenState = useCallback(() => {
    const shouldStayOpen =
      isOverflowingRef.current &&
      (triggerHoveredRef.current || popperHoveredRef.current || keyboardFocusedRef.current || buttonToggledRef.current);
    setOpen(shouldStayOpen);
  }, []);

  const dismissAll = useCallback(() => {
    clearLeaveTimer();
    triggerHoveredRef.current = false;
    popperHoveredRef.current = false;
    keyboardFocusedRef.current = false;
    buttonToggledRef.current = false;
    setButtonToggled(false);
    setOpen(false);
  }, [clearLeaveTimer]);

  const syncOverflow = useCallback(() => {
    const clipped = isElementClipped(nodeRef.current, wrapperRef.current);
    isOverflowingRef.current = clipped;
    setIsOverflowing(clipped);
    if (!clipped) {
      buttonToggledRef.current = false;
      setButtonToggled(false);
    }
    syncOpenState();
    return clipped;
  }, [syncOpenState]);

  useLayoutEffect(() => {
    let cancelled = false;
    syncOverflow();
    if (!node) return;

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncOverflow();
          })
        : null;
    observer?.observe(node);
    if (wrapperRef.current && wrapperRef.current !== node) {
      observer?.observe(wrapperRef.current);
    }
    document.fonts?.ready.then(() => {
      if (!cancelled) {
        syncOverflow();
      }
    });
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [node, text, syncOverflow]);

  const isLink = Boolean(to);

  useEffect(() => {
    dismissAll();
  }, [isLink, dismissAll]);

  useEffect(() => {
    if (!open) return;
    const handleResize = () => {
      if (!isAnchorVisible(getActiveAnchor())) {
        dismissAll();
        return;
      }
      syncOverflow();
    };
    const handleScroll = (event: Event) => {
      const anchor = getActiveAnchor();
      const target = event.target;
      const isAncestorScroll = target === document || (target instanceof Node && Boolean(anchor && target.contains(anchor)));
      if (!isAncestorScroll) return;
      const isInnerScrollContainer = target instanceof Element && target !== document.documentElement && target !== document.body;
      if ((buttonToggledRef.current && isInnerScrollContainer) || !isAnchorVisible(anchor)) {
        dismissAll();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissAll();
      }
    };
    const isInsideControl = (target: Node) =>
      Boolean(nodeRef.current?.contains(target) || buttonNodeRef.current?.contains(target) || tooltipNodeRef.current?.contains(target));
    const handlePointerDownOutside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !isInsideControl(target)) {
        dismissAll();
      }
    };
    const handleFocusInOutside = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof Node && !isInsideControl(target)) {
        dismissAll();
      }
    };
    window.addEventListener('resize', handleResize);
    document.addEventListener('scroll', handleScroll, true);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDownOutside);
    document.addEventListener('focusin', handleFocusInOutside);
    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDownOutside);
      document.removeEventListener('focusin', handleFocusInOutside);
    };
  }, [open, getActiveAnchor, syncOverflow, dismissAll]);

  useEffect(() => clearLeaveTimer, [clearLeaveTimer]);

  const scheduleHoverSync = useCallback(() => {
    clearLeaveTimer();
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = null;
      syncOpenState();
    }, HOVER_LEAVE_GRACE_MS);
  }, [clearLeaveTimer, syncOpenState]);

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch') return;
      clearLeaveTimer();
      triggerHoveredRef.current = true;
      syncOverflow();
    },
    [clearLeaveTimer, syncOverflow]
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch') return;
      triggerHoveredRef.current = false;
      scheduleHoverSync();
    },
    [scheduleHoverSync]
  );

  const handlePopperPointerEnter = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch') return;
      clearLeaveTimer();
      popperHoveredRef.current = true;
    },
    [clearLeaveTimer]
  );

  const handlePopperPointerLeave = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch') return;
      popperHoveredRef.current = false;
      scheduleHoverSync();
    },
    [scheduleHoverSync]
  );

  const handlePopperClick = useCallback((event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
  }, []);

  const handleFocus = useCallback(
    (event: React.FocusEvent<HTMLElement>) => {
      if (!matchesFocusVisible(event.currentTarget)) return;
      clearLeaveTimer();
      keyboardFocusedRef.current = true;
      syncOverflow();
    },
    [clearLeaveTimer, syncOverflow]
  );

  const handleBlur = useCallback(() => {
    keyboardFocusedRef.current = false;
    syncOpenState();
  }, [syncOpenState]);

  const handleLinkClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      dismissAll();
      onClick?.(event);
    },
    [dismissAll, onClick]
  );

  const handleTouchRevealClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      clearLeaveTimer();
      if (!syncOverflow()) return;
      const nextToggled = !buttonToggledRef.current;
      buttonToggledRef.current = nextToggled;
      setButtonToggled(nextToggled);
      syncOpenState();
    },
    [clearLeaveTimer, syncOverflow, syncOpenState]
  );

  const sharedPointerAndFocusProps = {
    onPointerEnter: handlePointerEnter,
    onPointerLeave: handlePointerLeave,
    onFocus: handleFocus,
    onBlur: handleBlur
  };

  const label = to ? (
    <Link
      ref={attachRef}
      component={RouterLink}
      to={to}
      color="inherit"
      underline={underline}
      aria-label={ariaLabel}
      onClick={handleLinkClick}
      {...sharedPointerAndFocusProps}
      sx={ELLIPSIS_SX}
    >
      {text}
    </Link>
  ) : (
    <Box
      ref={attachRef}
      component="span"
      tabIndex={isOverflowing ? 0 : undefined}
      {...sharedPointerAndFocusProps}
      sx={{ ...ELLIPSIS_SX, ...READONLY_FOCUS_SX }}
    >
      {text}
    </Box>
  );

  const popperAnchorEl = buttonToggled && buttonNode ? buttonNode : undefined;

  return (
    <Box ref={wrapperRef} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, minWidth: 0, maxWidth: '100%', flex: '0 1 auto' }}>
      <Tooltip
        title={text}
        arrow
        open={open}
        disableHoverListener
        disableFocusListener
        disableTouchListener
        placement="top"
        slotProps={{
          tooltip: {
            ref: tooltipNodeRef,
            sx: { overflowWrap: 'anywhere' }
          },
          popper: {
            ...(popperAnchorEl ? { anchorEl: popperAnchorEl } : {}),
            onClick: handlePopperClick,
            onPointerEnter: handlePopperPointerEnter,
            onPointerLeave: handlePopperPointerLeave,
            sx: {
              '&[data-popper-reference-hidden]': {
                visibility: 'hidden',
                pointerEvents: 'none'
              }
            }
          }
        }}
      >
        {label}
      </Tooltip>
      {isTouchCapable && isOverflowing && (
        <IconButton
          ref={attachButtonRef}
          type="button"
          size="small"
          aria-label={text}
          aria-expanded={open}
          onClick={handleTouchRevealClick}
          sx={TOUCH_REVEAL_BUTTON_SX}
        >
          <InfoOutlinedIcon sx={{ fontSize: 16 }} />
        </IconButton>
      )}
    </Box>
  );
};
