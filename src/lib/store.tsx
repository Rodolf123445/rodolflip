import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { MOCK_USER, MOCK_UPGRADE_HISTORY } from './mock-data';
import type { InventoryItem, UpgradeRecord, UserProfile, Skin } from './types';
import { sounds } from './sounds';
import { fetchAffordableSkins } from './strapi';
import { fetchMe, logoutRequest, steamLoginUrl } from './auth';
import { fetchMyInventory, fetchMyUpgradeHistory } from './inventory';

const PRIVATE_PATH_PREFIXES = ['/profile', '/admin'];

interface Store {
  user: UserProfile;
  isLoggedIn: boolean;
  authLoading: boolean;
  loginWithSteam: () => void;
  logout: () => Promise<void>;
  inventory: InventoryItem[];
  history: UpgradeRecord[];
  soundOn: boolean;
  toggleSound: () => void;
  play: (k: keyof typeof sounds) => void;
  removeFromInventory: (id: string) => void;
  addToInventory: (s: Skin) => void;
  withdrawSkin: (id: string) => void;
  recordUpgrade: (r: UpgradeRecord) => void;
  addBalance: (n: number) => void;
  spendBalance: (n: number) => boolean;
  setBalance: (n: number) => void;
  setInventory: (items: InventoryItem[]) => void;
  refreshInventory: () => Promise<void>;
  autoBuySkins: (budget: number) => Promise<{ skins: Skin[]; spent: number }>;
}

const Ctx = createContext<Store | null>(null);

function newInventoryItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `inv-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function toInventoryItem(skin: Skin): InventoryItem {
  const catalogId = 'skinId' in skin && typeof skin.skinId === 'string'
    ? skin.skinId
    : skin.id;
  return {
    ...skin,
    skinId: catalogId,
    id: newInventoryItemId(),
    acquiredAt: new Date().toISOString(),
  };
}

function AuthRouteGuard() {
  const { isLoggedIn, authLoading } = useStore();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;
    const isPrivate = PRIVATE_PATH_PREFIXES.some((p) => location.pathname.startsWith(p));
    if (!isLoggedIn && isPrivate) {
      navigate({ to: '/' });
    }
  }, [authLoading, isLoggedIn, location.pathname, navigate]);

  return null;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile>(MOCK_USER);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [inventory, setInventoryState] = useState<InventoryItem[]>([]);
  const [history, setHistory] = useState<UpgradeRecord[]>(MOCK_UPGRADE_HISTORY);
  const [soundOn, setSoundOn] = useState(true);

  useEffect(() => {
    let mounted = true;
    const loadSession = async () => {
      setAuthLoading(true);
      try {
        const data = await fetchMe();
        if (!mounted) return;
        if (data.authenticated && data.user) {
          setUser((prev) => ({
            ...prev,
            ...data.user,
          }));
          setIsLoggedIn(true);
          try {
            const [inv, hist] = await Promise.all([
              fetchMyInventory(),
              fetchMyUpgradeHistory(),
            ]);
            if (!mounted) return;
            setInventory(inv);
            setHistory(hist);
            const best = hist.filter((h) => h.success).reduce((m, h) => Math.max(m, h.to.priceUsd), 0);
            setUser((prev) => ({
              ...prev,
              ...data.user,
              upgradesCount: hist.length,
              bestDrop: best,
            }));
          } catch {
            if (mounted) {
              setInventoryState([]);
            }
          }
        } else {
          setIsLoggedIn(false);
        }
      } catch {
        if (!mounted) return;
        setIsLoggedIn(false);
      } finally {
        if (mounted) setAuthLoading(false);
      }
    };
    loadSession();
    return () => {
      mounted = false;
    };
  }, []);

  const play = useCallback((k: keyof typeof sounds) => {
    if (soundOn) sounds[k]();
  }, [soundOn]);

  const resetSessionState = useCallback(() => {
    setUser(MOCK_USER);
    setIsLoggedIn(false);
    setInventoryState([]);
    setHistory(MOCK_UPGRADE_HISTORY);
  }, []);

  const loginWithSteam = useCallback(() => {
    window.location.href = steamLoginUrl();
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      resetSessionState();
      window.location.assign('/');
    }
  }, [resetSessionState]);

  const toggleSound = useCallback(() => setSoundOn((s) => !s), []);

  const removeFromInventory = useCallback((id: string) => {
    setInventoryState((inv) => inv.filter((i) => i.id !== id));
  }, []);

  const addToInventory = useCallback((s: Skin) => {
    setInventoryState((inv) => [toInventoryItem(s), ...inv]);
  }, []);

  const withdrawSkin = useCallback((id: string) => {
    setInventoryState((inv) => {
      const item = inv.find((i) => i.id === id);
      if (item) setUser((u) => ({ ...u, withdrawn: +(u.withdrawn + item.price).toFixed(2) }));
      return inv.filter((i) => i.id !== id);
    });
  }, []);

  const recordUpgrade = useCallback((r: UpgradeRecord) => {
    setHistory((h) => [r, ...h]);
    setUser((u) => ({
      ...u,
      upgradesCount: u.upgradesCount + 1,
      bestDrop: r.success ? Math.max(u.bestDrop, r.to.price) : u.bestDrop,
    }));
  }, []);

  const addBalance = useCallback((n: number) => {
    setUser((u) => ({ ...u, balance: +(u.balance + n).toFixed(2) }));
  }, []);

  const spendBalance = useCallback((n: number) => {
    let ok = false;
    setUser((u) => {
      if (u.balance >= n) { ok = true; return { ...u, balance: +(u.balance - n).toFixed(2) }; }
      return u;
    });
    return ok;
  }, []);

  const setBalance = useCallback((n: number) => {
    setUser((u) => ({ ...u, balance: +n.toFixed(2) }));
  }, []);

  const setInventory = useCallback((items: InventoryItem[]) => {
    setInventoryState(items);
  }, []);

  const refreshInventory = useCallback(async () => {
    const inv = await fetchMyInventory();
    setInventoryState(inv);
  }, []);

  const autoBuySkins = useCallback(async (budget: number) => {
    const pool = await fetchAffordableSkins(budget, 50);
    const purchased: Skin[] = [];
    let remaining = budget;
    const shuffled = [...pool].sort(() => Math.random() - 0.5);

    for (let pass = 0; pass < 50 && remaining > 1; pass++) {
      const affordable = shuffled.filter((s) => s.priceUsd <= remaining);
      if (affordable.length === 0) break;
      affordable.sort((a, b) => b.priceUsd - a.priceUsd);
      const topSlice = affordable.slice(0, Math.max(1, Math.ceil(affordable.length * 0.4)));
      const pick = topSlice[Math.floor(Math.random() * topSlice.length)];
      purchased.push(pick);
      remaining = +(remaining - pick.priceUsd).toFixed(2);
    }

    const spent = +(budget - remaining).toFixed(2);
    if (spent > 0) {
      setUser((u) => ({ ...u, balance: +(u.balance - spent).toFixed(2) }));
      setInventoryState((inv) => [
        ...purchased.map((s) => toInventoryItem(s)),
        ...inv,
      ]);
    }
    return { skins: purchased, spent };
  }, []);

  const value: Store = {
    user,
    isLoggedIn,
    authLoading,
    inventory,
    history,
    soundOn,
    loginWithSteam,
    logout,
    toggleSound,
    play,
    removeFromInventory,
    addToInventory,
    withdrawSkin,
    recordUpgrade,
    addBalance,
    spendBalance,
    setBalance,
    setInventory,
    refreshInventory,
    autoBuySkins,
  };

  return (
    <Ctx.Provider value={value}>
      <AuthRouteGuard />
      {children}
    </Ctx.Provider>
  );
}

export const useStore = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore must be inside StoreProvider');
  return c;
};
