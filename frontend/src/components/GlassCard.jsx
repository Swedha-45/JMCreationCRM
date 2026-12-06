import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { LIQUID_EASE } from '../utils/motion';

/**
 * GlassCard
 * Dark Indigo (#1D1F5A) frosted glass panel with Sky Blue (#91D2F4) &
 * Soft Lavender (#CBA2EA) rim glow and buttery liquid hover lift.
 */
const GlassCard = ({
  children,
  className = '',
  interactive = true,
  onClick,
  style,
  whileHover,
  ...rest
}) => {
  const shouldReduceMotion = useReducedMotion();

  const defaultHover =
    !interactive || shouldReduceMotion
      ? {}
      : {
          y: -2,
          scale: 1.01,
          borderColor: 'rgba(145, 210, 244, 0.45)',
          boxShadow:
            '0 16px 40px -10px rgba(40, 104, 198, 0.28), 0 0 24px 0 rgba(203, 162, 234, 0.14), inset 0 1px 1px 0 rgba(145, 210, 244, 0.2)',
        };

  return (
    <motion.div
      onClick={onClick}
      style={style}
      whileHover={whileHover !== undefined ? whileHover : defaultHover}
      transition={{
        duration: 0.3,
        ease: LIQUID_EASE,
      }}
      className={`
        relative
        backdrop-blur-xl
        bg-gradient-to-br from-[#1D1F5A]/55 via-[#0A1C3D]/75 to-[#101C29]/80
        border border-[#91D2F4]/15
        rounded-2xl
        shadow-[inset_0_1px_1px_0_rgba(145,210,244,0.12),0_10px_34px_0_rgba(4,9,24,0.45)]
        transition-colors
        ${className}
      `}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

export default GlassCard;
