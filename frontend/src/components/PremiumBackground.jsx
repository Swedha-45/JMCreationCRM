import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

/**
 * PremiumBackground
 * Dynamic, non-static Deep Navy & Midnight Blue atmospheric canvas with
 * slow drifting Royal Blue, Deep Violet, Sky Blue, and Soft Lavender aurora waves.
 */
const PremiumBackground = () => {
  const shouldReduceMotion = useReducedMotion();
  const steppedHeights = ['480px', '380px', '290px', '200px', '120px'];

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 overflow-hidden pointer-events-none z-0 select-none bg-[#101C29]"
    >
      {/* 1. Base Deep Navy -> Midnight Blue Gradient Canvas */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(10, 28, 61, 0.95) 0%, #101C29 65%, #091322 100%)',
        }}
      />

      {/* 2. Drifting Deep Violet & Royal Blue Top Aurora */}
      <motion.div
        animate={
          shouldReduceMotion
            ? {}
            : {
                x: [-25, 25, -25],
                y: [-10, 14, -10],
                scale: [1, 1.07, 1],
              }
        }
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-44 left-1/2 -translate-x-1/2 w-[700px] md:w-[1100px] h-[440px] rounded-full blur-[130px]"
        style={{
          background:
            'radial-gradient(circle at 45% 40%, rgba(40, 104, 198, 0.24) 0%, rgba(63, 51, 129, 0.22) 45%, transparent 75%)',
        }}
      />

      {/* 3. Ambient Soft Lavender Orb (Bottom-Right) */}
      <motion.div
        animate={
          shouldReduceMotion
            ? {}
            : {
                x: [0, -30, 0],
                y: [0, -24, 0],
                opacity: [0.35, 0.6, 0.35],
              }
        }
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-32 -right-24 w-[520px] h-[520px] rounded-full blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, rgba(203, 162, 234, 0.18) 0%, rgba(63, 51, 129, 0.2) 50%, transparent 75%)',
        }}
      />

      {/* 4. Ambient Sky Blue Glow (Bottom-Left) */}
      <motion.div
        animate={
          shouldReduceMotion
            ? {}
            : {
                x: [0, 26, 0],
                y: [0, 18, 0],
                opacity: [0.3, 0.55, 0.3],
              }
        }
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-36 left-20 w-[480px] h-[420px] rounded-full blur-[135px]"
        style={{
          background:
            'radial-gradient(circle, rgba(145, 210, 244, 0.14) 0%, rgba(40, 104, 198, 0.16) 50%, transparent 75%)',
        }}
      />

      {/* 5. Left Stepped Vertical Light Bars */}
      <div className="absolute top-0 left-0 flex items-start gap-2.5 sm:gap-4 pl-3 sm:pl-8 opacity-75">
        {steppedHeights.map((h, i) => (
          <div
            key={`left-light-bar-${i}`}
            className="w-[1.5px] rounded-full bg-gradient-to-b from-[#91D2F4]/25 via-[#2868C6]/10 to-transparent shadow-[0_0_12px_rgba(145,210,244,0.16)]"
            style={{ height: h }}
          />
        ))}
      </div>

      {/* 6. Right Stepped Vertical Light Bars */}
      <div className="absolute top-0 right-0 flex items-start gap-2.5 sm:gap-4 pr-3 sm:pr-8 flex-row-reverse opacity-75">
        {steppedHeights.map((h, i) => (
          <div
            key={`right-light-bar-${i}`}
            className="w-[1.5px] rounded-full bg-gradient-to-b from-[#CBA2EA]/25 via-[#3F3381]/12 to-transparent shadow-[0_0_12px_rgba(203,162,234,0.16)]"
            style={{ height: h }}
          />
        ))}
      </div>

      {/* 7. Subtle Sweeping Horizon Wave Curve */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        className="absolute bottom-0 inset-x-0 w-full h-44 opacity-45 animate-wave-glow"
      >
        <defs>
          <linearGradient id="bgWaveGrad1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#91D2F4" stopOpacity="0.05" />
            <stop offset="38%" stopColor="#2868C6" stopOpacity="0.45" />
            <stop offset="70%" stopColor="#CBA2EA" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#3F3381" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <path
          d="M0,180 C320,105 560,210 920,135 C1180,82 1340,145 1440,115 L1440,240 L0,240 Z"
          fill="rgba(29, 31, 90, 0.22)"
        />
        <path
          d="M0,180 C320,105 560,210 920,135 C1180,82 1340,145 1440,115"
          fill="none"
          stroke="url(#bgWaveGrad1)"
          strokeWidth="1.75"
        />
      </svg>
    </div>
  );
};

export default React.memo(PremiumBackground);
