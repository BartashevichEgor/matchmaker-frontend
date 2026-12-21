import { tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useState } from 'react';
import { useLocation, Link, Outlet, type Location as RouterLocation } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { OnlineBroadcastProvider } from '../../app/providers/OnlineBroadcastProvider';
import { getUnreadCount, NOTIFICATIONS_UPDATED_EVENT } from '../../shared/lib/api/matching-api';
import { LanguageSelector } from '../../shared/i18n/LanguageSelector';

type NavItem = {
  path: string;
  displayLabel: string;
  icon: SidebarIconName;
  exact?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { path: '/feed', get displayLabel() { return tr('catalog'); }, icon: 'feed', exact: true },
  { path: '/matches', get displayLabel() { return tr('matches'); }, icon: 'matches', exact: true },
  { path: '/chats', get displayLabel() { return tr('chats'); }, icon: 'chats', exact: true },
  { path: '/notifications', get displayLabel() { return tr('notifications'); }, icon: 'notifications', exact: true },
  { path: '/profile', get displayLabel() { return tr('profile'); }, icon: 'profile' },
  { path: '/favorites', get displayLabel() { return tr('favorites'); }, icon: 'favorites', exact: true },
];

const MOBILE_NAV_ITEMS = NAV_ITEMS;

type SidebarIconName = 'feed' | 'projects' | 'favorites' | 'profile' | 'matches' | 'chats' | 'notifications' | 'logout' | 'menu';

function SidebarIcon({ name }: { name: SidebarIconName }) {
  useLocale();
  const commonProps = {
    className: 'sidebar-icon',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: '1.8',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };

  switch (name) {
    case 'feed':
      return (
        <svg {...commonProps}>
          <path d="M5 4.75h14a1.25 1.25 0 0 1 1.25 1.25v12A1.25 1.25 0 0 1 19 19.25H5A1.25 1.25 0 0 1 3.75 18V6A1.25 1.25 0 0 1 5 4.75Z" />
          <path d="M7.5 9h9M7.5 12h9M7.5 15h5" />
        </svg>
      );
    case 'projects':
      return (
        <svg {...commonProps}>
          <path d="M4.5 6.75A1.75 1.75 0 0 1 6.25 5h4l1.5 1.75h6A1.75 1.75 0 0 1 19.5 8.5v8.75A1.75 1.75 0 0 1 17.75 19h-11A1.75 1.75 0 0 1 5 17.25l-.5-10.5Z" />
          <path d="M5 9h14" />
        </svg>
      );
    case 'favorites':
      return (
        <svg {...commonProps}>
          <path d="M7 3.75h10A1.75 1.75 0 0 1 18.75 5.5v15L12 16.25l-6.75 4.25v-15A1.75 1.75 0 0 1 7 3.75Z" />
        </svg>
      );
    case 'profile':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="8" r="3.25" />
          <path d="M5.25 19a6.75 6.75 0 0 1 13.5 0" />
        </svg>
      );
    case 'matches':
      return (
        <svg {...commonProps}>
          <path d="M20.25 8.5c0 5.25-8.25 10-8.25 10S3.75 13.75 3.75 8.5A4.25 4.25 0 0 1 12 6.8a4.25 4.25 0 0 1 8.25 1.7Z" />
        </svg>
      );
    case 'chats':
      return (
        <svg {...commonProps}>
          <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.8-3.2A7.5 7.5 0 1 1 20 11.5Z" />
          <path d="M8.5 11.5h.01M12.5 11.5h.01M16.5 11.5h.01" />
        </svg>
      );
    case 'notifications':
      return (
        <svg {...commonProps}>
          <path d="M18 9a6 6 0 0 0-12 0c0 7-2.5 7-2.5 8.5h17C20.5 16 18 16 18 9Z" />
          <path d="M10 21h4" />
        </svg>
      );
    case 'logout':
      return (
        <svg {...commonProps}>
          <path d="M10 5H6.75A1.75 1.75 0 0 0 5 6.75v10.5A1.75 1.75 0 0 0 6.75 19H10" />
          <path d="M14 8l4 4-4 4M18 12H9" />
        </svg>
      );
    case 'menu':
      return (
        <svg {...commonProps}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      );
  }
}

function isActive(location: RouterLocation, path: string, exact?: boolean): boolean {
  if (exact) {
    return location.pathname === path;
  }
  return location.pathname.startsWith(path);
}

export function AppLayout() {
  useLocale();
  const { logout, authError, user } = useAuth();
  const location = useLocation();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const refreshUnreadCount = () => {
      getUnreadCount(controller.signal).then(({ unread_count }) => {
        if (Number.isFinite(unread_count) && unread_count >= 0) setUnreadCount(unread_count);
      }).catch(() => {
        if (!controller.signal.aborted) setUnreadCount(0);
      });
    };
    refreshUnreadCount();
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, refreshUnreadCount);
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, refreshUnreadCount);
      controller.abort();
    };
  }, [location.pathname]);

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  const handleLogout = async () => {
    if (isLoggingOut) {
      return;
    }

    setLogoutError(null);
    setIsLoggingOut(true);

    try {
      await logout();
    } catch {
      setLogoutError(tr('could_not_log_out_please_try_again'));
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <OnlineBroadcastProvider key={user?.id ?? 'anonymous'} userId={user?.id ?? null}>
    <div className="app-layout">
      {isMobileMenuOpen ? (
        <button
          className="app-sidebar__backdrop"
          type="button"
          aria-label={tr('close_sidebar')}
          onClick={closeMobileMenu}
        />
      ) : null}

      <aside
        className={`app-sidebar${isMobileMenuOpen ? ' app-sidebar--open' : ''}`}
        aria-label={tr('sidebar_navigation')}
      >
        <div className="app-sidebar__brand-story" aria-hidden="true">
          <img src="/assets/matchmaker-logo.png" alt="" />
          <strong>Matchmaker</strong>
          <span>{tr('teams_start_with_a_match')}</span>
        </div>
        <div className="app-sidebar__bottom">
          <p className="app-sidebar__footer-copy">{tr('people_skills_and_projects')}<br />{tr('in_one_place')}</p>
          <LanguageSelector />
        </div>

        <nav className="app-sidebar__nav" aria-label={tr('main_navigation')}>
          <ul className="app-sidebar__nav-list">
            {NAV_ITEMS.map((item) => (
              <li key={item.path} className="app-sidebar__nav-item">
                <Link
                  to={item.path}
                  className={`app-sidebar__link${isActive(location, item.path, item.exact) ? ' app-sidebar__link--active' : ''}`}
                  title={item.displayLabel}
                  aria-label={item.path === '/notifications' && unreadCount > 0 ? tr('nav_unread', { label: item.displayLabel, count: unreadCount }) : item.displayLabel}
                  aria-current={isActive(location, item.path, item.exact) ? 'page' : undefined}
                  onClick={closeMobileMenu}
                >
                  <SidebarIcon name={item.icon} />
                  <span className="app-sidebar__label">{item.displayLabel}</span>
                  {item.path === '/notifications' && unreadCount > 0 ? <span className="notification-badge" aria-hidden="true">{unreadCount > 99 ? '99+' : unreadCount}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="app-sidebar__footer">
          <button
            className="app-sidebar__logout"
            type="button"
            onClick={() => void handleLogout()}
            disabled={isLoggingOut}
            aria-busy={isLoggingOut}
            title={tr('log_out')}
            onClickCapture={closeMobileMenu}
          >
            <SidebarIcon name="logout" />
            <span className="app-sidebar__label">{isLoggingOut ? tr('logging_out') : tr('log_out')}</span>
          </button>
        </div>
      </aside>

      <nav className="mobile-bottom-nav" aria-label={tr('mobile_navigation')}>
        <button
          className="mobile-bottom-nav__item"
          type="button"
          aria-label={isMobileMenuOpen ? tr('close_menu') : tr('open_menu')}
          aria-expanded={isMobileMenuOpen}
          onClick={() => setIsMobileMenuOpen((isOpen) => !isOpen)}
        >
          <SidebarIcon name='menu' />
          <span>{tr('menu')}</span>
        </button>
        {MOBILE_NAV_ITEMS.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className={`mobile-bottom-nav__item${isActive(location, item.path, item.exact) ? ' mobile-bottom-nav__item--active' : ''}`}
            aria-label={item.path === '/notifications' && unreadCount > 0 ? tr('nav_unread', { label: item.displayLabel, count: unreadCount }) : item.displayLabel}
            aria-current={isActive(location, item.path, item.exact) ? 'page' : undefined}
            onClick={closeMobileMenu}
          >
            <SidebarIcon name={item.icon} />
            <span>{item.displayLabel}</span>
            {item.path === '/notifications' && unreadCount > 0 ? <span className="notification-badge notification-badge--dot" aria-hidden="true" /> : null}
          </Link>
        ))}
      </nav>

      <main className="app-content">
        <header className="app-header">
          <Link to="/feed" className="app-header__brand" aria-label="Matchmaker" onClick={closeMobileMenu}>
            <img src="/assets/matchmaker-logo.png" alt="" />
            <span>Matchmaker</span>
          </Link>
          <nav className="app-header__nav" aria-label={tr('section_navigation')}>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`app-header__link${isActive(location, item.path, item.exact) ? ' app-header__link--active' : ''}`}
                aria-label={item.path === '/notifications' && unreadCount > 0 ? tr('nav_unread', { label: item.displayLabel, count: unreadCount }) : item.displayLabel}
                aria-current={isActive(location, item.path, item.exact) ? 'page' : undefined}
              >
                {item.displayLabel}
                {item.path === '/notifications' && unreadCount > 0 ? <span className="notification-badge" aria-hidden="true">{unreadCount > 99 ? '99+' : unreadCount}</span> : null}
              </Link>
            ))}
          </nav>
          <LanguageSelector />
        </header>
        {logoutError || authError ? (
          <p className="auth-form__form-error app-content__error" role="alert">
            {logoutError ?? authError}
          </p>
        ) : null}
        <div className="app-page">
          <Outlet />
        </div>
      </main>
    </div>
    </OnlineBroadcastProvider>
  );
}
