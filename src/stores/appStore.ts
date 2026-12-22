import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PermissionKey, RoleId } from '@/types';
import { ROLES } from '@/config/constants';

export type ThemeMode = 'light' | 'dark' | 'system';

interface AppState {
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  selectedBranchId: string; // 'all' or branch UUID
  activeRole: RoleId;
  activeStaffName: string;
  theme: ThemeMode;
  tableDensity: 'compact' | 'comfortable';
  commandPaletteOpen: boolean;
  assistantOpen: boolean;
  compareProductIds: string[];
  recentSearches: string[];
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setSelectedBranchId: (id: string) => void;
  setActiveRole: (role: RoleId, staffName?: string) => void;
  setTheme: (theme: ThemeMode) => void;
  setTableDensity: (density: 'compact' | 'comfortable') => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setAssistantOpen: (open: boolean) => void;
  toggleCompareProduct: (productId: string) => void;
  clearCompareProducts: () => void;
  addRecentSearch: (q: string) => void;
  hasPermission: (permission: PermissionKey) => boolean;
}

const ROLE_DEFAULT_STAFF: Record<RoleId, string> = {
  owner: 'Arjun Sundaram',
  manager: 'Kavitha Rajan',
  sales: 'Prakash Narayanan',
  billing: 'Divya Bharathi',
  inventory: 'Senthil Kumar',
  purchase: 'Mohan Dass',
  technician: 'Vigneshwaran T',
  accountant: 'Lakshmi Priya',
  admin: 'Karthik Vel',
};

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      sidebarCollapsed: false,
      mobileMenuOpen: false,
      selectedBranchId: 'all',
      activeRole: 'admin',
      activeStaffName: 'Karthik Vel',
      theme: 'light',
      tableDensity: 'compact',
      commandPaletteOpen: false,
      assistantOpen: false,
      compareProductIds: [],
      recentSearches: [],
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
      setSelectedBranchId: (id) => set({ selectedBranchId: id }),
      setActiveRole: (role, staffName) =>
        set({
          activeRole: role,
          activeStaffName: staffName || ROLE_DEFAULT_STAFF[role],
        }),
      setTheme: (theme) => set({ theme }),
      setTableDensity: (tableDensity) => set({ tableDensity }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setAssistantOpen: (open) => set({ assistantOpen: open }),
      toggleCompareProduct: (productId) =>
        set((s) => {
          if (s.compareProductIds.includes(productId)) {
            return { compareProductIds: s.compareProductIds.filter((id) => id !== productId) };
          }
          if (s.compareProductIds.length >= 4) {
            return s;
          }
          return { compareProductIds: [...s.compareProductIds, productId] };
        }),
      clearCompareProducts: () => set({ compareProductIds: [] }),
      addRecentSearch: (q) =>
        set((s) => {
          const clean = q.trim();
          if (!clean) return s;
          return {
            recentSearches: [clean, ...s.recentSearches.filter((x) => x !== clean)].slice(0, 6),
          };
        }),
      hasPermission: (permission) => {
        const role = ROLES[get().activeRole];
        return role ? role.permissions.includes(permission) : false;
      },
    }),
    {
      name: 'leo-smart-retail-prefs',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        selectedBranchId: state.selectedBranchId,
        activeRole: state.activeRole,
        activeStaffName: state.activeStaffName,
        theme: state.theme,
        tableDensity: state.tableDensity,
        compareProductIds: state.compareProductIds,
        recentSearches: state.recentSearches,
      }),
    },
  ),
);
