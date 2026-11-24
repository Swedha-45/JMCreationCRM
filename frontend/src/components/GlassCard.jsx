import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { LIQUID_EASE } from '../utils/motion';

/**
 * GlassCard
 * High-end frosted glass widget container with Web3 liquid glow,
 * white/10% border, rounded-2xl, inner shadow, and responsive hover lift.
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

  const defaultHover = !interactive || shouldReduceMotion
    ? {}
    : {
        y: -2,
        scale: 1.01,
        borderColor: 'rgba(14, 165, 233, 0.45)',
        boxShadow:
          '0 14px 35px -8px rgba(14, 165, 233, 0.18), 0 0 20px 0 rgba(14, 165, 233, 0.12), inset 0 1px 1px 0 rgba(255, 255, 255, 0.15)',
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
        bg-surface/65
        border border-white/10
        rounded-2xl
        shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.08),0_8px_32px_0_rgba(0,0,0,0.32)]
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
