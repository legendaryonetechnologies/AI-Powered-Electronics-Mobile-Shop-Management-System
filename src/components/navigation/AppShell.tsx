import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import * as Icons from 'lucide-react';
import { db } from '@/database/db';
import { BRANDING, NAV_GROUPS, ROLES } from '@/config/constants';
import { useAppStore } from '@/stores/appStore';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { DeveloperCredit } from '@/components/branding/DeveloperCredit';
import { CommandPalette } from '@/components/navigation/CommandPalette';
import { AssistantDrawer } from '@/components/intelligence/AssistantDrawer';
import type { RoleId } from '@/types';
import { cn } from '@/utils/format';

function DynamicIcon({ name, className }: { name: string; className?: string }) {
  const IconComp = (Icons as any)[name] || Icons.Circle;
  return <IconComp className={className} />;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    sidebarCollapsed,
    toggleSidebar,
    mobileMenuOpen,
    setMobileMenuOpen,
    selectedBranchId,
    setSelectedBranchId,
    activeRole,
    activeStaffName,
    setActiveRole,
    theme,
    setTheme,
    setCommandPaletteOpen,
    setAssistantOpen,
    hasPermission,
  } = useAppStore();

  const branches = useLiveQuery(() => db.branches.toArray(), []) || [];
  const unreadCount = useLiveQuery(
    () => db.notifications.filter((n) => !n.isRead && !n.isDismissed).count(),
    [],
  ) || 0;

  // Apply theme class to document element
  useEffect(() => {
    const root = document.documentElement;
    const apply = (dark: boolean) => root.classList.toggle('dark', dark);
    if (theme === 'dark') apply(true);
    else if (theme === 'light') apply(false);
    else {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      apply(mq.matches);
      const listener = (e: MediaQueryListEvent) => apply(e.matches);
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, [theme]);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, setMobileMenuOpen]);

  const currentNavLabel = (() => {
    for (const g of NAV_GROUPS) {
      for (const item of g.items) {
        if (item.path === location.pathname) return { group: g.title, label: item.label };
      }
    }
    return { group: 'WORKSPACE', label: 'Details' };
  })();

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground select-none">
      <div className={cn('h-16 flex items-center border-b border-sidebar-border shrink-0', collapsed ? 'justify-center px-2' : 'justify-between px-4')}>
        <Link to="/" className="min-w-0">
          <BrandLogo size="md" showText={!collapsed} darkSurface />
        </Link>
        {!collapsed && (
          <button
            onClick={toggleSidebar}
            className="hidden lg:flex p-1.5 rounded-lg text-sidebar-muted hover:text-white hover:bg-sidebar-active/70 transition-colors"
            title="Collapse sidebar"
          >
            <Icons.PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((i) => !i.permission || hasPermission(i.permission));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title}>
              {!collapsed && (
                <div className="px-2.5 mb-1.5 text-[10px] font-semibold tracking-wider uppercase text-sidebar-muted/75">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const active = location.pathname === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg text-[13px] font-medium transition-colors',
                        collapsed ? 'justify-center p-2.5' : 'px-2.5 py-2',
                        active
                          ? 'bg-sidebar-active text-white shadow-sm'
                          : 'text-sidebar-foreground/85 hover:bg-sidebar-active/50 hover:text-white',
                      )}
                    >
                      <DynamicIcon
                        name={item.icon}
                        className={cn('w-4 h-4 shrink-0', active ? 'text-cyan-300' : 'text-sidebar-muted')}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3 shrink-0">
        {collapsed ? (
          <button
            onClick={toggleSidebar}
            className="w-full flex justify-center p-1.5 rounded-lg text-sidebar-muted hover:text-white hover:bg-sidebar-active/70"
            title="Expand sidebar"
          >
            <Icons.PanelLeftOpen className="w-4 h-4" />
          </button>
        ) : (
          <div className="space-y-1.5">
            <div className="text-[10px] px-2 py-1 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-medium text-center">
              DEMONSTRATION ENVIRONMENT
            </div>
            <DeveloperCredit darkSurface className="text-center pt-0.5" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:block fixed inset-y-0 left-0 z-30 transition-all duration-200 border-r border-sidebar-border',
          sidebarCollapsed ? 'w-[72px]' : 'w-[264px]',
        )}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[272px] h-full shadow-2xl animate-slide-in-left">
            {renderSidebarContent(false)}
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className={cn('flex-1 flex flex-col min-w-0 transition-all duration-200', sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[264px]')}>
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-card/95 backdrop-blur border-b border-border px-3 sm:px-5 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-secondary text-foreground"
              aria-label="Open menu"
            >
              <Icons.Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground min-w-0">
              <span className="uppercase tracking-wider font-semibold text-[10.5px]">{currentNavLabel.group}</span>
              <Icons.ChevronRight className="w-3.5 h-3.5 shrink-0" />
              <span className="font-semibold text-foreground truncate">{currentNavLabel.label}</span>
            </div>
            <div className="sm:hidden flex items-center gap-2">
              <BrandLogo size="sm" showText={false} />
              <span className="font-heading font-semibold text-sm truncate">{currentNavLabel.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Branch Selector */}
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              aria-label="Select branch"
              className="hidden md:block h-9 px-2.5 rounded-lg border border-input bg-background text-xs font-medium focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">All Branches (Consolidated)</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.shortName}
                </option>
              ))}
            </select>

            {/* Global Search */}
            <button
              onClick={() => setCommandPaletteOpen(true)}
              className="h-9 px-2.5 rounded-lg border border-border bg-surface-secondary/70 hover:bg-secondary text-xs text-muted-foreground flex items-center gap-2 transition-colors"
              title="Global Search (Ctrl+K)"
            >
              <Icons.Search className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Search...</span>
              <kbd className="hidden xl:inline text-[10px] font-mono px-1 rounded bg-card border border-border">Ctrl+K</kbd>
            </button>

            {/* AI Assistant Trigger */}
            <button
              onClick={() => setAssistantOpen(true)}
              className="h-9 px-2.5 sm:px-3 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-sm"
              title="Open Local AI Business Assistant"
            >
              <Icons.Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">LEO AI</span>
            </button>

            {/* Quick POS */}
            {hasPermission('create_sale') && (
              <button
                onClick={() => navigate('/pos')}
                className="hidden sm:flex h-9 px-3 rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-medium items-center gap-1.5 transition-colors"
              >
                <Icons.Plus className="w-3.5 h-3.5" />
                <span>Sale</span>
              </button>
            )}

            {/* Notifications */}
            <Link
              to="/notifications"
              className="relative p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              title="Notifications"
            >
              <Icons.Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>

            {/* Theme Toggle */}
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              title="Toggle theme"
            >
              {theme === 'dark' ? <Icons.Sun className="w-4 h-4" /> : <Icons.Moon className="w-4 h-4" />}
            </button>

            {/* Role Switcher */}
            <select
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as RoleId)}
              aria-label="Simulated role switcher"
              title={`Active demo user: ${activeStaffName}`}
              className="h-9 px-2 rounded-lg border border-input bg-background text-xs font-medium focus:outline-none focus:ring-2 focus:ring-ring max-w-[130px]"
            >
              {Object.values(ROLES).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-3.5 sm:p-5 lg:p-6 max-w-[1600px] w-full mx-auto animate-fade-in">
          {children}
        </main>

        {/* Compact Footer */}
        <footer className="border-t border-border px-5 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-muted-foreground no-print">
          <span>
            {BRANDING.shortName} • {BRANDING.intelligenceLabel} • Local IndexedDB Demo (No external backend or AI API)
          </span>
          <DeveloperCredit />
        </footer>
      </div>

      <CommandPalette />
      <AssistantDrawer />
    </div>
  );
}
