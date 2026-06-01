import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Layout } from '@/components/Layout';
import { fetchDeposit, pollDepositUntilSettled } from '@/lib/deposits';
import { fetchMe } from '@/lib/auth';
import { useStore } from '@/lib/store';
import { Check, Clock, XCircle, Loader2 } from 'lucide-react';

export const Route = createFileRoute('/deposit/return')({
  validateSearch: (search: Record<string, unknown>) => ({
    status: String(search.status ?? 'pending'),
    deposit_id: search.deposit_id ? Number(search.deposit_id) : undefined,
  }),
  head: () => ({ meta: [{ title: 'Depósito — Rodolflip' }] }),
  component: DepositReturnPage,
});

function DepositReturnPage() {
  const { status, deposit_id: depositId } = Route.useSearch();
  const navigate = useNavigate();
  const { setBalance } = useStore();
  const [message, setMessage] = useState('Verificando tu pago…');
  const [depositStatus, setDepositStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!depositId || !Number.isFinite(depositId)) {
      setMessage('Depósito no encontrado');
      return;
    }

    let cancelPoll = () => {};

    const run = async () => {
      if (status === 'cancelled') {
        setDepositStatus('cancelled');
        setMessage('Pago cancelado');
        return;
      }

      const { promise, cancel } = pollDepositUntilSettled(depositId, {
        intervalMs: 3000,
        maxAttempts: status === 'success' ? 40 : 15,
      });
      cancelPoll = cancel;

      try {
        const deposit = await promise;
        setDepositStatus(deposit.status);

        if (deposit.status === 'paid') {
          const me = await fetchMe();
          if (me.authenticated && me.user) {
            setBalance(me.user.balance);
          }
          setMessage(`¡Depósito acreditado! +$${deposit.totalCredited.toFixed(2)}`);
        } else if (deposit.status === 'failed') {
          setMessage(deposit.failureReason || 'El pago falló');
        } else if (deposit.status === 'cancelled') {
          setMessage('Pago cancelado');
        } else {
          setMessage('Pago pendiente. Se acreditará automáticamente al confirmarse.');
        }
      } catch {
        try {
          const deposit = await fetchDeposit(depositId);
          setDepositStatus(deposit.status);
          setMessage(
            deposit.status === 'paid'
              ? `¡Depósito acreditado! +$${deposit.totalCredited.toFixed(2)}`
              : 'Pago pendiente'
          );
        } catch {
          setMessage('No se pudo verificar el depósito');
        }
      }
    };

    void run();
    return () => cancelPoll();
  }, [depositId, status, setBalance]);

  const icon =
    depositStatus === 'paid' ? (
      <Check className="h-10 w-10" style={{ color: 'var(--primary-foreground)' }} />
    ) : depositStatus === 'failed' || depositStatus === 'cancelled' ? (
      <XCircle className="h-10 w-10" style={{ color: 'var(--primary-foreground)' }} />
    ) : depositStatus === 'pending' ? (
      <Clock className="h-10 w-10" style={{ color: 'var(--primary-foreground)' }} />
    ) : (
      <Loader2 className="h-10 w-10 animate-spin" style={{ color: 'var(--primary-foreground)' }} />
    );

  return (
    <Layout>
      <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
        <div
          className="mb-6 flex h-20 w-20 items-center justify-center rounded-full"
          style={{ background: 'var(--gradient-cyan)' }}
        >
          {icon}
        </div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-widest">Depósito</h1>
        <p className="mt-3 text-muted-foreground">{message}</p>
        {depositId && (
          <p className="mt-1 text-xs text-muted-foreground">Referencia #{depositId}</p>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to="/profile"
            className="rounded-xl px-6 py-2 text-sm font-semibold"
            style={{ background: 'var(--gradient-cyan)', color: 'var(--primary-foreground)' }}
          >
            Ver historial
          </Link>
          <button
            type="button"
            onClick={() => navigate({ to: '/' })}
            className="rounded-xl border px-6 py-2 text-sm hover:bg-secondary"
            style={{ borderColor: 'var(--border)' }}
          >
            Volver al Upgrade
          </button>
        </div>
      </div>
    </Layout>
  );
}
