import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Home, 
  CheckSquare, 
  DollarSign, 
  Calendar as CalendarIcon, 
  HeartPulse, 
  MapPin 
} from 'lucide-react';

export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: Home },
  { label: 'Chores', path: '/chores', icon: CheckSquare },
  { label: 'Budget', path: '/budget', icon: DollarSign },
  { label: 'Calendar', path: '/calendar', icon: CalendarIcon },
  { label: 'Health', path: '/health', icon: HeartPulse },
  { label: 'Location', path: '/location', icon: MapPin },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav
      aria-label="Mobile Navigation"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        backgroundColor: 'var(--dock-bg, rgba(255, 255, 255, 0.94))',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderTop: '1px solid var(--border-color, #E2E8F0)',
        paddingTop: '6px',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 12px) + 6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.06)',
      }}
    >
      {NAV_ITEMS.map((item) => {
        const isActive = location.pathname === item.path || (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
        const Icon = item.icon;

        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            className="nav-tab touch-target"
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'none',
              border: 'none',
              padding: '4px 6px',
              cursor: 'pointer',
              position: 'relative',
              color: isActive ? 'var(--color-primary, #2E7D32)' : 'var(--text-secondary, #757575)',
              minWidth: '48px',
              minHeight: '44px',
              transition: 'color 0.15s ease',
            }}
          >
            {isActive && (
              <motion.div
                layoutId="activeTabBackground"
                transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                style={{
                  position: 'absolute',
                  inset: '2px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(46, 125, 50, 0.10)',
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
                fontSize: '10.5px',
                fontWeight: isActive ? 700 : 500,
                marginTop: '3px',
                whiteSpace: 'nowrap',
              }}
            >
              {item.label}
            </span>

            {isActive && (
              <motion.div
                layoutId="activeTabIndicatorPill"
                transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                style={{
                  position: 'absolute',
                  bottom: '0px',
                  width: '16px',
                  height: '3px',
                  borderRadius: '3px',
                  backgroundColor: 'var(--color-primary, #2E7D32)',
                  zIndex: 1,
                }}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
}
