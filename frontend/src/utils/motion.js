// High-end Web3 "liquid premium" cubic-bezier curve
export const LIQUID_EASE = [0.16, 1, 0.3, 1];

export const pageEntranceVariants = {
  initial: (shouldReduceMotion) =>
    shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18 },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: LIQUID_EASE,
    },
  },
};
