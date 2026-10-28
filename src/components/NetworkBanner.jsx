import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { WifiOff, Wifi } from 'lucide-react';

export default function NetworkBanner() {
  const [isOffline, setIsOffline] = useState(() => (typeof navigator !== 'undefined' ? !navigator.onLine : false));
  const [showRestored, setShowRestored] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setShowRestored(true);
      const timer = setTimeout(() => {
        setShowRestored(false);
      }, 3500);
      return () => clearTimeout(timer);
    };

    const handleOffline = () => {
      setShowRestored(false);
      setIsOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <AnimatePresence>
      {isOffline && (
        <motion.div
          key="offline-network-banner"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25 }}
          role="status"
          aria-live="polite"
          style={{
            backgroundColor: '#D97706',
            backgroundImage: 'linear-gradient(90deg, #D97706 0%, #B45309 100%)',
            color: '#FFFFFF',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '10px 16px',
            zIndex: 9999,
            position: 'sticky',
            top: 0,
            width: '100%',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            boxSizing: 'border-box',
            textAlign: 'center',
          }}
        >
          <WifiOff size={18} style={{ flexShrink: 0 }} />
          <span>Offline Mode: Changes will queue locally and automatically sync when connection is restored.</span>
        </motion.div>
      )}

      {!isOffline && showRestored && (
        <motion.div
          key="restored-network-banner"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25 }}
          role="status"
          aria-live="polite"
          style={{
            backgroundColor: 'var(--color-primary, #2E7D32)',
            backgroundImage: 'linear-gradient(90deg, #2E7D32 0%, #1B5E20 100%)',
            color: '#FFFFFF',
            fontSize: '13px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '9px 16px',
            zIndex: 9999,
            position: 'sticky',
            top: 0,
            width: '100%',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            boxSizing: 'border-box',
            textAlign: 'center',
          }}
        >
          <Wifi size={18} style={{ flexShrink: 0 }} />
          <span>Connection restored! All local actions successfully synced with Firestore.</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
