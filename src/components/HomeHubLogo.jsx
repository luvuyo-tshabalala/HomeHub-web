import React from 'react';
import { motion } from 'framer-motion';

/**
 * Modern geometric HomeHub SVG Logo with connected family nodes.
 * Features Emerald Green (#2E7D32 / #4ADE80) accenting into Sky Blue (#42A5F5 / #38BDF8).
 */
export default function HomeHubLogo({
  size = 48,
  animated = false,
  showText = false,
  textColor = 'var(--text-primary, #212121)'
}) {
  const pathVariants = {
    hidden: { pathLength: 0, opacity: 0 },
    visible: {
      pathLength: 1,
      opacity: 1,
      transition: {
        pathLength: { duration: 1.2, ease: [0.4, 0, 0.2, 1] },
        opacity: { duration: 0.3 }
      }
    }
  };

  const nodeVariants = {
    hidden: { scale: 0, opacity: 0 },
    visible: (i) => ({
      scale: 1,
      opacity: 1,
      transition: {
        delay: 0.6 + i * 0.15,
        type: 'spring',
        stiffness: 350,
        damping: 18
      }
    })
  };

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: showText ? '12px' : 0 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ overflow: 'visible', flexShrink: 0 }}
      >
        <defs>
          {/* Brand Emerald to Sky Blue Linear Gradient */}
          <linearGradient id="hubGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2E7D32" />
            <stop offset="60%" stopColor="#388E3C" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>

          {/* Glowing Aura Filter */}
          <filter id="hubGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Geometric House Outline with Path Animation */}
        {animated ? (
          <motion.path
            d="M50 14 L88 44 L88 84 L12 84 L12 44 Z"
            stroke="url(#hubGradient)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            variants={pathVariants}
            initial="hidden"
            animate="visible"
            filter="url(#hubGlow)"
          />
        ) : (
          <path
            d="M50 14 L88 44 L88 84 L12 84 L12 44 Z"
            stroke="url(#hubGradient)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            filter="url(#hubGlow)"
          />
        )}

        {/* Connected Internal Family Network Lines */}
        {animated ? (
          <>
            <motion.line
              x1="50"
              y1="14"
              x2="50"
              y2="52"
              stroke="#42A5F5"
              strokeWidth="3.5"
              strokeDasharray="4 3"
              variants={pathVariants}
              initial="hidden"
              animate="visible"
            />
            <motion.line
              x1="50"
              y1="52"
              x2="28"
              y2="72"
              stroke="#2E7D32"
              strokeWidth="3.5"
              variants={pathVariants}
              initial="hidden"
              animate="visible"
            />
            <motion.line
              x1="50"
              y1="52"
              x2="72"
              y2="72"
              stroke="#38BDF8"
              strokeWidth="3.5"
              variants={pathVariants}
              initial="hidden"
              animate="visible"
            />
          </>
        ) : (
          <>
            <line
              x1="50"
              y1="14"
              x2="50"
              y2="52"
              stroke="#42A5F5"
              strokeWidth="3.5"
              strokeDasharray="4 3"
            />
            <line
              x1="50"
              y1="52"
              x2="28"
              y2="72"
              stroke="#2E7D32"
              strokeWidth="3.5"
            />
            <line
              x1="50"
              y1="52"
              x2="72"
              y2="72"
              stroke="#38BDF8"
              strokeWidth="3.5"
            />
          </>
        )}

        {/* Central Family Hub Node */}
        {animated ? (
          <motion.circle
            cx="50"
            cy="52"
            r="8"
            fill="#2E7D32"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            custom={0}
            variants={nodeVariants}
            initial="hidden"
            animate="visible"
          />
        ) : (
          <circle
            cx="50"
            cy="52"
            r="8"
            fill="#2E7D32"
            stroke="#FFFFFF"
            strokeWidth="2.5"
          />
        )}

        {/* Roof Apex Node */}
        {animated ? (
          <motion.circle
            cx="50"
            cy="14"
            r="6"
            fill="#4ADE80"
            stroke="#FFFFFF"
            strokeWidth="2"
            custom={1}
            variants={nodeVariants}
            initial="hidden"
            animate="visible"
          />
        ) : (
          <circle
            cx="50"
            cy="14"
            r="6"
            fill="#4ADE80"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        )}

        {/* Left Member Node */}
        {animated ? (
          <motion.circle
            cx="28"
            cy="72"
            r="6.5"
            fill="#42A5F5"
            stroke="#FFFFFF"
            strokeWidth="2"
            custom={2}
            variants={nodeVariants}
            initial="hidden"
            animate="visible"
          />
        ) : (
          <circle
            cx="28"
            cy="72"
            r="6.5"
            fill="#42A5F5"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        )}

        {/* Right Member Node */}
        {animated ? (
          <motion.circle
            cx="72"
            cy="72"
            r="6.5"
            fill="#38BDF8"
            stroke="#FFFFFF"
            strokeWidth="2"
            custom={3}
            variants={nodeVariants}
            initial="hidden"
            animate="visible"
          />
        ) : (
          <circle
            cx="72"
            cy="72"
            r="6.5"
            fill="#38BDF8"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        )}
      </svg>

      {showText && (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span
            style={{
              fontSize: size * 0.44,
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: textColor,
              lineHeight: 1,
            }}
          >
            Home<span style={{ color: 'var(--color-primary, #2E7D32)' }}>Hub</span>
          </span>
          <span
            style={{
              fontSize: size * 0.18,
              fontWeight: 600,
              color: 'var(--text-secondary, #757575)',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginTop: 2,
            }}
          >
            Family OS
          </span>
        </div>
      )}
    </div>
  );
}

