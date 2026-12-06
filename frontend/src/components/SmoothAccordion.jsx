import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { LIQUID_EASE } from '../utils/motion';

/**
 * SmoothAccordion
 * Reusable accordion with buttery Web3 motion.
 * - Only 1 item open at a time.
 * - Smooth slide-down and fade-in (height: auto, opacity: 1).
 * - Full prefers-reduced-motion compliance.
 * - Uses ease: [0.16, 1, 0.3, 1].
 */
const SmoothAccordion = ({
  items = [],
  defaultOpenId = null,
  className = '',
  itemClassName = '',
}) => {
  const [openId, setOpenId] = useState(defaultOpenId);
  const shouldReduceMotion = useReducedMotion();

  const handleToggle = (id) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  if (!items || items.length === 0) return null;

  return (
    <div className={`space-y-3 ${className}`}>
      {items.map((item, index) => {
        const itemId = item.id !== undefined ? item.id : index;
        const isOpen = openId === itemId;

        return (
          <div
            key={itemId}
            className={`
              rounded-xl
              border border-[#91D2F4]/12
              bg-[#1D1F5A]/30
              backdrop-blur-md
              transition-colors duration-200
              ${isOpen ? 'border-[#91D2F4]/40 bg-[#1D1F5A]/55 shadow-[0_0_24px_rgba(40,104,198,0.18)]' : 'hover:border-[#CBA2EA]/25 hover:bg-[#1D1F5A]/45'}
              ${itemClassName}
            `}
          >
            {/* Accordion Trigger Header */}
            <button
              type="button"
              onClick={() => handleToggle(itemId)}
              className="w-full flex items-center justify-between p-4 text-left focus:outline-none select-none cursor-pointer group"
              aria-expanded={isOpen}
            >
              <div className="flex items-center gap-3.5 min-w-0 pr-3">
                {item.icon && (
                  <div className="w-9 h-9 rounded-lg bg-background/80 border border-white/5 flex items-center justify-center shrink-0 text-primary group-hover:scale-105 transition-transform duration-300">
                    {item.icon}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {item.title}
                  </div>
                  {item.subtitle && (
                    <div className="text-xs text-text-muted mt-0.5 truncate">
                      {item.subtitle}
                    </div>
                  )}
                </div>
              </div>

              {/* Animated Chevron Indicator */}
              <div className="flex items-center gap-2 shrink-0">
                {item.badge && (
                  <div className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                    {item.badge}
                  </div>
                )}
                <motion.div
                  animate={{ rotate: isOpen ? 180 : 0 }}
                  transition={{
                    duration: 0.35,
                    ease: LIQUID_EASE,
                  }}
                  className={`text-text-muted transition-colors duration-200 ${
                    isOpen ? 'text-primary' : 'group-hover:text-white'
                  }`}
                >
                  <ChevronDown size={18} />
                </motion.div>
              </div>
            </button>

            {/* Accordion Slide & Fade Content */}
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key={`accordion-content-${itemId}`}
                  initial={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { height: 0, opacity: 0 }
                  }
                  animate={
                    shouldReduceMotion
                      ? { opacity: 1 }
                      : { height: 'auto', opacity: 1 }
                  }
                  exit={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { height: 0, opacity: 0 }
                  }
                  transition={{
                    duration: 0.35,
                    ease: LIQUID_EASE,
                  }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-1 text-sm text-text-muted leading-relaxed border-t border-white/5">
                    {item.content || item.answer || item.description}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
};

export default SmoothAccordion;
