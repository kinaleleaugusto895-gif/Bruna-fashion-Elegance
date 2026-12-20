import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface WelcomeIntroProps {
  onEnter: () => void;
}

// Lightweight deterministic golden dust motes (pure CSS GPU transform/opacity)
const GOLD_MOTES: Array<{
  left: string;
  bottom: string;
  size: number;
  dur: string;
  delay: string;
}> = [
  { left: '12%', bottom: '18%', size: 3, dur: '7.5s', delay: '0s' },
  { left: '22%', bottom: '10%', size: 2, dur: '8.8s', delay: '1.4s' },
  { left: '34%', bottom: '22%', size: 4, dur: '6.8s', delay: '0.6s' },
  { left: '46%', bottom: '12%', size: 2, dur: '9.2s', delay: '2.1s' },
  { left: '58%', bottom: '20%', size: 3, dur: '7.2s', delay: '0.9s' },
  { left: '68%', bottom: '8%', size: 2.5, dur: '8.4s', delay: '1.8s' },
  { left: '78%', bottom: '24%', size: 4, dur: '7.8s', delay: '0.3s' },
  { left: '88%', bottom: '14%', size: 2.5, dur: '9.0s', delay: '2.5s' },
  { left: '18%', bottom: '45%', size: 2, dur: '8.2s', delay: '3.1s' },
  { left: '82%', bottom: '42%', size: 2.5, dur: '7.6s', delay: '2.8s' },
  { left: '40%', bottom: '36%', size: 2, dur: '8.6s', delay: '3.6s' },
  { left: '62%', bottom: '38%', size: 3, dur: '7.4s', delay: '1.2s' },
];

export const WelcomeIntro: React.FC<WelcomeIntroProps> = ({ onEnter }) => {
  const [phase, setPhase] = useState<'idle' | 'parting'>('idle');
  const leaving = phase === 'parting';

  const handleEnter = useCallback(() => {
    if (phase === 'parting') return;
    setPhase('parting');
    window.setTimeout(() => {
      onEnter();
    }, 1250);
  }, [phase, onEnter]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleEnter();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleEnter]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Boas-vindas à Boutique Bruna Fashion"
      className={`fixed inset-0 z-[100] h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-center transition-opacity duration-500 ${
        leaving ? 'pointer-events-none' : ''
      }`}
    >
      {/* Split pleated velvet atelier curtains with double champagne-gold hems */}
      <div
        aria-hidden="true"
        className={`curtain-panel-left absolute inset-y-0 left-0 w-[50.6%] transition-transform duration-[1100ms] delay-150 ease-[cubic-bezier(0.77,0,0.175,1)] will-change-transform ${
          leaving ? '-translate-x-[102%] -skew-x-2' : 'translate-x-0 skew-x-0'
        }`}
      >
        {/* Warm champagne velvet sheen approaching the center edge */}
        <div className="curtain-sheen-left absolute inset-0" />
        {/* Delicate deep top valance shadow */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/75 via-black/30 to-transparent" />
        {/* Subtle bottom velvet drape weight shadow */}
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
        {/* Inner double gold embroidered curtain hem */}
        <span className="absolute inset-y-0 right-0 w-[3px] bg-gradient-to-b from-[#9E7735] via-[#F5E1AE] to-[#9E7735] shadow-[0_0_16px_rgba(231,203,143,0.7)]" />
        <span className="absolute inset-y-0 right-2.5 w-px bg-[#D4AF6A]/45" />
      </div>

      <div
        aria-hidden="true"
        className={`curtain-panel-right absolute inset-y-0 right-0 w-[50.6%] transition-transform duration-[1100ms] delay-150 ease-[cubic-bezier(0.77,0,0.175,1)] will-change-transform ${
          leaving ? 'translate-x-[102%] skew-x-2' : 'translate-x-0 skew-x-0'
        }`}
      >
        <div className="curtain-sheen-right absolute inset-0" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/75 via-black/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
        <span className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-[#9E7735] via-[#F5E1AE] to-[#9E7735] shadow-[0_0_16px_rgba(231,203,143,0.7)]" />
        <span className="absolute inset-y-0 left-2.5 w-px bg-[#D4AF6A]/45" />
      </div>

      {/* Overhead luxury gold curtain rod bar */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-1.5 sm:h-2 bg-gradient-to-r from-[#5C441D] via-[#F2DCA8] to-[#5C441D] shadow-[0_4px_18px_rgba(0,0,0,0.85)] transition-opacity duration-500 delay-700 ${
          leaving ? 'opacity-0' : 'opacity-100'
        }`}
      />

      {/* Dramatic warm champagne light burst down the parting seam */}
      {leaving && (
        <div
          aria-hidden="true"
          className="intro-seam-flash pointer-events-none absolute inset-y-0 left-1/2 w-24 bg-[linear-gradient(90deg,transparent_0%,rgba(242,220,168,0.55)_50%,transparent_100%)]"
        />
      )}

      {/* Ambient sweeping champagne silk ribbon */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300 ${
          leaving ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="intro-silk absolute -top-1/2 left-1/4 w-[42%] h-[200%] bg-[linear-gradient(90deg,transparent_0%,rgba(212,175,106,0.14)_48%,rgba(242,220,168,0.22)_50%,rgba(212,175,106,0.12)_52%,transparent_100%)]" />
        <div className="absolute -bottom-32 -left-32 w-80 h-80 sm:w-[460px] sm:h-[460px] rounded-full bg-[radial-gradient(circle,rgba(158,42,92,0.20)_0%,transparent_70%)]" />
        <div className="absolute -top-32 -right-32 w-80 h-80 sm:w-[460px] sm:h-[460px] rounded-full bg-[radial-gradient(circle,rgba(212,175,106,0.14)_0%,transparent_70%)]" />
      </div>

      {/* Delicate floating golden dust motes */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300 ${
          leaving ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {GOLD_MOTES.map((m, idx) => (
          <span
            key={idx}
            className="intro-mote absolute rounded-full bg-[#F2DCA8] shadow-[0_0_8px_rgba(231,203,143,0.9)]"
            style={
              {
                left: m.left,
                bottom: m.bottom,
                width: `${m.size}px`,
                height: `${m.size}px`,
                '--mote-dur': m.dur,
                '--mote-delay': m.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Minimalist luxury atelier hairline corner frame */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-3 sm:inset-5 md:inset-7 transition-opacity duration-300 ${
          leaving ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="absolute inset-0 border border-[#D4AF6A]/15" />
        <span className="absolute -top-px -left-px w-6 h-6 sm:w-9 sm:h-9 border-t-2 border-l-2 border-[#D4AF6A]/70" />
        <span className="absolute -top-px -right-px w-6 h-6 sm:w-9 sm:h-9 border-t-2 border-r-2 border-[#D4AF6A]/70" />
        <span className="absolute -bottom-px -left-px w-6 h-6 sm:w-9 sm:h-9 border-b-2 border-l-2 border-[#D4AF6A]/70" />
        <span className="absolute -bottom-px -right-px w-6 h-6 sm:w-9 sm:h-9 border-b-2 border-r-2 border-[#D4AF6A]/70" />
      </div>

      {/* Main Centered Couture Content */}
      <div
        className={`relative z-10 w-full max-w-3xl mx-auto px-6 sm:px-10 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] landscape:py-4 flex flex-col items-center text-center transition-all duration-500 ease-in-out ${
          leaving ? 'opacity-0 scale-105' : 'opacity-100 scale-100'
        }`}
      >
        {/* Top subtle location eyebrow */}
        <div className="flex items-center gap-3 text-[10px] sm:text-[11px] tracking-[0.32em] text-[#E7CB8F]/85 uppercase mb-5 sm:mb-7 landscape:mb-2.5 intro-reveal-1">
          <span className="h-px w-6 sm:w-12 bg-gradient-to-r from-transparent to-[#D4AF6A]/80 origin-right intro-line-expand" aria-hidden="true" />
          <span>Talatona · Luanda</span>
          <span className="h-px w-6 sm:w-12 bg-gradient-to-l from-transparent to-[#D4AF6A]/80 origin-left intro-line-expand" aria-hidden="true" />
        </div>

        {/* Animated Haute-Couture Circular Medallion Crest */}
        <div className="relative w-36 h-36 sm:w-44 sm:h-44 md:w-48 md:h-48 landscape:w-28 landscape:h-28 flex items-center justify-center mb-6 sm:mb-8 landscape:mb-3 intro-crest-in">
          {/* Breathing warm halo */}
          <div
            aria-hidden="true"
            className="intro-halo absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(212,175,106,0.34)_0%,rgba(212,175,106,0.08)_52%,transparent_75%)]"
          />

          {/* Outer slow-rotating fine compass arc */}
          <svg
            viewBox="0 0 220 220"
            fill="none"
            className="intro-spin-slow absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <circle
              cx="110"
              cy="110"
              r="104"
              stroke="#D4AF6A"
              strokeOpacity="0.32"
              strokeWidth="0.8"
              strokeDasharray="3 7"
            />
            <circle cx="110" cy="6" r="2.2" fill="#F2DCA8" />
            <circle cx="110" cy="214" r="2.2" fill="#D4AF6A" fillOpacity="0.7" />
          </svg>

          {/* Counter-rotating segmented gold ring */}
          <svg
            viewBox="0 0 220 220"
            fill="none"
            className="intro-spin-reverse absolute inset-2.5 w-[calc(100%-20px)] h-[calc(100%-20px)]"
            aria-hidden="true"
          >
            <circle
              cx="110"
              cy="110"
              r="98"
              stroke="url(#introRingGrad)"
              strokeWidth="1.2"
              strokeDasharray="110 42 30 42"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="introRingGrad" x1="0" y1="0" x2="220" y2="220" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F5E1AE" stopOpacity="0.9" />
                <stop offset="50%" stopColor="#D4AF6A" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#B88C46" stopOpacity="0.85" />
              </linearGradient>
            </defs>
          </svg>

          {/* Self-drawing golden medallion border */}
          <svg
            viewBox="0 0 220 220"
            fill="none"
            className="absolute inset-4 w-[calc(100%-32px)] h-[calc(100%-32px)] -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="110"
              cy="110"
              r="96"
              stroke="#E7CB8F"
              strokeWidth="1.4"
              strokeOpacity="0.85"
              className="intro-draw-ring"
            />
          </svg>

          {/* Dark velvet interior disc */}
          <div className="absolute inset-5 sm:inset-6 rounded-full bg-[radial-gradient(circle_at_35%_28%,#1A140E_0%,#0B0907_70%,#050403_100%)] border border-[#D4AF6A]/35 shadow-[inset_0_0_24px_rgba(212,175,106,0.14)] flex items-center justify-center">
            {/* Official Stylized Boutique Bruna Silhouette */}
            <svg
              viewBox="0 0 48 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-12 h-16 sm:w-16 sm:h-20 md:w-[70px] md:h-[92px] landscape:w-10 landscape:h-14 drop-shadow-[0_4px_16px_rgba(212,175,106,0.38)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="introBrunaGold" x1="0" y1="0" x2="48" y2="64" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFF2CE" />
                  <stop offset="45%" stopColor="#DFB974" />
                  <stop offset="100%" stopColor="#9E7735" />
                </linearGradient>
              </defs>
              <path d="M12 18C14 10 28 7 37 12C33 17 20 20 12 18Z" fill="url(#introBrunaGold)" />
              <ellipse cx="26" cy="12" rx="8" ry="4" fill="#080706" fillOpacity="0.28" />
              <path
                d="M20 18C19 22 18 25 20 28C21.5 30 23 30 24.5 32C25 33 24 35 22 36C27 36 30 33 30 28C30 23 28 19 25 18Z"
                fill="url(#introBrunaGold)"
              />
              <path
                d="M21 36C16 39 14 44 17 49C19 52 18 57 14 61C20 62 29 61 33 56C29 53 27 48 29 44C31 40 28 36 21 36Z"
                fill="url(#introBrunaGold)"
              />
            </svg>
          </div>
        </div>

        {/* Welcome Message */}
        <div className="space-y-2.5 sm:space-y-3.5 landscape:space-y-1.5">
          <p className="text-[11px] sm:text-xs md:text-sm tracking-[0.28em] text-[#F5EFE6]/80 uppercase intro-reveal-1">
            Seja bem-vinda à
          </p>

          <h1 className="font-display italic text-[36px] min-[380px]:text-[42px] sm:text-6xl md:text-[68px] lg:text-[78px] font-semibold leading-[0.98] tracking-wide intro-gold-shimmer intro-reveal-2">
            Boutique Bruna Fashion
          </h1>

          {/* Signature with ornamental flourish */}
          <div className="flex items-center justify-center gap-3 sm:gap-4 pt-1 intro-reveal-3">
            <span className="h-px w-8 sm:w-16 bg-gradient-to-r from-transparent to-[#D4AF6A]/85 origin-right intro-line-expand" aria-hidden="true" />
            <span className="font-sans text-[11px] sm:text-xs md:text-[13px] font-semibold tracking-[0.38em] text-[#E7CB8F] uppercase">
              Fashion Elegance
            </span>
            <span className="h-px w-8 sm:w-16 bg-gradient-to-l from-transparent to-[#D4AF6A]/85 origin-left intro-line-expand" aria-hidden="true" />
          </div>

          <p className="text-xs sm:text-sm text-[#C8BDA9]/80 tracking-[0.12em] pt-0.5 landscape:hidden intro-reveal-3">
            Elegância · Exclusividade · Estilo
          </p>
        </div>

        {/* Primary CTA Button with animated specular light sweep */}
        <div className="mt-7 sm:mt-9 landscape:mt-4 intro-reveal-4">
          <button
            type="button"
            onClick={handleEnter}
            className="group relative overflow-hidden gold-btn-gradient intro-btn-sweep min-h-[50px] px-9 sm:px-11 py-3.5 rounded-full text-xs sm:text-sm font-bold tracking-[0.22em] uppercase inline-flex items-center justify-center gap-3 shadow-[0_12px_36px_rgba(212,175,106,0.3)] cursor-pointer transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2DCA8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080706]"
          >
            <span className="relative z-10">Entrar na Loja</span>
            <ArrowRight
              className="relative z-10 w-4 h-4 transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </div>
  );
};
