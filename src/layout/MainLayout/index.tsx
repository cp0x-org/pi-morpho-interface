import { useEffect, useLayoutEffect, useRef, type MouseEvent } from 'react';
import { matchPath, Outlet, useHref, useLocation, useNavigate } from 'react-router-dom';
import { AppShell } from '@cp0x/pi-ui';
// The top menu of cp0x.com, the same in every cp0x interface: registers <cp0x-site-menu>.
import '@cp0x/site-menu';
import type {} from '@cp0x/site-menu/react';

// material-ui
import { styled, useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import Container from '@mui/material/Container';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';

// project imports
import { donate, footerLinks, socials } from './Footer';
import ConnectButtonCustom from 'components/ConnectButtonCustom';
import LanguageSwitcher from 'components/LanguageSwitcher';
import Loader from 'ui-component/Loader';
import Breadcrumbs from 'ui-component/extended/Breadcrumbs';

// third party
import { useIntl } from 'react-intl';

import useConfig from 'hooks/useConfig';
import { handlerDrawerOpen, useGetMenuMaster } from 'api/menu';
import { routes } from 'utils/routes';
import './MainLayout.css';

// ==============================|| MAIN LAYOUT ||============================== //

const SectionTab = styled(Tab)({
  fontSize: 'var(--t-nav-size)',
  fontWeight: 600,
  whiteSpace: 'nowrap',
  textTransform: 'none',
  minWidth: 0,
  maxWidth: 'none',
  paddingInline: 'clamp(12px, 3vw, 24px)',
  color: 'var(--muted)',
  '&.Mui-selected, &.Mui-selected:hover': {
    color: 'var(--ink)',
    backgroundColor: 'var(--accent-bg)'
  },
  '@media (max-width: 599.95px)': {
    fontSize: 'var(--t-body-size)',
    paddingInline: 'clamp(8px, 2.5vw, 24px)'
  }
});

export default function MainLayout() {
  const theme = useTheme();
  const intl = useIntl();
  const downMD = useMediaQuery(theme.breakpoints.down('md'));
  const downSM = useMediaQuery(theme.breakpoints.down('sm'));

  const { miniDrawer } = useConfig();
  const { menuMasterLoading } = useGetMenuMaster();
  const shellRef = useRef<HTMLDivElement>(null);

  // Portfolio first, then Morpho's order. `match` lists the path prefixes owned by a section, detail pages included.
  const tabs = [
    { labelId: 'nav.portfolio', path: routes.portfolio(), match: ['/portfolio'] },
    { labelId: 'nav.vaults', path: routes.vaults(), match: ['/vaults', '/vault/'] },
    { labelId: 'nav.variable', path: routes.variable(), match: ['/variable'] },
    { labelId: 'nav.fixed', path: routes.fixed(), match: ['/fixed'] }
  ];

  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === '/' || matchPath('/portfolio', location.pathname) !== null;
  const homeHref = useHref('/');
  const currentTabIndex = tabs.findIndex((tab) =>
    tab.match.some((prefix) =>
      prefix.endsWith('/')
        ? location.pathname.startsWith(prefix)
        : location.pathname === prefix || location.pathname.startsWith(`${prefix}/`)
    )
  );

  const handleChange = (event: React.SyntheticEvent, newValue: number) => {
    navigate(tabs[newValue].path);
  };

  const socialLinks = socials.map(({ labelId, ...social }) => ({ ...social, label: intl.formatMessage({ id: labelId }) }));
  const localizedFooterLinks = footerLinks.map(({ href, label, labelId }) => ({
    href,
    label: labelId === undefined ? label : intl.formatMessage({ id: labelId })
  }));

  const handleShellClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href]');
    const shellSection = link?.closest('header, footer');
    if (!link || shellSection?.parentElement?.parentElement !== event.currentTarget) return;

    const href = link.getAttribute('href');
    // AppShell renders anchors (new-tab links carry their target); a plain click on Home navigates inside the app.
    if (href === homeHref && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      navigate('/', { replace: isHome && location.search === '' && location.hash === '' });
    }
  };

  useEffect(() => {
    window.history.scrollRestoration = 'manual';
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    handlerDrawerOpen(!miniDrawer);
  }, [miniDrawer]);

  useEffect(() => {
    downMD && handlerDrawerOpen(false);
  }, [downMD]);

  useLayoutEffect(() => {
    if (menuMasterLoading) return;
    const header = shellRef.current?.querySelector<HTMLElement>(':scope > div > header');
    if (!header) return;

    const rootStyle = document.documentElement.style;
    const updateHeaderHeight = () => {
      // The scroll margin uses layout pixels, including when pi-ui zooms the root.
      rootStyle.setProperty('--app-header-h', `${header.offsetHeight}px`);
    };
    updateHeaderHeight();

    const observer = new ResizeObserver(updateHeaderHeight);
    observer.observe(header, { box: 'border-box' });
    return () => {
      observer.disconnect();
      rootStyle.removeProperty('--app-header-h');
    };
  }, [menuMasterLoading]);

  if (menuMasterLoading) return <Loader />;

  return (
    <div ref={shellRef} className="morpho-shell" onClick={handleShellClick}>
      <AppShell
        product="Morpho"
        homeHref={homeHref}
        // Below 1200 px the links, the wallet and the language switch do not fit one row: the burger takes over.
        menu={<cp0x-site-menu locale={intl.locale} mobile-below={1199} />}
        labels={{
          menu: intl.formatMessage({ id: 'nav.openMenu' }),
          closeMenu: intl.formatMessage({ id: 'nav.closeMenu' }),
          nav: intl.formatMessage({ id: 'nav.siteLinks' }),
          copied: intl.formatMessage({ id: 'common.copied' }),
          copyFailed: intl.formatMessage({ id: 'common.addressCopyFailed' }),
          copyAddress: (label) => intl.formatMessage({ id: 'common.copyAddressAria' }, { address: label })
        }}
        actions={
          <>
            <LanguageSwitcher />
            <ConnectButtonCustom chainStatus="icon" />
          </>
        }
        donate={donate}
        socials={socialLinks}
        footerLinks={localizedFooterLinks}
      >
        <Container id="main-content" data-ui="page" maxWidth="lg" sx={{ pt: 2, pb: 4 }}>
          <Breadcrumbs card={false} sx={{ boxShadow: 'none' }} />
          <Tabs
            value={currentTabIndex === -1 ? false : currentTabIndex}
            onChange={handleChange}
            centered={!downSM}
            aria-label={intl.formatMessage({ id: 'nav.mainSections' })}
            sx={{ width: 'fit-content', maxWidth: '100%', mx: 'auto', '& .MuiTabs-list': { flexWrap: 'wrap', justifyContent: 'center' } }}
          >
            {tabs.map((tab, index) => (
              <SectionTab
                key={tab.path}
                label={intl.formatMessage({ id: tab.labelId })}
                onClick={() => {
                  if (currentTabIndex === index) {
                    navigate(tab.path, { replace: true, state: { refresh: Date.now() } });
                  } else {
                    navigate(tab.path);
                  }
                }}
              />
            ))}
          </Tabs>
          <Box sx={{ pt: 3 }}>
            <Outlet />
          </Box>
        </Container>
      </AppShell>
    </div>
  );
}
