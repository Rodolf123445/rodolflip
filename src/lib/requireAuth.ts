import { toast } from 'sonner';

export const AUTH_STEAM_MESSAGE = 'Inicia sesión con Steam';

export type AuthShakeKey =
  | 'balance'
  | 'upgrade'
  | 'multiplier'
  | 'search'
  | 'pagination'
  | 'leftTabs';

export type AuthShakeBump = (key: AuthShakeKey) => void;

/**
 * Gate upgrade interactions behind Steam login.
 * @returns true if authenticated and the action may proceed; false if denied (toast + shake).
 */
export function requireAuth(
  isAuthenticated: boolean,
  bumpShake: AuthShakeBump,
  shakeKey: AuthShakeKey,
): boolean {
  if (isAuthenticated) return true;
  toast.error(AUTH_STEAM_MESSAGE);
  bumpShake(shakeKey);
  return false;
}
