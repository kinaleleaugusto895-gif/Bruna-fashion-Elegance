import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2.5 text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF6A] rounded-sm shrink-0"
      aria-label="Boutique Bruna Fashion — Ir para o início"
    >
      {/* Stylized gold fashion silhouette inspired by the reference logo */}
      <svg
        viewBox="0 0 48 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={compact ? 'w-7 h-9 shrink-0' : 'w-7 h-9 sm:w-8 sm:h-11 md:w-9 md:h-12 shrink-0'}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="brunaGold" x1="0" y1="0" x2="48" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F2DCA8" />
            <stop offset="50%" stopColor="#D4AF6A" />
            <stop offset="100%" stopColor="#9E7735" />
          </linearGradient>
        </defs>
        {/* Brim hat */}
        <path
          d="M12 18C14 10 28 7 37 12C33 17 20 20 12 18Z"
          fill="url(#brunaGold)"
        />
        <ellipse cx="26" cy="12" rx="8" ry="4" fill="#080706" fillOpacity="0.25" />
        {/* Profile head & neck */}
        <path
          d="M20 18C19 22 18 25 20 28C21.5 30 23 30 24.5 32C25 33 24 35 22 36C27 36 30 33 30 28C30 23 28 19 25 18Z"
          fill="url(#brunaGold)"
        />
        {/* Flowing evening gown silhouette */}
        <path
          d="M21 36C16 39 14 44 17 49C19 52 18 57 14 61C20 62 29 61 33 56C29 53 27 48 29 44C31 40 28 36 21 36Z"
          fill="url(#brunaGold)"
        />
      </svg>

      <div className="flex flex-col leading-none min-w-0">
        <span
          className={`font-display italic font-semibold tracking-wide gold-text-gradient whitespace-nowrap ${
            compact ? 'text-xl' : 'text-[19px] min-[380px]:text-[22px] sm:text-[24px] md:text-[26px]'
          }`}
        >
          Boutique Bruna
        </span>
        <span
          className={`font-sans font-semibold text-[#E7CB8F] whitespace-nowrap mt-0.5 ${
            compact
              ? 'text-[8px] tracking-[0.2em]'
              : 'text-[7.5px] min-[380px]:text-[8.5px] sm:text-[9.5px] tracking-[0.18em] sm:tracking-[0.22em]'
          }`}
        >
          FASHION ELEGANCE
        </span>
        {!compact && (
          <svg
            viewBox="0 0 120 10"
            className="hidden sm:block w-28 h-2.5 mt-0.5 text-[#D4AF6A]/70"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2 5H44C49 5 52 1.5 56 5C58 6.8 60 8.2 60 8.2C60 8.2 62 6.8 64 5C68 1.5 71 5 76 5H118"
              stroke="currentColor"
              strokeWidth="0.9"
            />
            <circle cx="60" cy="3" r="1.4" fill="currentColor" />
          </svg>
        )}
      </div>
    </button>
  );
};
