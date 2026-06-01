import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Logo } from './Logo';
import { isStaffUser } from '@/lib/admin-access';
import { useStore } from '@/lib/store';
import { DepositModal } from './DepositModal';
import { useSiteStats } from '@/hooks/useSiteStats';
import { Volume2, VolumeX, User, Plus, Users, TrendingUp } from 'lucide-react';

function formatNum(n: number) {
  return n.toLocaleString('es-ES').replace(/,/g, ' ');
}

function SteamIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 0C5.6 0 .3 4.9 0 11.1l6.4 2.7a3.4 3.4 0 0 1 1.9-.6h.2L11.4 9v-.1a4.5 4.5 0 1 1 4.5 4.5h-.1l-4.1 3v.2a3.4 3.4 0 0 1-6.8.3L.3 14.8C1.7 20.1 6.4 24 12 24c6.6 0 12-5.4 12-12S18.6 0 12 0Zm-4.5 18.2-1.5-.6a2.6 2.6 0 0 0 1.4 1.5 2.6 2.6 0 1 0 2-4.8l1.6.6a3.9 3.9 0 0 1-3.5 6.8 3.9 3.9 0 0 1-3.6-3.4l3.6 1.5Zm8.4-4.7a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
    </svg>
  );
}

export function Header() {
  const { user, soundOn, toggleSound, isLoggedIn, authLoading, loginWithSteam } = useStore();
  const [depositOpen, setDepositOpen] = useState(false);
  const { onlineUsers: online, totalUpgrades: upgrades } = useSiteStats(8_000);
  return (
    <header className="sticky top-0 z-40 border-b"
      style={{ borderColor: 'var(--border)', background: 'oklch(0.16 0.05 240 / 96%)' }}>
      <div className="flex h-16 items-center justify-between px-6">
        <div className="flex items-center gap-8">
          <Link to="/"><Logo /></Link>
          <div className="hidden gap-6 text-sm md:flex">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Users className="h-4 w-4" style={{ color: 'var(--cyan)' }} />
              <div><div className="text-xs">En línea</div><div className="font-semibold text-foreground tabular-nums">{formatNum(online)}</div></div>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <TrendingUp className="h-4 w-4" style={{ color: 'var(--cyan)' }} />
              <div><div className="text-xs">Mejoras</div><div className="font-semibold text-foreground tabular-nums">{formatNum(upgrades)}</div></div>
            </div>
          </div>
        </div>
        <nav className="hidden gap-6 text-sm font-medium md:flex">
          <Link to="/" className="hover:text-[color:var(--cyan)] transition" activeProps={{ style: { color: 'var(--cyan)' } }}>Upgrade</Link>
          <Link to="/como-funciona" className="hover:text-[color:var(--cyan)] transition" activeProps={{ style: { color: 'var(--cyan)' } }}>Cómo funciona</Link>
          {isLoggedIn && isStaffUser(user) && (
            <Link to="/admin" className="hover:text-[color:var(--cyan)] transition" activeProps={{ style: { color: 'var(--cyan)' } }}>Admin</Link>
          )}
        </nav>
        <div className="flex items-center gap-3">
          <button onClick={toggleSound} aria-label="sonido"
            className="rounded-md p-2 hover:bg-secondary transition" title={soundOn ? 'Silenciar' : 'Activar sonido'}>
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          {isLoggedIn ? (
            <>
              <button onClick={() => setDepositOpen(true)}
                className="flex items-center gap-2 rounded-lg border px-3 py-1.5 transition hover:bg-secondary"
                style={{ borderColor: 'var(--cyan)', boxShadow: '0 0 12px oklch(0.78 0.18 220 / 30%)' }}>
                <span className="font-display text-sm font-bold">{user.balance.toFixed(2)}</span>
                <Plus className="h-4 w-4" style={{ color: 'var(--cyan)' }} />
              </button>
              <Link to="/profile" className="flex items-center gap-2 rounded-md border px-2 py-1.5 hover:bg-secondary transition"
                style={{ borderColor: 'var(--border)' }} aria-label="perfil">
                {user.avatar ? (
                  <img src={user.avatar} alt={user.name} className="h-6 w-6 rounded-full object-cover" />
                ) : (
                  <User className="h-4 w-4" />
                )}
                <span className="max-w-[120px] truncate text-xs font-semibold">{user.name}</span>
              </Link>
            </>
          ) : (
            <button onClick={loginWithSteam} disabled={authLoading}
              className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition hover:opacity-90"
              style={{ background: 'linear-gradient(135deg, oklch(0.35 0.05 240), oklch(0.45 0.08 230))',
                color: 'oklch(0.95 0.02 220)', boxShadow: '0 0 16px oklch(0.78 0.18 220 / 40%)' }}>
              <SteamIcon className="h-4 w-4" />
              Iniciar con Steam
            </button>
          )}
        </div>
      </div>
      <DepositModal open={depositOpen} onClose={() => setDepositOpen(false)} />
    </header>
  );
}