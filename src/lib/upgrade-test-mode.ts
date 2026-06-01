const STORAGE_PREFIX = 'rodolflip:testForceLose:';

export function readTestForceLose(userId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function writeTestForceLose(userId: string, enabled: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      localStorage.setItem(`${STORAGE_PREFIX}${userId}`, '1');
    } else {
      localStorage.removeItem(`${STORAGE_PREFIX}${userId}`);
    }
  } catch {
    /* ignore quota / private mode */
  }
}
