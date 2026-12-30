import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  Home,
  Info,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../app/config';
import { BrandMark } from '../components/BrandMark';
import type { NavPageId, ThemeMode } from '../types/api';

interface NavItem {
  id: NavPageId;
  label: string;
  icon: typeof Home;
  group: 'main' | 'app';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Home', icon: Home, group: 'main' },
  { id: 'history', label: 'History', icon: Clock, group: 'main' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'app' },
  { id: 'about', label: 'About', icon: Info, group: 'app' },
];

interface AppLayoutProps {
  activePage: NavPageId;
  onSelectPage: (page: NavPageId) => void;
  onPrefetchPage?: (page: NavPageId) => void;
  backendConnected: boolean;
  privacyMode: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  children: ReactNode;
}

export function AppLayout({
  activePage,
  onSelectPage,
  onPrefetchPage,
  backendConnected,
  privacyMode,
  theme,
  onToggleTheme,
  children,
}: AppLayoutProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const mainItems = NAV_ITEMS.filter((item) => item.group === 'main');
  const appItems = NAV_ITEMS.filter((item) => item.group === 'app');

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const handleSelect = (id: NavPageId) => {
    onSelectPage(id);
    setMobileMenuOpen(false);
  };

  const renderNavItems = (items: NavItem[], groupLabel: string, compact: boolean) => (
    <div className="space-y-0.5">
      {!compact && (
        <div className="px-2.5 pb-1 pt-2 text-[10.5px] font-medium uppercase tracking-[0.08em] text-vf-text-muted">
          {groupLabel}
        </div>
      )}
      {items.map(({ id, label, icon: Icon }) => {
        const active = activePage === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSelect(id)}
            onMouseEnter={() => onPrefetchPage?.(id)}
            onFocus={() => onPrefetchPage?.(id)}
            aria-current={active ? 'page' : undefined}
            aria-label={compact ? label : undefined}
            title={compact ? label : undefined}
            className={`group relative flex w-full items-center rounded-[6px] text-left text-[13px] font-medium transition-colors duration-150 ${
              compact ? 'h-9 justify-center px-0' : 'h-8.5 gap-2.5 px-2.5'
            } ${
              active
                ? 'text-vf-text-primary'
                : 'text-vf-text-secondary hover:bg-vf-surface-hover hover:text-vf-text-primary'
            }`}
          >
            {active && !mobileMenuOpen && (
              <motion.span
                layoutId="vf-active-nav-pill"
                transition={{ type: 'spring', stiffness: 480, damping: 38 }}
                className="absolute inset-0 rounded-[6px] border border-vf-border bg-vf-surface-elevated"
                aria-hidden="true"
              />
            )}
            {active && mobileMenuOpen && (
              <span
                className="absolute inset-0 rounded-[6px] border border-vf-border bg-vf-surface-elevated"
                aria-hidden="true"
              />
            )}
            {active && (
              <span
                className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-vf-accent"
                aria-hidden="true"
              />
            )}
            <Icon
              className={`relative z-10 h-[15px] w-[15px] shrink-0 ${
                active
                  ? 'text-vf-accent-text'
                  : 'text-vf-text-muted group-hover:text-vf-text-secondary'
              }`}
              aria-hidden="true"
            />
            {!compact && <span className="relative z-10 truncate">{label}</span>}
          </button>
        );
      })}
    </div>
  );

  const renderStatusFooter = (compact: boolean) => (
    <div className="shrink-0 space-y-1.5 border-t border-vf-border p-2.5">
      <div
        className={`flex items-center rounded-[6px] text-[11.5px] ${
          compact ? 'h-8 justify-center px-0' : 'gap-2 px-2 py-1.5'
        }`}
        data-testid="backend-status-indicator"
        title={backendConnected ? 'Backend Connected' : 'Backend Disconnected'}
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            backendConnected ? 'bg-vf-success' : 'bg-vf-error'
          }`}
          aria-hidden="true"
        />
        {!compact && (
          <span className="truncate font-medium text-vf-text-secondary">
            {backendConnected ? 'Ready' : 'Offline service unavailable'}
          </span>
        )}
      </div>

      {!compact && privacyMode && (
        <div className="flex items-center gap-2 rounded-[6px] px-2 py-1 text-[11.5px] text-vf-text-muted">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-vf-success" aria-hidden="true" />
          <span className="truncate">Private · On-device</span>
        </div>
      )}

      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={`Switch theme (current: ${theme})`}
        title={`Theme: ${theme}`}
        className={`flex h-8 w-full items-center rounded-[6px] border border-vf-border bg-vf-surface-elevated text-[12px] font-medium text-vf-text-secondary transition-colors duration-150 hover:bg-vf-surface-hover hover:text-vf-text-primary ${
          compact ? 'justify-center px-0' : 'justify-between px-2.5'
        }`}
      >
        {!compact && <span className="capitalize">{theme} theme</span>}
        {theme === 'light' ? (
          <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
      </button>

      {!compact && (
        <p className="px-2 pt-1 text-[10.5px] text-vf-text-muted">
          Made by Raunak Sharma
        </p>
      )}
    </div>
  );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-vf-bg text-vf-text-primary md:flex-row">
      {/* Mobile Compact Header (< md) */}
      <header className="vf-safe-top flex h-12 shrink-0 items-center justify-between border-b border-vf-border bg-vf-sidebar px-3.5 md:hidden">
        <div className="flex items-center gap-2">
          <BrandMark size={22} />
          <span className="font-display text-[13.5px] font-semibold tracking-[-0.015em]">
            {APP_CONFIG.appName}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              backendConnected ? 'bg-vf-success' : 'bg-vf-error'
            }`}
            aria-label={backendConnected ? 'Backend Connected' : 'Backend Disconnected'}
          />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-[6px] text-vf-text-secondary hover:bg-vf-surface-hover hover:text-vf-text-primary"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="fixed inset-0 bg-black/50"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex h-full w-[250px] flex-col border-r border-vf-border bg-vf-sidebar"
            >
              <div className="flex h-12 shrink-0 items-center justify-between border-b border-vf-border px-3.5">
                <div className="flex items-center gap-2">
                  <BrandMark size={22} />
                  <span className="font-display text-[13.5px] font-semibold">
                    {APP_CONFIG.appName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="flex h-8 w-8 items-center justify-center rounded-[6px] text-vf-text-muted hover:bg-vf-surface-hover hover:text-vf-text-primary"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <nav className="flex-1 space-y-3 overflow-y-auto px-2.5 py-2.5" aria-label="Mobile navigation">
                {renderNavItems(mainItems, 'Voice', false)}
                <div className="mx-1 border-t border-vf-border" aria-hidden="true" />
                {renderNavItems(appItems, 'App', false)}
              </nav>
              {renderStatusFooter(false)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop Collapsible Sidebar (md+) */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-vf-border bg-vf-sidebar transition-[width] duration-200 ease-out md:flex ${
          collapsed ? 'w-[58px]' : 'w-[216px]'
        }`}
      >
        <div
          className={`flex h-13 shrink-0 items-center border-b border-vf-border ${
            collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size={24} />
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-display truncate text-[13.5px] font-semibold leading-none tracking-[-0.02em] text-vf-text-primary">
                  {APP_CONFIG.appName}
                </div>
                <div className="mt-0.5 font-mono text-[10px] leading-none text-vf-text-muted tabular-nums">
                  {APP_CONFIG.appVersion}
                </div>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              aria-expanded={true}
              title="Collapse sidebar"
              className="flex h-7 w-7 items-center justify-center rounded-[6px] text-vf-text-muted transition-colors duration-150 hover:bg-vf-surface-hover hover:text-vf-text-primary"
            >
              <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav
          className="flex-1 space-y-3 overflow-y-auto px-2.5 py-2.5"
          aria-label="Primary navigation"
        >
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              aria-expanded={false}
              title="Expand sidebar"
              className="mb-1 flex h-8 w-full items-center justify-center rounded-[6px] text-vf-text-muted transition-colors duration-150 hover:bg-vf-surface-hover hover:text-vf-text-primary"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {renderNavItems(mainItems, 'Voice', collapsed)}
          <div className="mx-1 border-t border-vf-border" aria-hidden="true" />
          {renderNavItems(appItems, 'App', collapsed)}
        </nav>

        {renderStatusFooter(collapsed)}
      </aside>

      {/* Main Content Stage */}
      <main className="min-w-0 flex-1 overflow-y-auto bg-vf-bg">
        <div className="mx-auto w-full max-w-[1040px] px-4 py-5 sm:px-6 sm:py-6 lg:px-9 lg:py-7">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
