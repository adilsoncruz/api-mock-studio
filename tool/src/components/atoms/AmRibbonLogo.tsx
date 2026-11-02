import React from 'react';

export type LogoVariant = 'dark' | 'positive' | 'white' | 'black';

interface AmRibbonLogoProps {
  variant?: LogoVariant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  showTagline?: boolean;
  showDivider?: boolean;
  className?: string;
}

export const AmRibbonLogo: React.FC<AmRibbonLogoProps> = ({
  variant = 'dark',
  size = 'md',
  showWordmark = true,
  showTagline = false,
  showDivider = false,
  className = '',
}) => {
  const iconDimensions = {
    sm: 38,
    md: 46,
    lg: 58,
    xl: 78,
  }[size];

  const uid = React.useId().replace(/:/g, '');

  const isMonochromeWhite = variant === 'white';
  const isMonochromeBlack = variant === 'black';
  const isPositiveLight = variant === 'positive';

  const apiMockTextColor = isMonochromeWhite
    ? '#FFFFFF'
    : isMonochromeBlack
    ? '#0B0E13'
    : isPositiveLight
    ? '#0B0E13'
    : '#E8EDF2';

  const studioTextColor = isMonochromeWhite
    ? '#FFFFFF'
    : isMonochromeBlack
    ? '#0B0E13'
    : '#FF7A00';

  const dividerColor = isMonochromeWhite
    ? 'rgba(255,255,255,0.28)'
    : isMonochromeBlack
    ? 'rgba(11,14,19,0.25)'
    : isPositiveLight
    ? '#CBD5E1'
    : '#2A3440';

  return (
    <div className={`inline-flex flex-col ${className}`}>
      <div className="inline-flex items-center gap-2.5">
        {/* AM Ribbon Mark — Geometric 3D Isometric Ribbon */}
        <svg
          width={iconDimensions}
          height={iconDimensions}
          viewBox="12 8 96 102"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0 select-none"
          aria-label="AM Ribbon Mark"
        >
          <defs>
            {/* Top Orange Cap Gradient */}
            <linearGradient id={`am-orange-top-${uid}`} x1="20" y1="12" x2="104" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={isMonochromeWhite ? '#FFFFFF' : isMonochromeBlack ? '#151B23' : '#FFAA4C'} />
              <stop offset="55%" stopColor={isMonochromeWhite ? '#E8EDF2' : isMonochromeBlack ? '#0B0E13' : '#FF7A00'} />
              <stop offset="100%" stopColor={isMonochromeWhite ? '#CBD5E1' : isMonochromeBlack ? '#0B0E13' : '#E05E00'} />
            </linearGradient>

            {/* Right Orange Diagonal & Pillar Gradient */}
            <linearGradient id={`am-orange-right-${uid}`} x1="58" y1="42" x2="104" y2="106" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={isMonochromeWhite ? '#FFFFFF' : isMonochromeBlack ? '#1C2530' : '#FF9F3D'} />
              <stop offset="50%" stopColor={isMonochromeWhite ? '#E2E8F0' : isMonochromeBlack ? '#0B0E13' : '#FF7A00'} />
              <stop offset="100%" stopColor={isMonochromeWhite ? '#94A3B8' : isMonochromeBlack ? '#0B0E13' : '#C84B00'} />
            </linearGradient>

            {/* Left Metallic Silver Pillar Gradient */}
            <linearGradient id={`am-silver-left-${uid}`} x1="16" y1="36" x2="44" y2="108" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={isMonochromeWhite ? '#FFFFFF' : isMonochromeBlack ? '#2A3440' : '#F1F5F9'} />
              <stop offset="55%" stopColor={isMonochromeWhite ? '#CBD5E1' : isMonochromeBlack ? '#151B23' : '#94A0AE'} />
              <stop offset="100%" stopColor={isMonochromeWhite ? '#94A3B8' : isMonochromeBlack ? '#0B0E13' : '#64748B'} />
            </linearGradient>

            {/* Center Metallic Crossbar Gradient */}
            <linearGradient id={`am-silver-cross-${uid}`} x1="16" y1="38" x2="72" y2="82" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={isMonochromeWhite ? '#FFFFFF' : isMonochromeBlack ? '#1C2530' : '#FFFFFF'} />
              <stop offset="65%" stopColor={isMonochromeWhite ? '#E2E8F0' : isMonochromeBlack ? '#0B0E13' : '#CBD5E1'} />
              <stop offset="100%" stopColor={isMonochromeWhite ? '#94A3B8' : isMonochromeBlack ? '#0B0E13' : '#64748B'} />
            </linearGradient>
          </defs>

          {/* Back Inner Shadow Fold */}
          <polygon
            points="40,56 60,44 60,74 40,86"
            fill={isMonochromeWhite ? 'rgba(255,255,255,0.35)' : isMonochromeBlack ? '#0B0E13' : '#151B23'}
          />

          {/* Left Vertical Silver Pillar */}
          <polygon
            points="16,38 40,52 40,106 16,92"
            fill={`url(#am-silver-left-${uid})`}
          />

          {/* Top Isometric Roof Ribbon (Signal Orange) */}
          <polygon
            points="16,38 60,12 104,38 82,51 60,38 38,51"
            fill={`url(#am-orange-top-${uid})`}
          />

          {/* Left-to-Center Isometric Silver Crossbar */}
          <polygon
            points="16,38 38,51 74,72 52,85 16,64"
            fill={`url(#am-silver-cross-${uid})`}
          />

          {/* Right Vertical Pillar (Deep Signal Orange) */}
          <polygon
            points="80,52 104,38 104,92 80,106"
            fill={`url(#am-orange-right-${uid})`}
          />

          {/* Right-to-Center Folded Ribbon (Bright Signal Orange / Amber) */}
          <polygon
            points="104,38 104,64 68,85 48,73 82,51"
            fill={`url(#am-orange-top-${uid})`}
          />
        </svg>

        {showWordmark && (
          <>
            {showDivider && (
              <div
                className="w-[1px] self-stretch my-1"
                style={{ backgroundColor: dividerColor }}
              />
            )}
            <div className="flex flex-col justify-center leading-none select-none">
              <span
                className={`font-extrabold tracking-tight ${
                  size === 'xl'
                    ? 'text-[32px] leading-[1.04]'
                    : size === 'lg'
                    ? 'text-[24px] leading-[1.05]'
                    : size === 'md'
                    ? 'text-[19px] leading-[1.06]'
                    : 'text-[16px] leading-[1.06]'
                }`}
                style={{ color: apiMockTextColor }}
              >
                API Mock
              </span>
              <span
                className={`font-extrabold tracking-tight inline-flex items-start ${
                  size === 'xl'
                    ? 'text-[32px] leading-[1.04]'
                    : size === 'lg'
                    ? 'text-[24px] leading-[1.05]'
                    : size === 'md'
                    ? 'text-[19px] leading-[1.06]'
                    : 'text-[16px] leading-[1.06]'
                }`}
                style={{ color: studioTextColor }}
              >
                Studio
                <sup className="text-[10px] font-bold ml-0.5 top-0.5">®</sup>
              </span>
            </div>
          </>
        )}
      </div>

      {showTagline && (
        <span className="mt-2 text-[10px] font-medium uppercase tracking-[0.26em] text-[#94A0AE]">
          API MOCKING &amp; TEST SCENARIOS
        </span>
      )}
    </div>
  );
};
