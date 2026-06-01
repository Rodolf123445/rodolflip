import type { ReactNode } from 'react';
import { Header } from './Header';
import { LiveDropsSidebar } from './LiveDropsSidebar';
import { SitePresence } from './SitePresence';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SitePresence />
      <Header />
      <div className="flex flex-1 items-stretch">
        <LiveDropsSidebar />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <footer className="mt-auto border-t px-6 py-6" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="font-display">RODOLFLIP © 2026</div>
          <div className="flex gap-6">
            <a href="#" className="hover:text-foreground">Soporte</a>
            <a href="#" className="hover:text-foreground">Cooperación</a>
            <a href="#" className="hover:text-foreground">Términos</a>
          </div>
        </div>
      </footer>
    </div>
  );
}