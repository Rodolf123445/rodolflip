import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Layout } from "@/components/Layout";
import { SkinCard } from "@/components/SkinCard";
import { SkinSlot, ChanceDial } from "@/components/UpgradeArena";
import { ResultModal } from "@/components/ResultModal";
import { useStore } from "@/lib/store";
import type { InventoryItem, Skin } from "@/lib/types";
import {
  fetchShopSkins,
  fetchUpgradeTargets,
  fetchSuggestedUpgradeTarget,
  getUpgradeEntryValue,
  getUpgradeSuggestionPrice,
  isValidUpgradeTargetPrice,
  UPGRADE_PAGE_SIZE,
} from "@/lib/strapi";
import { ArrowUp, Settings, ShoppingCart, Package, TrendingUp, Search, ChevronLeft, ChevronRight, ArrowDownWideNarrow, ArrowUpNarrowWide, Box } from "lucide-react";
import { toast } from "sonner";
import { readTestForceLose, writeTestForceLose } from "@/lib/upgrade-test-mode";
import {
  performUpgrade,
  computeUpgradeChanceBreakdown,
  getUpgradeDisplayChance,
  getMaxBalanceForUpgrade,
  clampBalanceAdded,
  type PerformUpgradeResult,
  type UpgradeChanceBreakdown,
} from "@/lib/upgrade";
import { useSiteStats } from "@/hooks/useSiteStats";
import { buyShopSkin, sellInventoryItem } from "@/lib/inventory";
import { DepositModal } from "@/components/DepositModal";
import { ShakeWrap } from "@/components/ShakeWrap";
import { AUTH_STEAM_MESSAGE, requireAuth, type AuthShakeKey } from "@/lib/requireAuth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rodolflip — Upgrade CS2" },
      { name: "description", content: "Mejora tus skins de CS2 con el sistema Upgrade de Rodolflip." },
      { property: "og:title", content: "Rodolflip — Upgrade CS2" },
      { property: "og:description", content: "Sistema de mejora de skins CS2 estilo TRON." },
    ],
  }),
  component: UpgradePage,
});

const MULTIPLIERS = [1.5, 2, 3, 5, 10];
const DEFAULT_SUGGEST_MULTIPLIER = 2;
const MULTIPLIER_ACTIVE_MS = 500;

function findClosestTargetSkin(
  skins: Skin[],
  desiredPrice: number,
  minPrice: number,
): Skin | null {
  const eligible = skins.filter((skin) => skin.priceUsd > minPrice);
  if (eligible.length === 0) return null;
  return [...eligible].sort(
    (a, b) => Math.abs(a.priceUsd - desiredPrice) - Math.abs(b.priceUsd - desiredPrice),
  )[0];
}

const UPGRADE_SPIN_DURATION_MS = 4000;
const UPGRADE_SPIN_FALLBACK_MS = UPGRADE_SPIN_DURATION_MS + 120;

type PendingUpgradeResult = {
  apiResult: PerformUpgradeResult;
  wonSkin: Skin;
  fromSkin: InventoryItem;
  toSkin: Skin;
};

const EMPTY_CHANCE: UpgradeChanceBreakdown = {
  fromSkinValue: 0,
  balanceAdded: 0,
  fromValue: 0,
  targetPrice: 0,
  chanceBase: 0,
  siteMarginPercent: 5,
  chanceFinal: 0,
};

function PaginatedGrid<T>({ items, page, onPage, renderCard, empty, pageSize = UPGRADE_PAGE_SIZE, totalPages: totalPagesProp, loading, lockedOverlay, paginationLocked, onPaginationBlocked, paginationShakeNonce }: {
  items: T[];
  page: number;
  onPage: (p: number) => void;
  renderCard: (item: T) => ReactNode;
  empty?: string;
  pageSize?: number;
  totalPages?: number;
  loading?: boolean;
  lockedOverlay?: ReactNode;
  paginationLocked?: boolean;
  onPaginationBlocked?: () => void;
  paginationShakeNonce?: number;
}) {
  const totalPages = totalPagesProp ?? Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(page, totalPages - 1);
  const slice = totalPagesProp != null ? items : items.slice(current * pageSize, (current + 1) * pageSize);
  const showLoading = Boolean(loading && items.length === 0);
  const gridPanel = (
    <div
      className="skin-grid-panel rounded-xl border"
      style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 50%)' }}
    >
      <div className="skin-grid-panel__grid">
        {showLoading && (
          <div className="skin-grid-panel__status px-4 text-center text-sm text-muted-foreground">
            Cargando...
          </div>
        )}
        {!showLoading && slice.length === 0 && empty && (
          <div className="skin-grid-panel__status px-4 text-center text-sm text-muted-foreground">
            {empty}
          </div>
        )}
        {!showLoading && slice.map((s) => (
          <div key={(s as { id: string }).id}>
            {renderCard(s)}
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div className="upgrade-twin-panel__content">
      {lockedOverlay ? (
        <div className="upgrade-shop-locked-grid">
          <div className="upgrade-shop-locked-grid__preview" aria-hidden>
            {gridPanel}
          </div>
          <div className="upgrade-shop-locked-grid__scrim">
            {lockedOverlay}
          </div>
        </div>
      ) : gridPanel}
      <ShakeWrap shakeNonce={paginationShakeNonce}>
        <nav className="upgrade-panel-pagination relative mt-3 flex shrink-0 items-center justify-center gap-2" aria-label="Paginación de skins">
          <button
            type="button"
            onClick={() => {
              if (paginationLocked) {
                onPaginationBlocked?.();
                return;
              }
              onPage(Math.max(0, current - 1));
            }}
            disabled={!paginationLocked && current === 0}
            className="tactile rounded-md border p-2 hover:border-[var(--cyan)] disabled:opacity-30 disabled:hover:border-[var(--border)]"
            style={{ borderColor: 'var(--border)' }}
            aria-label="Página anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span
            className="min-w-[4.5rem] text-center font-display text-xs uppercase tracking-widest text-muted-foreground"
            aria-current="page"
          >
            {current + 1} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => {
              if (paginationLocked) {
                onPaginationBlocked?.();
                return;
              }
              onPage(Math.min(totalPages - 1, current + 1));
            }}
            disabled={!paginationLocked && current >= totalPages - 1}
            className="tactile rounded-md border p-2 hover:border-[var(--cyan)] disabled:opacity-30 disabled:hover:border-[var(--border)]"
            style={{ borderColor: 'var(--border)' }}
            aria-label="Página siguiente"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      </ShakeWrap>
    </div>
  );
}

function UpgradePage() {
  const {
    inventory,
    setBalance,
    setInventory,
    recordUpgrade,
    play,
    user,
    isLoggedIn,
    authLoading,
    loginWithSteam,
  } = useStore();
  const [depositOpen, setDepositOpen] = useState(false);
  const isSuspended = user.isBanned;
  const isPageUser = isLoggedIn && user.isPageUser;
  const [testForceLose, setTestForceLose] = useState(false);

  useEffect(() => {
    if (!isPageUser) {
      setTestForceLose(false);
      return;
    }
    setTestForceLose(readTestForceLose(user.id));
  }, [isPageUser, user.id]);

  const toggleTestForceLose = () => {
    if (!isPageUser) return;
    const next = !testForceLose;
    setTestForceLose(next);
    writeTestForceLose(user.id, next);
    toast.message(next ? 'Modo prueba activado: siempre derrota.' : 'Modo prueba desactivado.');
  };
  const [fromSkin, setFromSkin] = useState<InventoryItem | null>(null);
  const [toSkin, setToSkin] = useState<Skin | null>(null);
  const [balanceAdded, setBalanceAdded] = useState(0);
  const [activeMultiplier, setActiveMultiplier] = useState<number | null>(null);
  const activeMultiplierClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [spinOutcome, setSpinOutcome] = useState<'win' | 'lose' | null>(null);
  const [rotation, setRotation] = useState(0);
  const pendingUpgradeRef = useRef<PendingUpgradeResult | null>(null);
  const spinIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const spinFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [leftTab, setLeftTab] = useState<'inv' | 'shop'>('inv');
  const [shopQuery, setShopQuery] = useState('');
  const [shopSort, setShopSort] = useState<'asc' | 'desc'>('asc');
  const [shopPriceTarget, setShopPriceTarget] = useState('');
  const [targetQuery, setTargetQuery] = useState('');
  const [targetPriceTarget, setTargetPriceTarget] = useState('');
  const [invPage, setInvPage] = useState(0);
  const [shopPage, setShopPage] = useState(0);
  const [targetsPage, setTargetsPage] = useState(0);
  const [targetSort, setTargetSort] = useState<'desc' | 'asc'>('desc');
  const [result, setResult] = useState<{
    open: boolean;
    success: boolean;
    skin: Skin | null;
    wonInventoryItemId: string | null;
  }>({
    open: false, success: false, skin: null, wonInventoryItemId: null,
  });
  const [upgradePending, setUpgradePending] = useState(false);
  const [chanceBreakdown, setChanceBreakdown] = useState<UpgradeChanceBreakdown>(EMPTY_CHANCE);
  const { upgradeMarginPercent: siteMarginPercent } = useSiteStats(12_000);

  const [shopSkins, setShopSkins] = useState<Skin[]>([]);
  const [shopPageCount, setShopPageCount] = useState(1);
  const [shopLoading, setShopLoading] = useState(false);
  const [targetSkins, setTargetSkins] = useState<Skin[]>([]);
  const [targetsPageCount, setTargetsPageCount] = useState(1);
  const [targetsLoading, setTargetsLoading] = useState(false);
  const [targetShake, setTargetShake] = useState<{ id: string; n: number } | null>(null);
  const [fromShake, setFromShake] = useState<{ id: string; n: number } | null>(null);
  const [leftSkinShake, setLeftSkinShake] = useState<{ id: string; n: number } | null>(null);
  const [guestShake, setGuestShake] = useState<Record<AuthShakeKey, number>>({
    balance: 0,
    upgrade: 0,
    multiplier: 0,
    search: 0,
    pagination: 0,
    leftTabs: 0,
  });
  const toSkinRef = useRef(toSkin);
  toSkinRef.current = toSkin;
  const targetSuggestGen = useRef(0);

  const displayBalance = isLoggedIn ? user.balance : 0;

  const bumpGuestShake = useCallback((key: AuthShakeKey) => {
    setGuestShake((s) => ({ ...s, [key]: s[key] + 1 }));
  }, []);

  const guardAuth = useCallback(
    (key: AuthShakeKey) => requireAuth(isLoggedIn, bumpGuestShake, key),
    [isLoggedIn, bumpGuestShake],
  );

  useEffect(() => {
    if (!isLoggedIn) setBalanceAdded(0);
  }, [isLoggedIn]);

  useEffect(() => {
    if (!fromSkin) setBalanceAdded(0);
  }, [fromSkin?.id]);

  const selectedInventoryItemId = fromSkin?.id ?? null;
  const fromSkinValue = fromSkin?.priceUsd ?? 0;
  const targetPriceUsd = toSkin?.priceUsd ?? 0;
  const maxBalanceAllowed = fromSkin && toSkin
    ? getMaxBalanceForUpgrade(fromSkinValue, targetPriceUsd, displayBalance)
    : 0;
  const chanceFinal = chanceBreakdown.chanceFinal;
  const displayChance = getUpgradeDisplayChance(chanceBreakdown);

  useEffect(() => {
    if (!fromSkin || !toSkin) return;
    const capped = clampBalanceAdded(balanceAdded, fromSkinValue, targetPriceUsd, displayBalance);
    if (capped !== balanceAdded) setBalanceAdded(capped);
  }, [fromSkin?.id, toSkin?.id, fromSkinValue, targetPriceUsd, displayBalance, balanceAdded, fromSkin, toSkin]);




  const shopPriceTargetNum = parseFloat(shopPriceTarget);
  const targetPriceTargetNum = parseFloat(targetPriceTarget);
  const canPurchaseInShop = isLoggedIn && user.balance > 0 && !isSuspended;
  const shopLocked = leftTab === 'shop' && !canPurchaseInShop;

  useEffect(() => {
    setTargetsPage(0);
  }, [fromSkinValue, targetQuery, targetPriceTargetNum, targetSort]);

  useEffect(() => {
    if (leftTab !== 'shop' || isSuspended) return;
    let mounted = true;
    setShopLoading(true);
    const load = async () => {
      try {
        const result = await fetchShopSkins({
          page: shopPage + 1,
          search: shopQuery,
          priceTarget: !isNaN(shopPriceTargetNum) && shopPriceTargetNum > 0 ? shopPriceTargetNum : undefined,
          sort: shopSort,
        });
        if (!mounted) return;
        setShopSkins(result.skins);
        setShopPageCount(result.pageCount);
      } catch {
        if (!mounted) return;
        setShopSkins([]);
        setShopPageCount(1);
        toast.error('No se pudo cargar la tienda');
      } finally {
        if (mounted) setShopLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [leftTab, isSuspended, shopPage, shopQuery, shopPriceTargetNum, shopSort]);

  useEffect(() => {
    let mounted = true;
    setTargetsLoading(true);
    const load = async () => {
      try {
        const priceTarget = !isNaN(targetPriceTargetNum) && targetPriceTargetNum > 0
          ? targetPriceTargetNum
          : undefined;

        const result = await fetchUpgradeTargets({
          page: targetsPage + 1,
          fromSkinValue,
          search: targetQuery,
          priceTarget,
          sort: targetSort,
        });
        if (!mounted) return;
        setTargetSkins(result.skins);
        setTargetsPageCount(result.pageCount);
      } catch {
        if (!mounted) return;
        setTargetSkins([]);
        setTargetsPageCount(1);
      } finally {
        if (mounted) setTargetsLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [
    fromSkinValue,
    targetsPage,
    targetQuery,
    targetPriceTargetNum,
    targetSort,
  ]);

  const displayTargetSkins = targetSkins;

  useEffect(() => () => {
    if (activeMultiplierClearRef.current) {
      clearTimeout(activeMultiplierClearRef.current);
    }
  }, []);

  const handleMultiplierClick = useCallback((m: number) => {
    if (spinning) return;
    if (!guardAuth('multiplier')) return;
    if (fromSkinValue <= 0) return;

    setActiveMultiplier(m);
    if (activeMultiplierClearRef.current) {
      clearTimeout(activeMultiplierClearRef.current);
    }
    activeMultiplierClearRef.current = setTimeout(() => {
      setActiveMultiplier(null);
      activeMultiplierClearRef.current = null;
    }, MULTIPLIER_ACTIVE_MS);

    const desiredPrice = getUpgradeSuggestionPrice(fromSkinValue, m);
    const localClosest = findClosestTargetSkin(targetSkins, desiredPrice, fromSkinValue);

    void (async () => {
      let closest = localClosest;
      try {
        const fromApi = await fetchSuggestedUpgradeTarget(fromSkinValue, m);
        if (fromApi) {
          if (
            !closest
            || Math.abs(fromApi.priceUsd - desiredPrice)
              < Math.abs(closest.priceUsd - desiredPrice)
          ) {
            closest = fromApi;
          }
        }
      } catch {
        /* sugerencia opcional */
      }
      if (closest && isValidUpgradeTargetPrice(closest.priceUsd, fromSkinValue)) {
        setToSkin(closest);
      }
    })();
  }, [
    spinning,
    guardAuth,
    fromSkinValue,
    targetSkins,
  ]);

  useEffect(() => {
    if (!fromSkin || !toSkin) {
      setChanceBreakdown(EMPTY_CHANCE);
      return;
    }

    const inputValue = getUpgradeEntryValue(fromSkinValue, balanceAdded);
    const targetPrice = Number(toSkin.priceUsd);

    if (!inputValue || !targetPrice || targetPrice <= inputValue) {
      setChanceBreakdown(EMPTY_CHANCE);
      return;
    }

    setChanceBreakdown(
      computeUpgradeChanceBreakdown(
        fromSkinValue,
        balanceAdded,
        targetPrice,
        siteMarginPercent,
      ),
    );
  }, [fromSkin, toSkin, fromSkinValue, balanceAdded, siteMarginPercent]);

  useEffect(() => {
    if (!isLoggedIn) {
      setFromSkin(null);
      setToSkin(null);
    }
  }, [isLoggedIn]);

  // Quitar objetivo solo si deja de ser válido respecto al skin de origen (no por saldo agregado).
  useEffect(() => {
    const current = toSkinRef.current;
    if (current && fromSkinValue > 0 && !isValidUpgradeTargetPrice(current.priceUsd, fromSkinValue)) {
      setToSkin(null);
    }
  }, [fromSkinValue]);

  // Sugerir objetivo inicial cerca del multiplicador (solo sin selección previa).
  useEffect(() => {
    if (!isLoggedIn) return;
    if (fromSkinValue <= 0) {
      setToSkin(null);
      return;
    }
    if (toSkinRef.current) return;

    const gen = ++targetSuggestGen.current;
    let mounted = true;

    void (async () => {
      try {
        const suggested = await fetchSuggestedUpgradeTarget(
          fromSkinValue,
          DEFAULT_SUGGEST_MULTIPLIER,
        );
        if (!mounted || gen !== targetSuggestGen.current) return;
        if (toSkinRef.current) return;
        if (suggested && isValidUpgradeTargetPrice(suggested.priceUsd, fromSkinValue)) {
          setToSkin(suggested);
        }
      } catch {
        /* sin sugerencia automática */
      }
    })();

    return () => { mounted = false; };
  }, [isLoggedIn, fromSkin?.id, fromSkinValue]);

  const validateUpgrade = useCallback((): string | null => {
    if (!isLoggedIn) return AUTH_STEAM_MESSAGE;
    if (isSuspended) return 'Tu cuenta está suspendida';
    if (!fromSkin) return 'Selecciona un skin de origen de tu inventario';
    if (fromSkinValue <= 0) return 'El skin de origen no tiene un valor válido';
    if (!toSkin) return 'Selecciona un skin objetivo';
    if (!isValidUpgradeTargetPrice(toSkin.priceUsd, fromSkinValue)) {
      return 'El skin objetivo debe valer más que el skin de origen';
    }
    if (balanceAdded > user.balance) return 'Saldo insuficiente';
    if (balanceAdded > maxBalanceAllowed) return 'El saldo agregado supera el límite de probabilidad';
    return null;
  }, [isLoggedIn, isSuspended, fromSkin, fromSkinValue, toSkin, balanceAdded, user.balance, maxBalanceAllowed]);

  const stopSpinTimers = useCallback(() => {
    if (spinIntervalRef.current) {
      clearInterval(spinIntervalRef.current);
      spinIntervalRef.current = null;
    }
    if (spinFallbackTimerRef.current) {
      clearTimeout(spinFallbackTimerRef.current);
      spinFallbackTimerRef.current = null;
    }
  }, []);

  const finishUpgradeSpin = useCallback(() => {
    const pending = pendingUpgradeRef.current;
    if (!pending) return;

    pendingUpgradeRef.current = null;
    stopSpinTimers();
    setSpinning(false);

    const { apiResult, wonSkin, fromSkin: fromItem, toSkin: targetSkin } = pending;
    // Resultado ya decidido en el servidor; solo se revela al detenerse el indicador
    setSpinOutcome(apiResult.success ? 'win' : 'lose');
    if (apiResult.success) play('win');
    else play('lose');

    setBalance(apiResult.balance);
    setInventory(apiResult.inventory);

    recordUpgrade({
      id: `up-${Date.now()}`,
      from: fromItem,
      to: wonSkin,
      chance: apiResult.chance,
      success: apiResult.success,
      date: new Date().toISOString(),
    });

    setResult({
      open: true,
      success: apiResult.success,
      skin: apiResult.success ? wonSkin : targetSkin,
      wonInventoryItemId: apiResult.wonInventoryItem?.id ?? null,
    });
    setFromSkin(null);
    setBalanceAdded(0);
    if (!apiResult.success) setToSkin(null);
    setUpgradePending(false);
  }, [play, setBalance, setInventory, recordUpgrade, stopSpinTimers]);

  const handleSpinAnimationEnd = useCallback(() => {
    if (!pendingUpgradeRef.current) return;
    finishUpgradeSpin();
  }, [finishUpgradeSpin]);

  const dialSpinOutcome = spinning ? null : spinOutcome;

  const runUpgradeAnimation = useCallback((serverSuccess: boolean) => {
    setSpinOutcome(null);
    play('start');

    const winArcDegrees = (chanceFinal / 100) * 360;
    const TRI_HALF = (Math.atan2(8, 70) * 180) / Math.PI;
    const ARC_CAP_HALF = (Math.atan2(4, 78) * 180) / Math.PI;
    const visualTouch = TRI_HALF + ARC_CAP_HALF;
    const pad = 0.8;
    let finalAngle: number;
    if (serverSuccess) {
      const lo = -visualTouch + pad;
      const hi = winArcDegrees + visualTouch - pad;
      const a = lo + Math.random() * Math.max(0.1, hi - lo);
      finalAngle = ((a % 360) + 360) % 360;
    } else {
      const lo = winArcDegrees + visualTouch;
      const hi = 360 - visualTouch;
      const gap = Math.max(0.1, hi - lo);
      const safePad = Math.min(pad, gap / 3);
      finalAngle = lo + safePad + Math.random() * Math.max(0.05, gap - safePad * 2);
    }

    const turns = 5 + Math.floor(Math.random() * 2);
    setRotation((r) => {
      const current = ((r % 360) + 360) % 360;
      const delta = ((finalAngle - current) % 360 + 360) % 360;
      const travel = 360 * turns + delta;
      return r + travel;
    });
    setSpinning(true);

    stopSpinTimers();
    spinIntervalRef.current = setInterval(() => play('spin'), 380);
    spinFallbackTimerRef.current = setTimeout(() => {
      finishUpgradeSpin();
    }, UPGRADE_SPIN_FALLBACK_MS);
  }, [chanceFinal, play, stopSpinTimers, finishUpgradeSpin]);

  useEffect(() => () => {
    stopSpinTimers();
  }, [stopSpinTimers]);

  const handleUpgrade = async () => {
    if (spinning || upgradePending) return;
    const validationError = validateUpgrade();
    if (validationError) {
      toast.error(validationError);
      return;
    }
    if (!fromSkin || !toSkin) return;

    setUpgradePending(true);
    setSpinOutcome(null);
    pendingUpgradeRef.current = null;
    try {
      const apiResult = await performUpgrade({
        inventoryItemId: fromSkin.id,
        balanceAdded,
        targetSkinId: toSkin.id,
        testForceLose: isPageUser && testForceLose,
      });

      const wonSkin = apiResult.wonInventoryItem
        ? {
            ...toSkin,
            id: apiResult.wonInventoryItem.skinId,
            priceUsd: apiResult.wonInventoryItem.priceUsd,
            price: apiResult.wonInventoryItem.priceUsd,
            imageUrl: apiResult.wonInventoryItem.imageUrl,
            image: apiResult.wonInventoryItem.imageUrl,
          }
        : toSkin;

      pendingUpgradeRef.current = {
        apiResult,
        wonSkin,
        fromSkin,
        toSkin,
      };
      runUpgradeAnimation(apiResult.success);
    } catch (err) {
      pendingUpgradeRef.current = null;
      stopSpinTimers();
      setSpinning(false);
      setUpgradePending(false);
      toast.error(err instanceof Error ? err.message : 'No se pudo realizar el upgrade');
    }
  };

  const reset = () => {
    pendingUpgradeRef.current = null;
    stopSpinTimers();
    setSpinning(false);
    setSpinOutcome(null);
    setFromSkin(null); setToSkin(null); setBalanceAdded(0);
    setUpgradePending(false);
    setResult({ open: false, success: false, skin: null, wonInventoryItemId: null });
  };

  const handleResultSave = () => {
    reset();
  };

  const handleResultSell = async () => {
    if (!result.wonInventoryItemId || !result.skin) {
      reset();
      return;
    }
    try {
      const sold = await sellInventoryItem(result.wonInventoryItemId);
      setBalance(sold.balance);
      setInventory(sold.inventory);
      play('sell');
      toast.success('Skin vendida', { description: `+$${result.skin.priceUsd.toFixed(2)}` });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo vender');
    }
    reset();
  };

  const pickFrom = useCallback((s: Skin) => {
    if (!isLoggedIn) {
      toast.error(AUTH_STEAM_MESSAGE);
      setFromShake((prev) => ({
        id: s.id,
        n: prev?.id === s.id ? prev.n + 1 : 1,
      }));
      return;
    }
    setFromSkin((prev) => (prev?.id === s.id ? null : s as InventoryItem));
    play('select');
  }, [isLoggedIn, play]);

  const pickTarget = useCallback((s: Skin) => {
    if (!isLoggedIn) {
      toast.error(AUTH_STEAM_MESSAGE);
      setTargetShake((prev) => ({
        id: s.id,
        n: prev?.id === s.id ? prev.n + 1 : 1,
      }));
      return;
    }
    if (fromSkinValue > 0 && !isValidUpgradeTargetPrice(s.priceUsd, fromSkinValue)) {
      setTargetShake((prev) => ({
        id: s.id,
        n: prev?.id === s.id ? prev.n + 1 : 1,
      }));
      toast.error('El objetivo debe valer más que el skin de origen');
      return;
    }
    setToSkin((prev) => (prev?.id === s.id ? null : s));
    play('select');
  }, [isLoggedIn, fromSkinValue, play]);


  const [buyPending, setBuyPending] = useState(false);

  const buySkin = useCallback(async (s: Skin) => {
    if (!isLoggedIn) {
      toast.error(AUTH_STEAM_MESSAGE);
      setLeftSkinShake((prev) => ({
        id: s.id,
        n: prev?.id === s.id ? prev.n + 1 : 1,
      }));
      return;
    }
    if (isSuspended) {
      toast.error('Tu cuenta está suspendida.');
      return;
    }
    if (user.balance <= 0) {
      toast.error('Recargá saldo para comprar skins.');
      return;
    }
    if (user.balance < s.priceUsd) {
      play('lose');
      toast.error('Saldo insuficiente', { description: `Necesitás $${s.priceUsd.toFixed(2)} para comprar ${s.name}.` });
      return;
    }
    if (buyPending) return;
    setBuyPending(true);
    try {
      const purchased = await buyShopSkin(s.id);
      setBalance(purchased.balance);
      setInventory(purchased.inventory);
      play('win');
      toast.success('¡Compra realizada!', { description: `${s.weapon} · ${s.name}` });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo comprar el skin');
    } finally {
      setBuyPending(false);
    }
  }, [isLoggedIn, isSuspended, user.balance, play, buyPending, setBalance, setInventory]);

  const renderShopCard = useCallback((s: Skin) => {
    const affordable = canPurchaseInShop && user.balance >= s.priceUsd;
    const canInteractShop = isLoggedIn && canPurchaseInShop;
    return (
      <div className="relative min-h-0 flex-1">
        <SkinCard
          skin={s}
          size="md"
          onSelect={canInteractShop ? buySkin : undefined}
          shakeNonce={leftSkinShake?.id === s.id ? leftSkinShake.n : undefined}
        />
        <div className="pointer-events-none absolute inset-x-1 bottom-0.5 rounded py-px text-center text-[9px] font-bold uppercase"
          style={affordable && !shopLocked
            ? { background: 'var(--gradient-cyan)', color: 'var(--primary-foreground)' }
            : { background: 'oklch(0.3 0.02 240 / 80%)', color: 'var(--muted-foreground)' }}>
          {affordable && !shopLocked ? 'Comprar' : 'Sin saldo'}
        </div>
      </div>
    );
  }, [canPurchaseInShop, user.balance, shopLocked, isLoggedIn, buySkin, leftSkinShake]);

  const leftSteamLockOverlay = (
    <div className="flex flex-col items-center gap-3">
      <p className="font-display text-sm font-bold uppercase tracking-widest text-foreground">
        Inicia sesión con Steam
      </p>
      <button
        type="button"
        onClick={loginWithSteam}
        disabled={authLoading}
        className="rounded-lg px-5 py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-50"
        style={{
          background: 'var(--gradient-cyan)',
          color: 'var(--primary-foreground)',
          boxShadow: '0 0 20px oklch(0.78 0.18 220 / 45%)',
        }}
      >
        Iniciar con Steam
      </button>
    </div>
  );

  const leftShopBalanceLockOverlay = (
    <div className="flex flex-col items-center gap-3">
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border"
        style={{ borderColor: 'var(--cyan)', background: 'oklch(0.22 0.05 245 / 80%)', boxShadow: '0 0 24px oklch(0.78 0.18 220 / 35%)' }}>
        <Box className="h-5 w-5" style={{ color: 'var(--cyan)' }} />
      </div>
      <div className="flex flex-col items-center gap-1">
        <p className="font-display text-sm font-bold uppercase tracking-widest text-foreground">
          Inicia sesión y recarga saldo
        </p>
        <p className="max-w-xs text-xs text-muted-foreground">
          Necesitas una cuenta y saldo para comprar skins.
        </p>
      </div>
      <button
        type="button"
        onClick={() => setDepositOpen(true)}
        className="rounded-lg px-5 py-2.5 text-sm font-semibold transition hover:opacity-90"
        style={{
          background: 'var(--gradient-cyan)',
          color: 'var(--primary-foreground)',
          boxShadow: '0 0 20px oklch(0.78 0.18 220 / 45%)',
        }}
      >
        Recargar saldo
      </button>
    </div>
  );

  const leftGridLockedOverlay = !isLoggedIn && leftTab === 'inv'
    ? leftSteamLockOverlay
    : leftTab === 'shop' && !isSuspended && !canPurchaseInShop
      ? leftShopBalanceLockOverlay
      : undefined;

  return (
    <Layout>
      <div className="upgrade-page mx-auto w-full px-6 py-8">
        <div className="upgrade-page__core mx-auto w-full max-w-7xl">
        {isSuspended && (
          <div className="mb-2 rounded-lg border px-3 py-1.5 text-sm"
            style={{ borderColor: 'var(--destructive)', background: 'oklch(0.35 0.12 25 / 20%)', color: 'var(--destructive)' }}>
            Tu cuenta está suspendida.
          </div>
        )}
        {isPageUser && testForceLose && (
          <div className="mb-2 flex justify-center">
            <span className="rounded-full border px-3 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.25em]"
              style={{ borderColor: 'var(--cyan)', color: 'var(--cyan)', background: 'oklch(0.78 0.18 220 / 15%)', boxShadow: '0 0 16px oklch(0.78 0.18 220 / 35%)' }}>
              MODO PRUEBA
            </span>
          </div>
        )}
        {isPageUser && (
          <div className="mb-2 flex justify-center">
            <button
              type="button"
              disabled={spinning}
              onClick={toggleTestForceLose}
              className="rounded-lg border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide transition hover:border-[var(--cyan)] disabled:opacity-50"
              style={{
                borderColor: testForceLose ? 'var(--cyan)' : 'var(--border)',
                background: testForceLose ? 'oklch(0.78 0.18 220 / 20%)' : 'oklch(0.22 0.05 245 / 50%)',
                color: testForceLose ? 'var(--cyan)' : 'var(--muted-foreground)',
              }}
            >
              {testForceLose ? 'Modo prueba: forzar derrota (activo)' : 'Modo prueba: forzar derrota'}
            </button>
          </div>
        )}
        {/* Arena */}
        <div className="upgrade-arena">
          <div className="flex justify-end">
            <SkinSlot
              skin={fromSkin}
              placeholder="Selecciona tu skin"
              className="source-card"
              frozen={spinning}
            />
          </div>
          <div className="flex flex-col items-center gap-3">
            <ChanceDial
              chance={displayChance}
              rotation={rotation}
              spinning={spinning}
              spinOutcome={dialSpinOutcome}
              onSpinAnimationEnd={handleSpinAnimationEnd}
            />
          </div>
          <div className="flex justify-start">
            <SkinSlot
              skin={toSkin}
              placeholder="Selecciona objetivo"
              className="target-card"
              frozen={spinning}
            />
          </div>
        </div>

        {/* Controls */}
        <div className={`upgrade-controls mt-10 w-full ${spinning ? '[&_input]:pointer-events-none' : ''}`}>
          <ShakeWrap
            shakeNonce={guestShake.balance}
            className="upgrade-controls__balance relative rounded-lg border"
            style={{ borderColor: 'var(--border)' }}
            onPointerDownCapture={(e) => {
              if (!isLoggedIn) {
                e.preventDefault();
                guardAuth('balance');
              }
            }}
          >
            <div className="upgrade-controls__balance-row">
              <input
                type="range"
                min={0}
                max={Math.max(0.01, maxBalanceAllowed > 0 ? maxBalanceAllowed : displayBalance)}
                step={0.01}
                value={Math.min(balanceAdded, maxBalanceAllowed, displayBalance)}
                disabled={!isLoggedIn || !fromSkin || !toSkin || displayBalance <= 0 || maxBalanceAllowed <= 0}
                aria-label="Agregar saldo para aumentar la probabilidad"
                onChange={(e) => {
                  if (!guardAuth('balance')) return;
                  if (!fromSkin || !toSkin) return;
                  const raw = +e.target.value;
                  setBalanceAdded(
                    clampBalanceAdded(raw, fromSkinValue, targetPriceUsd, displayBalance),
                  );
                }}
                className="upgrade-controls__balance-slider disabled:opacity-50"
              />
              <div className="upgrade-controls__balance-values" style={{ color: 'var(--cyan)' }}>
                ${balanceAdded.toFixed(2)}
              </div>
            </div>
          </ShakeWrap>
          <ShakeWrap shakeNonce={guestShake.upgrade} className="relative">
          <motion.button
            onClick={() => {
              if (!guardAuth('upgrade')) return;
              void handleUpgrade();
            }}
            disabled={isSuspended || spinning || upgradePending}
            whileTap={{ scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="upgrade-controls__upgrade group relative overflow-hidden font-display uppercase disabled:pointer-events-none">
            <span className="upgrade-controls__upgrade-shine pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <span className="upgrade-controls__upgrade-inner relative">
              <ArrowUp className="upgrade-controls__upgrade-icon" aria-hidden strokeWidth={2.75} />
              {spinning || upgradePending ? 'Mejorando…' : 'Mejorar'}
            </span>
          </motion.button>
          </ShakeWrap>
          <ShakeWrap
            shakeNonce={guestShake.multiplier}
            className="upgrade-controls__multipliers relative flex items-center rounded-lg border"
            style={{ borderColor: 'var(--border)' }}
          >
            {MULTIPLIERS.map((m) => (
              <motion.button
                key={m}
                type="button"
                disabled={spinning}
                onClick={() => handleMultiplierClick(m)}
                whileTap={spinning ? undefined : { scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                className={`upgrade-controls__multiplier-btn flex-1 rounded-md font-bold transition ${activeMultiplier === m ? 'upgrade-controls__multiplier-btn--active' : 'hover:bg-secondary'}`}
                style={activeMultiplier === m
                  ? { background: 'var(--cyan)', color: 'var(--primary-foreground)' }
                  : { color: 'var(--muted-foreground)' }}
              >
                {`x${m}`}
              </motion.button>
            ))}
            <button
              type="button"
              className="rounded-md p-1 hover:bg-secondary"
              aria-label="ajustes"
              onClick={() => { guardAuth('multiplier'); }}
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </ShakeWrap>
        </div>
        </div>

        {/* Inventory + Shop | Mejorar — paneles gemelos */}
        <div className={`upgrade-panels transition-opacity ${spinning ? 'pointer-events-none opacity-50' : ''}`} aria-disabled={spinning}>
          {/* LEFT PANEL — altura espejo de MEJORAR (referencia) */}
          <div className="upgrade-twin-panel upgrade-twin-panel--left">
            <div className="upgrade-panel-header grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
              <ShakeWrap
                shakeNonce={guestShake.leftTabs}
                className="upgrade-panel-header__row relative flex rounded-lg border p-1"
                style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 50%)' }}
              >
                <div className="flex w-full">
                {([
                  { id: 'inv', label: 'Mis Skins', icon: Package },
                  { id: 'shop', label: 'Tienda', icon: ShoppingCart },
                ] as const).map((t) => {
                  const active = leftTab === t.id;
                  return (
                    <button key={t.id} onClick={() => {
                      if (!guardAuth('leftTabs')) return;
                      if (isSuspended && t.id === 'shop') return;
                      setLeftTab(t.id);
                      setInvPage(0);
                      setShopPage(0);
                    }}
                      className="flex min-w-[130px] items-center justify-center gap-2 rounded-md px-4 font-display text-xs uppercase tracking-widest transition"
                      style={active
                        ? { background: 'var(--gradient-cyan)', color: 'var(--primary-foreground)', boxShadow: '0 0 18px oklch(0.78 0.18 220 / 50%)' }
                        : { color: 'var(--muted-foreground)' }}>
                      <t.icon className="h-3.5 w-3.5" /> {t.label}
                    </button>
                  );
                })}
                </div>
              </ShakeWrap>
              {!isSuspended ? (
                <ShakeWrap
                  shakeNonce={guestShake.search}
                  className={`upgrade-panel-header__row relative flex min-w-0 items-center gap-2 rounded-lg border px-3 ${leftTab !== 'shop' ? 'pointer-events-none invisible' : ''}`}
                  style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 50%)' }}
                  aria-hidden={leftTab !== 'shop'}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <input
                    value={shopQuery}
                    readOnly={!isLoggedIn}
                    onFocus={(e) => { if (!guardAuth('search')) e.target.blur(); }}
                    onChange={(e) => {
                      if (!guardAuth('search')) return;
                      setShopQuery(e.target.value);
                      setShopPage(0);
                    }}
                    placeholder="Skin"
                    tabIndex={leftTab === 'shop' ? 0 : -1}
                    className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
                  />
                  <span className="text-xs text-muted-foreground">$</span>
                  <input
                    type="number" min={0} step="0.01"
                    value={shopPriceTarget}
                    readOnly={!isLoggedIn}
                    onFocus={(e) => { if (!guardAuth('search')) e.target.blur(); }}
                    onChange={(e) => {
                      if (!guardAuth('search')) return;
                      setShopPriceTarget(e.target.value);
                      setShopPage(0);
                    }}
                    placeholder="0"
                    tabIndex={leftTab === 'shop' ? 0 : -1}
                    className="w-16 bg-transparent text-sm focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    tabIndex={leftTab === 'shop' ? 0 : -1}
                    onClick={() => {
                      if (!guardAuth('search')) return;
                      setShopSort((s) => (s === 'asc' ? 'desc' : 'asc'));
                      setShopPage(0);
                    }}
                    title={shopSort === 'asc' ? 'Precio: bajo a alto' : 'Precio: alto a bajo'}
                    className="upgrade-panel-header__filter-btn shrink-0 rounded-md border p-1.5 transition hover:border-[var(--cyan)]"
                    style={{ borderColor: 'var(--border)', color: 'var(--cyan)' }}
                  >
                    {shopSort === 'asc'
                      ? <ArrowUpNarrowWide className="h-3.5 w-3.5" />
                      : <ArrowDownWideNarrow className="h-3.5 w-3.5" />}
                  </button>
                  </div>
                </ShakeWrap>
              ) : (
                <div
                  className="upgrade-panel-header__row min-w-0 rounded-lg border px-3"
                  style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 50%)' }}
                  aria-hidden
                />
              )}
            </div>

            <div className="upgrade-twin-panel__body">
              <div className="upgrade-twin-panel__body-slot">
                {leftTab === 'inv' || isSuspended ? (
                  <PaginatedGrid
                    items={inventory}
                    page={invPage}
                    onPage={setInvPage}
                    lockedOverlay={leftGridLockedOverlay}
                    paginationLocked={!isLoggedIn}
                    paginationShakeNonce={guestShake.pagination}
                    onPaginationBlocked={() => { guardAuth('pagination'); }}
                    empty="Sin objetos en el inventario. Comprá skins en la pestaña Tienda."
                    renderCard={(s) => (
                      <SkinCard
                        skin={s}
                        size="md"
                        selected={isLoggedIn && selectedInventoryItemId === s.id}
                        shakeNonce={fromShake?.id === s.id ? fromShake.n : undefined}
                        onSelect={isLoggedIn ? pickFrom : undefined}
                      />
                    )}
                  />
                ) : (
                  <PaginatedGrid
                    items={shopSkins}
                    page={shopPage}
                    onPage={setShopPage}
                    pageSize={UPGRADE_PAGE_SIZE}
                    totalPages={shopPageCount}
                    loading={shopLoading}
                    lockedOverlay={leftGridLockedOverlay}
                    paginationLocked={!isLoggedIn}
                    paginationShakeNonce={guestShake.pagination}
                    onPaginationBlocked={() => { guardAuth('pagination'); }}
                    empty="No hay skins con esos filtros."
                    renderCard={renderShopCard}
                  />
                )}
              </div>
            </div>
          </div>

          {/* RIGHT PANEL — referencia de altura */}
          <div className="upgrade-twin-panel upgrade-twin-panel--reference">
            <div className="upgrade-panel-header grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
              <h2 className="upgrade-panel-header__row flex shrink-0 items-center gap-2 rounded-lg border px-4 font-display text-xs uppercase tracking-widest"
                style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 50%)' }}>
                <TrendingUp className="h-3.5 w-3.5" style={{ color: 'var(--cyan)' }} /> Mejorar
              </h2>
              <ShakeWrap
                shakeNonce={guestShake.search}
                className="upgrade-panel-header__row relative flex min-w-0 items-center gap-2 rounded-lg border px-3"
                style={{ borderColor: 'var(--border)', background: 'oklch(0.22 0.05 245 / 50%)' }}
              >
                <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <input
                  value={targetQuery}
                  readOnly={!isLoggedIn}
                  onFocus={(e) => { if (!guardAuth('search')) e.target.blur(); }}
                  onChange={(e) => {
                    if (!guardAuth('search')) return;
                    setTargetQuery(e.target.value);
                    setTargetsPage(0);
                  }}
                  placeholder="Skin"
                  className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
                />
                <span className="text-xs text-muted-foreground">$</span>
                <input
                  type="number" min={0} step="0.01"
                  value={targetPriceTarget}
                  readOnly={!isLoggedIn}
                  onFocus={(e) => { if (!guardAuth('search')) e.target.blur(); }}
                  onChange={(e) => {
                    if (!guardAuth('search')) return;
                    setTargetPriceTarget(e.target.value);
                    setTargetsPage(0);
                  }}
                  placeholder="0"
                  className="w-16 bg-transparent text-sm focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
                <button
                  type="button"
                  onClick={() => {
                    if (!guardAuth('search')) return;
                    setTargetSort(targetSort === 'desc' ? 'asc' : 'desc');
                    setTargetsPage(0);
                  }}
                  title={targetSort === 'asc' ? 'Precio: bajo a alto' : 'Precio: alto a bajo'}
                  className="upgrade-panel-header__filter-btn shrink-0 rounded-md border p-1.5 transition hover:border-[var(--cyan)]"
                  style={{ borderColor: 'var(--border)', color: 'var(--cyan)' }}>
                  {targetSort === 'asc'
                    ? <ArrowUpNarrowWide className="h-3.5 w-3.5" />
                    : <ArrowDownWideNarrow className="h-3.5 w-3.5" />}
                </button>
              </ShakeWrap>
            </div>
            <div className="upgrade-twin-panel__body">
              <div className="upgrade-twin-panel__body-slot">
                <PaginatedGrid
                  items={displayTargetSkins}
                  page={targetsPage}
                  onPage={setTargetsPage}
                  pageSize={UPGRADE_PAGE_SIZE}
                  totalPages={targetsPageCount}
                  loading={targetsLoading}
                  paginationLocked={!isLoggedIn}
                  paginationShakeNonce={guestShake.pagination}
                  onPaginationBlocked={() => { guardAuth('pagination'); }}
                  empty={fromSkinValue <= 0 ? 'Seleccioná una skin de origen para ver objetivos.' : 'No hay objetivos con esos filtros.'}
                  renderCard={(s) => (
                    <SkinCard skin={s} size="md"
                      selected={isLoggedIn && toSkin?.id === s.id}
                      shakeNonce={targetShake?.id === s.id ? targetShake.n : undefined}
                      onSelect={pickTarget} />
                  )}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <DepositModal open={depositOpen} onClose={() => setDepositOpen(false)} />

      <ResultModal
        open={result.open} success={result.success} skin={result.skin}
        onClose={() => setResult((r) => ({ ...r, open: false }))}
        onSave={handleResultSave}
        onSell={() => void handleResultSell()}
        onRetry={reset} />
    </Layout>
  );
}
