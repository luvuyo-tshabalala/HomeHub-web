import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Home, 
  CheckSquare, 
  DollarSign, 
  Calendar as CalendarIcon, 
  MapPin, 
  Plus 
} from 'lucide-react';

export default function BottomNav({ onOpenQuickAction }) {
  const location = useLocation();
  const navigate = useNavigate();

  const navItemsLeft = [
    { label: 'Home', path: '/dashboard', icon: Home },
    { label: 'Chores', path: '/chores', icon: CheckSquare },
  ];

  const navItemsRight = [
    { label: 'Budget', path: '/budget', icon: DollarSign },
    { label: 'Calendar', path: '/calendar', icon: CalendarIcon },
    { label: 'Safety', path: '/location', icon: MapPin },
  ];

  const renderNavTab = (item) => {
    const isActive = location.pathname === item.path;
    const Icon = item.icon;

    return (
      <motion.button
        key={item.path}
        whileTap={{ scale: 0.95 }}
        onClick={() => navigate(item.path)}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'none',
          border: 'none',
          padding: '6px 8px',
          cursor: 'pointer',
          position: 'relative',
          color: isActive ? 'var(--color-primary, #2E7D32)' : 'var(--text-secondary, #757575)',
          minWidth: '52px',
          transition: 'color 0.15s ease',
        }}
      >
        {/* Subtle active background highlight */}
        {isActive && (
          <motion.div
            layoutId="activeTabBackground"
            transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            style={{
              position: 'absolute',
              inset: '2px',
              borderRadius: '10px',
              backgroundColor: 'rgba(46, 125, 50, 0.08)',
              zIndex: 0,
            }}
          />
        )}

        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={20} strokeWidth={isActive ? 2.5 : 2} />
        </div>

        <span
          style={{
            position: 'relative',
            zIndex: 1,
            fontSize: '11px',
            fontWeight: isActive ? 700 : 500,
            marginTop: '3px',
            whiteSpace: 'nowrap',
          }}
        >
          {item.label}
        </span>

        {/* Animated sliding indicator pill underneath the active tab */}
        {isActive && (
          <motion.div
            layoutId="activeTabPill"
            transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            style={{
              position: 'absolute',
              bottom: '1px',
              width: '18px',
              height: '3px',
              borderRadius: '3px',
              backgroundColor: 'var(--color-primary, #2E7D32)',
              zIndex: 1,
            }}
          />
        )}
      </motion.button>
    );
  };

  return (
    <nav
      aria-label="Bottom Navigation Dock"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'center',
        padding: '0 16px',
        paddingBottom: 'max(12px, env(safe-area-inset-bottom, 12px))',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '640px',
          backgroundColor: 'var(--dock-bg, rgba(255, 255, 255, 0.88))',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: '1px solid var(--dock-border, rgba(226, 232, 240, 0.8))',
          borderRadius: '24px',
          boxShadow: 'var(--shadow-dock, 0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08))',
          padding: '6px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          pointerEvents: 'auto',
          position: 'relative',
          transition: 'background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease',
        }}
      >
        {/* Left Tabs: Home, Chores */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {navItemsLeft.map(renderNavTab)}
        </div>

        {/* Center Quick-Action FAB (+) */}
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
          <motion.button
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            onClick={onOpenQuickAction}
            aria-label="Quick Actions: Add chore, log expense, or safety check-in"
            title="Quick Actions"
            style={{
              width: '46px',
              height: '46px',
              borderRadius: '50%',
              backgroundColor: 'var(--color-primary, #2E7D32)',
              color: '#FFFFFF',
              border: '3px solid var(--bg-surface, #FFFFFF)',
              boxShadow: '0 4px 14px rgba(46, 125, 50, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              outline: 'none',
              margin: '-12px 6px 0 6px',
            }}
          >
            <Plus size={24} strokeWidth={2.5} />
          </motion.button>
        </div>

        {/* Right Tabs: Budget, Calendar, Safety */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {navItemsRight.map(renderNavTab)}
        </div>
      </div>
    </nav>
  );
}

