import React from 'react';

/**
 * PremiumBackground
 * Fixed, full-screen liquid background with top-center radial glow and
 * purely CSS stepped vertical light bars along the left and right flanks.
 */
const PremiumBackground = () => {
  // 5 stepped vertical heights stepping down toward the center
  const steppedHeights = ['520px', '420px', '320px', '230px', '140px'];

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 overflow-hidden pointer-events-none z-0 select-none"
    >
      {/* 1. Soft Radial Gradient Glow at Top Center */}
      <div
        className="absolute -top-36 left-1/2 -translate-x-1/2 w-[600px] md:w-[900px] lg:w-[1200px] h-[360px] md:h-[480px] rounded-full bg-primary/10 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at 50% 25%, rgba(14, 165, 233, 0.12) 0%, rgba(14, 165, 233, 0.03) 55%, transparent 75%)',
        }}
      />

      {/* 2. Left Stepped Light Bars (stepping down toward the center) */}
      <div className="absolute top-0 left-0 flex items-start gap-2.5 sm:gap-4 pl-3 sm:pl-8">
        {steppedHeights.map((h, i) => (
          <div
            key={`left-light-bar-${i}`}
            className="w-[1.5px] sm:w-[2px] rounded-full bg-gradient-to-b from-primary/20 via-primary/5 to-transparent shadow-[0_0_12px_rgba(14,165,233,0.12)] transition-all duration-700"
            style={{ height: h }}
          />
        ))}
      </div>

      {/* 3. Right Stepped Light Bars (stepping down toward the center) */}
      <div className="absolute top-0 right-0 flex items-start gap-2.5 sm:gap-4 pr-3 sm:pr-8 flex-row-reverse">
        {steppedHeights.map((h, i) => (
          <div
            key={`right-light-bar-${i}`}
            className="w-[1.5px] sm:w-[2px] rounded-full bg-gradient-to-b from-primary/20 via-primary/5 to-transparent shadow-[0_0_12px_rgba(14,165,233,0.12)] transition-all duration-700"
            style={{ height: h }}
          />
        ))}
      </div>

      {/* 4. Subtle ambient bottom vignette */}
      <div className="absolute bottom-0 inset-x-0 h-40 bg-gradient-to-t from-background/80 to-transparent" />
    </div>
  );
};

export default React.memo(PremiumBackground);
