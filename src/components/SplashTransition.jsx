import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import HomeHubLogo from './HomeHubLogo';

/**
 * Animated Splash Screen Transition for Dashboard entry.
 * Traces house outline & family nodes, scale bounces, and smoothly reveals the dashboard.
 */
export default function SplashTransition({ isVisible = true, onComplete, duration = 1600 }) {
  useEffect(() => {
    if (!isVisible) return;
    const timer = setTimeout(() => {
      if (onComplete) onComplete();
    }, duration);
    return () => clearTimeout(timer);
  }, [isVisible, onComplete, duration]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="splash-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'var(--bg-primary, #F5F5F5)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
        >
          {/* Subtle Ambient Radial Glow */}
          <div
            style={{
              position: 'absolute',
              width: '320px',
              height: '320px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(46, 125, 50, 0.18) 0%, rgba(66, 165, 245, 0.12) 50%, transparent 70%)',
              filter: 'blur(40px)',
              pointerEvents: 'none',
            }}
          />

          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{
              type: 'spring',
              stiffness: 260,
              damping: 20,
            }}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '18px', zIndex: 1 }}
          >
            <HomeHubLogo size={80} animated={true} />

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.5 }}
              style={{ textAlign: 'center' }}
            >
              <h1
                style={{
                  fontSize: '24px',
                  fontWeight: 800,
                  margin: 0,
                  letterSpacing: '-0.02em',
                  color: 'var(--text-primary, #212121)',
                }}
              >
                Home<span style={{ color: 'var(--color-primary, #2E7D32)' }}>Hub</span>
              </h1>
              <p
                style={{
                  fontSize: '13px',
                  fontWeight: 500,
                  color: 'var(--text-secondary, #757575)',
                  margin: '4px 0 0 0',
                  letterSpacing: '0.04em',
                }}
              >
                Synchronizing Household...
              </p>
            </motion.div>

            {/* Shimmer loading bar */}
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: 140 }}
              transition={{ duration: 1.1, ease: 'easeInOut' }}
              style={{
                height: '3px',
                borderRadius: '3px',
                background: 'linear-gradient(90deg, #2E7D32, #42A5F5)',
                marginTop: '10px',
              }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

