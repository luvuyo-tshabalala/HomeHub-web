import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import HeaderBar from './HeaderBar';
import BottomNav from './BottomNav';
import OfflineBanner from './OfflineBanner';
import QuickActionModal from './QuickActionModal';

export default function MainLayout() {
  const location = useLocation();
  const [quickActionOpen, setQuickActionOpen] = useState(false);

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg-primary, #F5F5F5)',
        color: 'var(--text-primary, #212121)',
        position: 'relative',
      }}
    >
      {/* Offline & Connectivity Alert Banner */}
      <OfflineBanner />

      {/* Global Header Bar with dynamic Back button and Theme toggle */}
      <HeaderBar />

      {/* Main Routed Content Area with Page Entrance Animations */}
      <main
        style={{
          flex: 1,
          width: '100%',
          boxSizing: 'border-box',
          paddingBottom: '96px', // Extra padding to clear floating bottom dock
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            style={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column' }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Persistent Glassmorphism Bottom Navigation Dock with FAB */}
      <BottomNav onOpenQuickAction={() => setQuickActionOpen(true)} />

      {/* Floating Action Modal for Chore, Expense, and Safety Check-In */}
      <QuickActionModal
        isOpen={quickActionOpen}
        onClose={() => setQuickActionOpen(false)}
      />
    </div>
  );
}

