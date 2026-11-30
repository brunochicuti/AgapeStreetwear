import Image from "next/image";

export default function Loading() {
  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center gap-7 bg-[#080808] text-white"
      role="status"
      aria-label="Carregando a Agape Streetwear"
    >
      <div className="rounded-2xl bg-white p-2 shadow-[0_0_35px_rgba(255,255,255,0.08)]">
        <Image
          src="/logo_agape.png"
          alt="Agape Streetwear"
          width={116}
          height={104}
          priority
          className="object-contain"
        />
      </div>

      <div className="relative flex h-32 w-32 items-center justify-center">
        <svg
          viewBox="0 0 160 160"
          className="h-full w-full animate-[loader-rotate_2.5s_linear_infinite]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="agape-loader-gradient">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="55%" stopColor="#dc2626" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>

          <circle
            cx="80"
            cy="80"
            r="64"
            fill="none"
            stroke="#292929"
            strokeWidth="5"
          />

          <circle
            cx="80"
            cy="80"
            r="64"
            fill="none"
            stroke="url(#agape-loader-gradient)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray="180 230"
            className="animate-[loader-dash_2s_ease-in-out_infinite]"
          />

          <circle
            cx="80"
            cy="80"
            r="49"
            fill="none"
            stroke="#dc2626"
            strokeWidth="2"
            strokeDasharray="3 10"
            opacity="0.5"
          />
        </svg>

        <div className="absolute h-2 w-2 animate-pulse rounded-full bg-red-500 shadow-[0_0_18px_5px_rgba(239,68,68,0.45)]" />
      </div>

      <div className="flex flex-col items-center gap-2">
        <p className="text-xs font-semibold tracking-[0.32em] text-white">
          AGAPE STREETWEAR
        </p>

        <p className="text-[10px] tracking-[0.25em] text-neutral-500">
          PREPARANDO SUA EXPERIÊNCIA
        </p>
      </div>

      <style>{`
        @keyframes loader-rotate {
          to { transform: rotate(360deg); }
        }

        @keyframes loader-dash {
          0% { stroke-dashoffset: 0; }
          50% { stroke-dashoffset: -120; }
          100% { stroke-dashoffset: -410; }
        }

        @media (prefers-reduced-motion: reduce) {
          svg, .animate-pulse {
            animation: none !important;
          }
        }
      `}</style>
    </main>
  );
}
