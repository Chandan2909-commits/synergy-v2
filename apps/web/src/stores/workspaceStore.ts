import { create } from 'zustand';
import { Business, UserRole } from '@synergy/types';
import {
  readStoredSession,
  writeStoredSession,
  clearStoredSession,
  migrateLocalStorageToSupabase,
} from '@/lib/workspaceSync';

interface WorkspaceState {
  isAuthenticated: boolean;
  isHydrated: boolean;
  currentOrganization: {
    id: string;
    name: string;
    slug: string;
  };
  currentUser: {
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
  };
  businesses: Business[];
  currentBusinessId: string;
  isSidebarCollapsed: boolean;
  isCommandPaletteOpen: boolean;
  isTopbarLoading: boolean;
  isCreateBusinessModalOpen: boolean;

  // Actions
  hydrateWorkspace: () => Promise<void>;
  login: (emailOrUser?: string) => void;
  loginWithCredentials: (
    emailOrUser: string,
    password: string
  ) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  createOrgAndUser: (
    userName: string,
    username: string,
    email: string,
    orgName: string,
    businessName: string,
    industry: string,
    password: string
  ) => Promise<{ success: boolean; error?: string }>;
  updateOrganizationName: (name: string) => Promise<boolean>;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setTopbarLoading: (loading: boolean) => void;
  switchBusiness: (businessId: string) => void;
  addBusiness: (business: Business) => Promise<void>;
  setCreateBusinessModalOpen: (open: boolean) => void;
  getCurrentBusiness: () => Business | undefined;
}

const DEFAULT_ORGANIZATION = {
  id: 'org-crosstech',
  name: 'CrossTech',
  slug: 'crosstech',
};

const DEFAULT_USER = {
  id: 'user-crosstech',
  fullName: 'CrossTech Admin',
  email: 'crosstech@synergy.internal',
  role: 'super_admin' as UserRole,
};

const DEFAULT_BUSINESSES: Business[] = [
  {
    id: 'biz-crosstech',
    organizationId: 'org-crosstech',
    name: 'CrossTech',
    slug: 'crosstech',
    description: 'Primary CrossTech AI marketing operations workspace.',
    industry: 'Technology & AI',
    timezone: 'UTC',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  isAuthenticated: typeof window !== 'undefined' ? localStorage.getItem('synergy_auth') === 'true' : false,
  isHydrated: false,
  currentOrganization: DEFAULT_ORGANIZATION,
  currentUser: DEFAULT_USER,
  businesses: DEFAULT_BUSINESSES,
  currentBusinessId:
    typeof window !== 'undefined'
      ? readStoredSession().currentBusinessId || 'biz-crosstech'
      : 'biz-crosstech',
  isSidebarCollapsed: false,
  isCommandPaletteOpen: false,
  isTopbarLoading: false,
  isCreateBusinessModalOpen: false,

  hydrateWorkspace: async () => {
    try {
      const stored = readStoredSession();
      const params = new URLSearchParams();
      if (stored.organizationId) params.set('orgId', stored.organizationId);
      if (stored.userId) params.set('userId', stored.userId);

      const res = await fetch(`/api/workspace?${params.toString()}`, {
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) {
        clearStoredSession();
        set({
          isAuthenticated: false,
          isHydrated: true,
        });
        return;
      }
      if (!res.ok) {
        set({ isHydrated: true });
        return;
      }
      const data = await res.json();
      if (!data?.success) {
        set({ isHydrated: true });
        return;
      }

      const dbBusinesses: Business[] = Array.isArray(data.businesses) ? data.businesses : [];
      if (dbBusinesses.length === 0) {
        set({ isHydrated: true });
        return;
      }

      const resolvedBizId =
        dbBusinesses.find((b) => b.id === (stored.currentBusinessId || get().currentBusinessId))?.id ||
        dbBusinesses[0].id;

      writeStoredSession({
        userId: data.user?.id,
        organizationId: data.organization?.id,
        currentBusinessId: resolvedBizId,
      });

      set({
        isHydrated: true,
        currentOrganization: data.organization || DEFAULT_ORGANIZATION,
        currentUser: data.user || DEFAULT_USER,
        businesses: dbBusinesses,
        currentBusinessId: resolvedBizId,
      });

      if (data.organization?.id) {
        for (const biz of dbBusinesses) {
          await migrateLocalStorageToSupabase(biz.id, data.organization.id);
        }
      }
    } catch {
      set({ isHydrated: true });
    }
  },

  login: (emailOrUser?: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('synergy_auth', 'true');
      writeStoredSession({
        userId: 'user-crosstech',
        organizationId: 'org-crosstech',
        currentBusinessId: 'biz-crosstech',
      });
    }
    set({
      isAuthenticated: true,
      currentOrganization: DEFAULT_ORGANIZATION,
      currentUser: {
        id: 'user-crosstech',
        fullName: 'CrossTech Admin',
        email: emailOrUser?.includes('@') ? emailOrUser : 'crosstech@crosstech.io',
        role: 'super_admin',
      },
      businesses: DEFAULT_BUSINESSES,
      currentBusinessId: 'biz-crosstech',
    });
  },

  loginWithCredentials: async (emailOrUser: string, password: string) => {
    try {
      const res = await fetch('/api/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          emailOrUser,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        return { success: false, error: data?.error || 'Invalid credentials.' };
      }

      const businesses: Business[] = Array.isArray(data.businesses) ? data.businesses : [];
      const firstBizId = businesses[0]?.id || '';

      if (typeof window !== 'undefined') {
        localStorage.setItem('synergy_auth', 'true');
        writeStoredSession({
          userId: data.user?.id,
          organizationId: data.organization?.id,
          currentBusinessId: firstBizId,
        });
      }

      set({
        isAuthenticated: true,
        isHydrated: true,
        currentOrganization: data.organization,
        currentUser: data.user,
        businesses,
        currentBusinessId: firstBizId,
      });

      if (data.organization?.id) {
        await migrateLocalStorageToSupabase(firstBizId, data.organization.id);
      }

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Unable to connect to workspace database.' };
    }
  },

  logout: () => {
    clearStoredSession();
    if (typeof window !== 'undefined') {
      fetch('/api/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      }).catch(() => {});
    }
    set({
      isAuthenticated: false,
      isHydrated: false,
      currentOrganization: DEFAULT_ORGANIZATION,
      currentUser: DEFAULT_USER,
      businesses: DEFAULT_BUSINESSES,
      currentBusinessId: 'biz-crosstech',
    });
  },

  createOrgAndUser: async (
    userName: string,
    username: string,
    email: string,
    orgName: string,
    businessName: string,
    industry: string,
    password: string
  ) => {
    try {
      const res = await fetch('/api/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'signup',
          fullName: userName,
          username,
          email,
          password,
          organizationName: orgName,
          businessName,
          industry,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        return { success: false, error: data?.error || 'Failed to create organization in Supabase.' };
      }

      const businesses: Business[] = data.businesses || [];
      const firstBizId = businesses[0]?.id || '';

      if (typeof window !== 'undefined') {
        localStorage.setItem('synergy_auth', 'true');
        writeStoredSession({
          userId: data.user?.id,
          organizationId: data.organization?.id,
          currentBusinessId: firstBizId,
        });
      }

      set({
        isAuthenticated: true,
        isHydrated: true,
        currentOrganization: data.organization,
        currentUser: data.user,
        businesses,
        currentBusinessId: firstBizId,
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Signup failed.' };
    }
  },

  updateOrganizationName: async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return false;
    const { currentOrganization } = get();
    try {
      const res = await fetch('/api/workspace', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organizationId: currentOrganization.id,
          organizationName: trimmed,
        }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      set((state) => ({
        currentOrganization: data.organization || {
          ...state.currentOrganization,
          name: trimmed,
        },
      }));
      return true;
    } catch {
      return false;
    }
  },

  toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ isSidebarCollapsed: collapsed }),
  setCommandPaletteOpen: (open) => set({ isCommandPaletteOpen: open }),
  setTopbarLoading: (loading) => set({ isTopbarLoading: loading }),
  switchBusiness: (businessId) => {
    const { currentUser, currentOrganization } = get();
    writeStoredSession({
      userId: currentUser.id,
      organizationId: currentOrganization.id,
      currentBusinessId: businessId,
    });
    set({ currentBusinessId: businessId });
  },
  addBusiness: async (business) => {
    const { currentOrganization, currentUser } = get();
    let savedBusiness = business;

    try {
      const res = await fetch('/api/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_business',
          organizationId: currentOrganization.id,
          userId: currentUser.id,
          name: business.name,
          industry: business.industry,
          description: business.description,
          timezone: business.timezone,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && data.business) {
          savedBusiness = data.business;
        }
      }
    } catch {}

    writeStoredSession({
      userId: currentUser.id,
      organizationId: currentOrganization.id,
      currentBusinessId: savedBusiness.id,
    });

    set((state) => ({
      businesses: [...state.businesses, savedBusiness],
      currentBusinessId: savedBusiness.id,
      isCreateBusinessModalOpen: false,
    }));
  },
  setCreateBusinessModalOpen: (open) => set({ isCreateBusinessModalOpen: open }),
  getCurrentBusiness: () => {
    const { businesses, currentBusinessId } = get();
    return businesses.find((b) => b.id === currentBusinessId) || businesses[0];
  },
}));
