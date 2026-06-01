import * as React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, CreditCard, Wallet, Bitcoin, Check, Copy, Loader2, AlertCircle } from 'lucide-react';
import { PAYMENT_METHODS, type PaymentMethod } from '@/lib/payment-methods';
import { useStore } from '@/lib/store';
import {
  createDeposit,
  pollDepositUntilSettled,
  type Deposit,
} from '@/lib/deposits';
import { fetchMe } from '@/lib/auth';

type Tab = 'card' | 'local' | 'crypto';

const TABS: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'card', label: 'Tarjeta', icon: CreditCard },
  { id: 'local', label: 'Mercado Pago', icon: Wallet },
  { id: 'crypto', label: 'Criptomonedas', icon: Bitcoin },
];

const AMOUNT_PRESETS = [5, 10, 25, 50, 100, 250];

const STATUS_COLORS: Record<string, string> = {
  pending: 'var(--muted-foreground)',
  paid: 'var(--success)',
  cancelled: 'var(--muted-foreground)',
  failed: 'var(--destructive)',
};

export function DepositModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { setBalance } = useStore();
  const [tab, setTab] = useState<Tab>('card');
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [amount, setAmount] = useState(10);
  const [step, setStep] = useState<'select' | 'pay' | 'done'>('select');
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deposit, setDeposit] = useState<Deposit | null>(null);
  const pollCancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    return () => {
      pollCancelRef.current?.();
    };
  }, []);

  const methods = PAYMENT_METHODS.filter((m) => m.category === tab);
  const bonus = method?.bonus ? (amount * method.bonus) / 100 : 0;
  const total = amount + bonus;

  const reset = () => {
    pollCancelRef.current?.();
    setMethod(null);
    setStep('select');
    setAmount(10);
    setDeposit(null);
    setError(null);
    setLoading(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const refreshBalanceFromServer = async () => {
    const me = await fetchMe();
    if (me.authenticated && me.user) {
      setBalance(me.user.balance);
    }
  };

  const startCryptoPolling = (depositId: number) => {
    pollCancelRef.current?.();
    const { promise, cancel } = pollDepositUntilSettled(depositId, {
      intervalMs: 5000,
      maxAttempts: 120,
    });
    pollCancelRef.current = cancel;
    void promise.then(async (d) => {
      setDeposit(d);
      if (d.status === 'paid') {
        await refreshBalanceFromServer();
        setStep('done');
        setTimeout(handleClose, 3500);
      } else if (d.status === 'failed') {
        setError(d.failureReason || 'El pago falló');
      }
    });
  };

  const handleContinue = async () => {
    if (!method) return;
    setLoading(true);
    setError(null);
    try {
      const created = await createDeposit(method.id, amount);
      setDeposit(created);
      setStep('pay');
      if (created.provider === 'nowpayments' && created.status === 'pending') {
        startCryptoPolling(created.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el depósito');
    } finally {
      setLoading(false);
    }
  };

  const handlePayRedirect = () => {
    if (!deposit?.checkoutUrl) {
      setError('URL de pago no disponible');
      return;
    }
    window.location.href = deposit.checkoutUrl;
  };

  if (!mounted) return null;

  const modal = (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/85 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
            initial={{ scale: 0.9, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 250, damping: 22 }}
            className="relative my-auto max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border p-6 sm:p-8"
            style={{
              borderColor: 'var(--cyan)',
              background: 'oklch(0.2 0.05 245)',
              boxShadow: '0 0 60px oklch(0.78 0.18 220 / 40%)',
            }}
          >
            <button
              type="button"
              onClick={handleClose}
              className="absolute right-4 top-4 rounded-md p-1 hover:bg-secondary"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="font-display text-2xl font-bold uppercase tracking-widest">Depositar</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Recarga tu saldo con pagos reales (Stripe, Mercado Pago o cripto).
            </p>

            {error && (
              <div
                className="mt-4 flex items-start gap-2 rounded-lg border p-3 text-sm"
                style={{ borderColor: 'var(--destructive)', color: 'var(--destructive)' }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {step === 'select' && (
              <>
                <div className="mt-5 flex gap-2 border-b" style={{ borderColor: 'var(--border)' }}>
                  {TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTab(t.id);
                        setMethod(null);
                      }}
                      className="flex items-center gap-2 border-b-2 px-4 py-2 text-sm font-semibold transition"
                      style={{
                        borderColor: tab === t.id ? 'var(--cyan)' : 'transparent',
                        color: tab === t.id ? 'var(--cyan)' : 'var(--muted-foreground)',
                      }}
                    >
                      <t.icon className="h-4 w-4" />
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {methods.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMethod(m)}
                      className="flex items-center gap-2 rounded-lg border p-3 text-left transition hover:border-[color:var(--cyan)]"
                      style={{
                        borderColor: method?.id === m.id ? 'var(--cyan)' : 'var(--border)',
                        background:
                          method?.id === m.id ? 'oklch(0.78 0.18 220 / 10%)' : 'transparent',
                      }}
                    >
                      <m.icon className="h-5 w-5 shrink-0" style={{ color: 'var(--cyan)' }} />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{m.name}</div>
                        <div className="truncate text-[10px] text-muted-foreground">
                          {m.network ?? `Min $${m.minAmount}`}
                          {m.bonus ? ` · +${m.bonus}%` : ''}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="mt-5">
                  <label className="mb-2 block text-xs uppercase text-muted-foreground">
                    Monto (USD)
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {AMOUNT_PRESETS.map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => setAmount(a)}
                        className="rounded-lg border py-2 text-sm font-semibold transition"
                        style={{
                          borderColor: amount === a ? 'var(--cyan)' : 'var(--border)',
                          color: amount === a ? 'var(--cyan)' : 'var(--foreground)',
                        }}
                      >
                        ${a}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(Math.max(1, +e.target.value || 0))}
                    className="mt-2 w-full rounded-lg border bg-transparent px-3 py-2 text-sm focus:border-[color:var(--cyan)] focus:outline-none"
                    style={{ borderColor: 'var(--border)' }}
                  />
                </div>

                {method && (
                  <div
                    className="mt-4 rounded-lg border p-3 text-sm"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Monto</span>
                      <span>${amount.toFixed(2)}</span>
                    </div>
                    {bonus > 0 && (
                      <div className="flex justify-between" style={{ color: 'var(--success)' }}>
                        <span>Bonus {method.bonus}%</span>
                        <span>+${bonus.toFixed(2)}</span>
                      </div>
                    )}
                    <div
                      className="mt-1 flex justify-between border-t pt-1 font-semibold"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <span>Total a recibir</span>
                      <span style={{ color: 'var(--cyan)' }}>${total.toFixed(2)}</span>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleContinue()}
                  disabled={!method || amount < (method?.minAmount ?? 1) || loading}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3 font-display font-bold uppercase tracking-widest transition disabled:opacity-40"
                  style={{ background: 'var(--gradient-cyan)', color: 'var(--primary-foreground)' }}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Creando orden…
                    </>
                  ) : (
                    'Continuar'
                  )}
                </button>
              </>
            )}

            {step === 'pay' && method && deposit && (
              <div className="mt-5 space-y-4">
                <div
                  className="flex items-center gap-3 rounded-lg border p-3"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <method.icon className="h-6 w-6" style={{ color: 'var(--cyan)' }} />
                  <div className="flex-1">
                    <div className="font-semibold">{method.name}</div>
                    <div className="text-xs text-muted-foreground">
                      Orden #{deposit.id} ·{' '}
                      <span style={{ color: STATUS_COLORS[deposit.status] }}>
                        {deposit.statusLabel}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Recibirás</div>
                    <div className="font-display text-lg font-bold" style={{ color: 'var(--cyan)' }}>
                      ${deposit.totalCredited.toFixed(2)}
                    </div>
                  </div>
                </div>

                {method.category === 'crypto' && deposit.payAddress ? (
                  <div className="rounded-lg border p-4" style={{ borderColor: 'var(--cyan)' }}>
                    <div className="text-xs uppercase text-muted-foreground">
                      Envía {deposit.payCurrency?.toUpperCase() ?? method.symbol} a esta dirección
                    </div>
                    {deposit.payAmount != null && (
                      <div className="mt-2 font-display text-lg font-bold" style={{ color: 'var(--cyan)' }}>
                        {deposit.payAmount} {deposit.payCurrency?.toUpperCase()}
                      </div>
                    )}
                    <div className="mt-2 flex items-center gap-2 rounded-md bg-black/40 p-3 font-mono text-xs">
                      <span className="flex-1 break-all">{deposit.payAddress}</span>
                      <button
                        type="button"
                        onClick={() => copy(deposit.payAddress!)}
                        className="shrink-0 rounded p-1 hover:bg-secondary"
                      >
                        {copied ? (
                          <Check className="h-4 w-4" style={{ color: 'var(--success)' }} />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Esperando confirmación on-chain. El saldo se acreditará automáticamente.
                    </div>
                  </div>
                ) : (
                  <div
                    className="rounded-lg border p-4 text-sm text-muted-foreground"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    Serás redirigido al checkout seguro de{' '}
                    {deposit.provider === 'stripe' ? 'Stripe' : 'Mercado Pago'} para completar el
                    pago de ${deposit.amount.toFixed(2)} USD.
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      pollCancelRef.current?.();
                      setStep('select');
                    }}
                    className="flex-1 rounded-xl border py-3 text-sm hover:bg-secondary"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    Volver
                  </button>
                  {deposit.checkoutUrl && (
                    <button
                      type="button"
                      onClick={handlePayRedirect}
                      className="flex-1 rounded-xl py-3 font-display font-bold uppercase tracking-widest"
                      style={{
                        background: 'var(--gradient-cyan)',
                        color: 'var(--primary-foreground)',
                      }}
                    >
                      Ir a pagar
                    </button>
                  )}
                </div>
              </div>
            )}

            {step === 'done' && deposit && (
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="py-8 text-center"
              >
                <div
                  className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full"
                  style={{ background: 'var(--gradient-cyan)' }}
                >
                  <Check className="h-8 w-8" style={{ color: 'var(--primary-foreground)' }} />
                </div>
                <div
                  className="font-display text-2xl font-bold uppercase"
                  style={{ color: 'var(--success)' }}
                >
                  ¡Depósito acreditado!
                </div>
                <div className="mt-2 text-sm text-muted-foreground">
                  +${deposit.totalCredited.toFixed(2)} en tu saldo
                </div>
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  function copy(s: string) {
    navigator.clipboard?.writeText(s);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return createPortal(modal, document.body);
}
