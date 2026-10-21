import React from 'react';
import { motion } from 'framer-motion';

/**
 * Animated icon container providing spring entry, hover tilt,
 * and glowing status auras for headers and dashboard cards.
 */
export default function AnimatedPageIcon({
  icon: Icon,
  color = 'var(--color-primary, #2E7D32)',
  bgColor,
  size = 22,
  containerSize = 42,
  pulse = false,
  glow = false,
  style = {}
}) {
  const calculatedBg = bgColor || 'rgba(46, 125, 50, 0.12)';

  return (
    <motion.div
      initial={{ scale: 0.8, rotate: -6, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      whileHover={{ scale: 1.08, rotate: 3 }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 360, damping: 20 }}
      style={{
        width: `${containerSize}px`,
        height: `${containerSize}px`,
        borderRadius: '12px',
        backgroundColor: calculatedBg,
        color: color,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        flexShrink: 0,
        boxShadow: glow ? `0 0 16px ${color}40` : 'none',
        ...style,
      }}
    >
      {pulse && (
        <motion.div
          animate={{
            scale: [1, 1.4, 1],
            opacity: [0.5, 0, 0.5],
          }}
          transition={{
            duration: 2.2,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{
            position: 'absolute',
            inset: -3,
            borderRadius: '14px',
            border: `2px solid ${color}`,
            pointerEvents: 'none',
          }}
        />
      )}
      {Icon && <Icon size={size} strokeWidth={2.3} />}
    </motion.div>
  );
}

