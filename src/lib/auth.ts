import type { UserProfile } from './types';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:1337').replace(/\/$/, '');

type AuthUser = {
  id: string | number;
  steamId: string;
  username: string;
  avatar: string;
  profileUrl: string;
  balance: number;
  role: 'user' | 'moderator' | 'admin' | 'super_admin';
  isBanned: boolean;
  isPageUser?: boolean;
  createdAt?: string;
  lastLogin?: string;
};

function mapAuthUser(user: AuthUser): UserProfile {
  return {
    id: String(user.id),
    steamId: user.steamId,
    name: user.username,
    avatar: user.avatar,
    profileUrl: user.profileUrl,
    balance: Number(user.balance || 0),
    role: user.role || 'user',
    isBanned: Boolean(user.isBanned),
    isPageUser: Boolean(user.isPageUser),
    withdrawn: 0,
    upgradesCount: 0,
    bestDrop: 0,
    promoCode: 'RODOLFLIP-BONUS',
  };
}

export function steamLoginUrl() {
  return `${API_BASE}/api/auth/steam`;
}

export async function fetchMe() {
  const response = await fetch(`${API_BASE}/api/auth/me`, {
    credentials: 'include',
  });

  if (response.status === 401) {
    return { authenticated: false as const, user: null };
  }

  if (!response.ok) {
    throw new Error('No se pudo cargar la sesión');
  }

  const payload = await response.json();
  if (!payload?.authenticated || !payload?.user) {
    return { authenticated: false as const, user: null };
  }

  return { authenticated: true as const, user: mapAuthUser(payload.user) };
}

export async function logoutRequest() {
  const response = await fetch(`${API_BASE}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error('No se pudo cerrar sesión');
  }
}

/** @deprecated Use `@/lib/admin` — re-exported for compatibility */
export {
  fetchAdminUsers,
  adminAddBalance,
  adminRemoveBalance,
  adminChangeRole,
  adminBanUser,
  adminUnbanUser,
  adminSetPageUser,
} from './admin';
