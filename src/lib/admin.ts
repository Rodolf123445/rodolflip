const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:1337').replace(/\/$/, '');

export type AdminUser = {
  id: string | number;
  steamId: string;
  username: string;
  avatar: string;
  balance: number;
  role: 'user' | 'moderator' | 'admin' | 'super_admin';
  isBanned: boolean;
  isPageUser?: boolean;
  createdAt?: string;
  lastLogin?: string;
};

export type AdminInventoryItem = {
  id: number;
  userId: number;
  skinId: string;
  skinName: string;
  skinWeapon: string;
  skinImageUrl: string;
  skinPriceUsd: number;
  skinRarity: string;
  skinMarketHashName: string;
  acquiredAt: string;
};

export type AdminSiteStats = {
  totalUpgrades: number;
  manualOnlineUsers: number;
  manualTotalUpgrades: number;
  useRealOnline: boolean;
  useManualOnline: boolean;
  useRealUpgrades: boolean;
  useManualUpgrades: boolean;
  upgradeMarginPercent: number;
  displayedOnlineUsers: number;
  displayedTotalUpgrades: number;
  realOnlineUsers: number;
};

export type AdminLiveDrop = {
  id: number;
  username: string;
  avatar: string;
  skinId: string;
  skinName: string;
  skinWeapon: string;
  skinImageUrl: string;
  skinPriceUsd: number;
  skinRarity: string;
  skinMarketHashName: string;
  multiplier: number;
  isFeatured: boolean;
  createdAt: string;
};

export type AdminSiteConfig = {
  siteName: string;
  logoUrl: string;
  steamLoginEnabled: boolean;
  paymentMethods: Array<Record<string, unknown>>;
  generalSettings: Record<string, unknown>;
};

export type PaymentMethod = {
  id: string;
  name: string;
  enabled: boolean;
  description?: string;
};

async function adminFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(String((body as { error?: string })?.error || 'Error administrativo'));
  }
  if (response.status === 204 || response.headers.get('content-length') === '0') {
    return undefined as T;
  }
  const text = await response.text();
  if (!text) return undefined as T;
  const payload = JSON.parse(text) as { data?: T };
  return (payload?.data ?? payload) as T;
}

export function fetchAdminUsers() {
  return adminFetch<AdminUser[]>('/api/admin/users');
}

export function adminSetBalance(userId: string | number, balance: number) {
  return adminFetch<AdminUser>('/api/admin/users/set-balance', {
    method: 'POST',
    body: JSON.stringify({ userId: Number(userId), balance }),
  });
}

export function adminAddBalance(userId: string | number, amount: number) {
  return adminFetch<AdminUser>('/api/admin/users/add-balance', {
    method: 'POST',
    body: JSON.stringify({ userId: Number(userId), amount }),
  });
}

export function adminRemoveBalance(userId: string | number, amount: number) {
  return adminFetch<AdminUser>('/api/admin/users/remove-balance', {
    method: 'POST',
    body: JSON.stringify({ userId: Number(userId), amount }),
  });
}

export function adminChangeRole(
  userId: string | number,
  role: AdminUser['role'],
) {
  return adminFetch<AdminUser>('/api/admin/users/change-role', {
    method: 'POST',
    body: JSON.stringify({ userId: Number(userId), role }),
  });
}

export function adminBanUser(userId: string | number) {
  return adminFetch<AdminUser>('/api/admin/users/ban', {
    method: 'POST',
    body: JSON.stringify({ userId: Number(userId) }),
  });
}

export function adminUnbanUser(userId: string | number) {
  return adminFetch<AdminUser>('/api/admin/users/unban', {
    method: 'POST',
    body: JSON.stringify({ userId: Number(userId) }),
  });
}

export function adminSetPageUser(userId: string | number, isPageUser: boolean) {
  return adminFetch<AdminUser>('/api/admin/users/set-page-user', {
    method: 'POST',
    body: JSON.stringify({ userId: Number(userId), isPageUser }),
  });
}

export function fetchUserInventory(userId: string | number) {
  return adminFetch<AdminInventoryItem[]>(`/api/admin/users/${Number(userId)}/inventory`);
}

export function adminGiveSkin(userId: string | number, skin: Omit<AdminInventoryItem, 'id' | 'userId' | 'acquiredAt'>) {
  return adminFetch<AdminInventoryItem>(`/api/admin/users/${Number(userId)}/inventory`, {
    method: 'POST',
    body: JSON.stringify(skin),
  });
}

export function adminRemoveSkin(userId: string | number, inventoryId: number) {
  return adminFetch<void>(`/api/admin/users/${Number(userId)}/inventory/${inventoryId}`, {
    method: 'DELETE',
  });
}

export function fetchAdminSiteStats() {
  return adminFetch<AdminSiteStats>('/api/admin/site-stats');
}

export function updateAdminSiteStats(patch: Partial<AdminSiteStats>) {
  return adminFetch<AdminSiteStats>('/api/admin/site-stats', {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export function fetchAdminLiveDrops(limit = 100) {
  return adminFetch<AdminLiveDrop[]>(`/api/admin/live-drops?limit=${limit}`);
}

export function createAdminLiveDrop(data: Partial<AdminLiveDrop>) {
  return adminFetch<AdminLiveDrop>('/api/admin/live-drops', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateAdminLiveDrop(id: number, data: Partial<AdminLiveDrop>) {
  return adminFetch<AdminLiveDrop>(`/api/admin/live-drops/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteAdminLiveDrop(id: number) {
  return adminFetch<void>(`/api/admin/live-drops/${id}`, { method: 'DELETE' });
}

export function featureAdminLiveDrop(id: number, isFeatured: boolean) {
  return adminFetch<AdminLiveDrop>(`/api/admin/live-drops/${id}/feature`, {
    method: 'POST',
    body: JSON.stringify({ isFeatured }),
  });
}

export function fetchAdminSiteConfig() {
  return adminFetch<AdminSiteConfig>('/api/admin/site-config');
}

export function updateAdminSiteConfig(data: Partial<AdminSiteConfig>) {
  return adminFetch<AdminSiteConfig>('/api/admin/site-config', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function fetchPublicSiteConfig() {
  const response = await fetch(`${API_BASE}/api/site-config`);
  if (!response.ok) throw new Error('No se pudo cargar la configuración');
  return response.json() as Promise<{ siteName: string; logoUrl: string; steamLoginEnabled: boolean }>;
}
