export function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 44 44" className="h-9 w-9" fill="none">
        <defs>
          <linearGradient id="upGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="oklch(0.55 0.2 250)" />
            <stop offset="55%" stopColor="oklch(0.78 0.18 220)" />
            <stop offset="100%" stopColor="oklch(0.95 0.18 200)" />
          </linearGradient>
          <linearGradient id="upStroke" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.98 0.12 200)" stopOpacity="0.95" />
            <stop offset="100%" stopColor="oklch(0.55 0.18 245)" stopOpacity="0.5" />
          </linearGradient>
          <filter id="upGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.2" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {/* Hex shield */}
        <path
          d="M22 2 L40 12 L40 32 L22 42 L4 32 L4 12 Z"
          fill="oklch(0.2 0.06 245)"
          stroke="url(#upStroke)"
          strokeWidth="1.3"
        />
        {/* Inner dashed accent */}
        <path
          d="M22 6 L36.5 14 L36.5 30 L22 38 L7.5 30 L7.5 14 Z"
          fill="none"
          stroke="oklch(0.78 0.18 220 / 30%)"
          strokeWidth="0.6"
          strokeDasharray="2 3"
        />
        {/* Upgrade arrow — stacked chevrons + shaft */}
        <g filter="url(#upGlow)">
          {/* top big chevron */}
          <path
            d="M22 9 L31 19 L26.5 19 L26.5 24 L17.5 24 L17.5 19 L13 19 Z"
            fill="url(#upGrad)"
          />
          {/* shaft */}
          <rect x="17.5" y="24" width="9" height="6" fill="url(#upGrad)" opacity="0.85" />
          {/* small chevron base */}
          <path
            d="M22 27 L30 35 L14 35 Z"
            fill="url(#upGrad)"
            opacity="0.55"
          />
        </g>
        {/* Spark dot */}
        <circle cx="22" cy="6.5" r="1.6" fill="oklch(0.98 0.15 200)" />
      </svg>
      <span className="font-display text-xl font-bold tracking-[0.18em] leading-none">
        <span className="text-foreground">RODOL</span>
        <span
          style={{
            background: 'linear-gradient(135deg, oklch(0.92 0.18 200), oklch(0.6 0.2 250))',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}
        >
          FLIP
        </span>
      </span>
    </div>
  );
}
