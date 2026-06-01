const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:1337').replace(/\/$/, '');

export type DepositStatus = 'pending' | 'paid' | 'cancelled' | 'failed';

export type Deposit = {
  id: number;
  userId: number;
  amount: number;
  bonusAmount: number;
  totalCredited: number;
  currency: string;
  methodId: string;
  provider: string;
  status: DepositStatus;
  statusLabel: string;
  externalId: string | null;
  checkoutUrl: string | null;
  payAddress: string | null;
  payAmount: number | null;
  payCurrency: string | null;
  failureReason: string | null;
  creditedAt: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export type AvailablePaymentMethod = {
  id: string;
  name: string;
  category: 'card' | 'local' | 'crypto';
  provider: string;
  minAmount: number;
  bonus: number;
};

async function parseError(response: Response) {
  try {
    const body = await response.json();
    return body?.error || body?.message || `Error ${response.status}`;
  } catch {
    return `Error ${response.status}`;
  }
}

export async function fetchDepositMethods() {
  const response = await fetch(`${API_BASE}/api/deposits/methods`, {
    credentials: 'include',
  });
  if (!response.ok) throw new Error(await parseError(response));
  const payload = await response.json();
  return (payload.data ?? []) as AvailablePaymentMethod[];
}

export async function createDeposit(methodId: string, amount: number) {
  const response = await fetch(`${API_BASE}/api/deposits/create`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ methodId, amount }),
  });
  if (!response.ok) throw new Error(await parseError(response));
  const payload = await response.json();
  return payload.data as Deposit;
}

export async function fetchDeposit(id: number) {
  const response = await fetch(`${API_BASE}/api/deposits/${id}`, {
    credentials: 'include',
  });
  if (!response.ok) throw new Error(await parseError(response));
  const payload = await response.json();
  return payload.data as Deposit;
}

export async function fetchMyDeposits(limit = 50) {
  const response = await fetch(`${API_BASE}/api/deposits/me?limit=${limit}`, {
    credentials: 'include',
  });
  if (!response.ok) throw new Error(await parseError(response));
  const payload = await response.json();
  return (payload.data ?? []) as Deposit[];
}

export async function cancelDeposit(id: number) {
  const response = await fetch(`${API_BASE}/api/deposits/${id}/cancel`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!response.ok) throw new Error(await parseError(response));
  const payload = await response.json();
  return payload.data as Deposit;
}

export function pollDepositUntilSettled(
  id: number,
  opts?: { intervalMs?: number; maxAttempts?: number }
): { promise: Promise<Deposit>; cancel: () => void } {
  const intervalMs = opts?.intervalMs ?? 4000;
  const maxAttempts = opts?.maxAttempts ?? 90;
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let cancelled = false;

  const promise = new Promise<Deposit>((resolve, reject) => {
    const tick = async () => {
      if (cancelled) return;
      attempts += 1;
      try {
        const deposit = await fetchDeposit(id);
        if (deposit.status === 'paid' || deposit.status === 'failed' || deposit.status === 'cancelled') {
          resolve(deposit);
          return;
        }
        if (attempts >= maxAttempts) {
          resolve(deposit);
          return;
        }
      } catch (err) {
        reject(err);
        return;
      }
      timer = setTimeout(tick, intervalMs);
    };
    void tick();
  });

  return {
    promise,
    cancel: () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    },
  };
}
