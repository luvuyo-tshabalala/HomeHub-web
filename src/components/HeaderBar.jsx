import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Sun, Moon, LogOut } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ROUTE_TITLES = {
  '/dashboard': 'Household Dashboard',
  '/chores': 'Chores & Rewards',
  '/budget': 'Family Budget',
  '/budget/child': 'Child Pocket Money',
  '/calendar': 'Household Calendar',
  '/location': 'Safety Map & Location',
  '/health': 'Family Health Vault',
  '/profile': 'Profile & Settings',
  '/join-family': 'Household Setup',
};

export default function HeaderBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme, isDark } = useTheme();
  const { userProfile, logout } = useAuth();
  const { showSuccess } = useToast();

  const isDashboard = location.pathname === '/dashboard';
  const currentTitle = ROUTE_TITLES[location.pathname] || 'HomeHub';

  const handleBack = () => {
    if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) {
      navigate(-1);
    } else {
      navigate('/dashboard');
    }
  };

  const handleLogout = async () => {
    await logout();
    showSuccess('Signed out of HomeHub. See you soon!');
    navigate('/login');
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID;

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 1000,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        backgroundColor: 'var(--dock-bg, rgba(255, 255, 255, 0.88))',
        borderBottom: '1px solid var(--border-color, #E2E8F0)',
        padding: '12px 20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        transition: 'background-color 0.2s ease, border-color 0.2s ease',
      }}
    >
      {/* Left: Dynamic Back Button & Page Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <AnimatePresence mode="wait">
          {!isDashboard && (
            <motion.button
              key="back-button"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.18 }}
              whileTap={{ scale: 0.95 }}
              whileHover={{ scale: 1.05 }}
              onClick={handleBack}
              aria-label="Go back"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                border: '1px solid var(--border-color, #E2E8F0)',
                color: 'var(--text-primary, #212121)',
                cursor: 'pointer',
                transition: 'background-color 0.15s ease, border-color 0.15s ease',
              }}
            >
              <ArrowLeft size={20} />
            </motion.button>
          )}
        </AnimatePresence>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                color: 'var(--color-primary, #2E7D32)',
              }}
            >
              HomeHub
            </span>
            {activeFamilyId && (
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 600,
                  padding: '2px 6px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                  color: 'var(--text-secondary, #757575)',
                }}
              >
                {activeFamilyId}
              </span>
            )}
          </div>
          <h1
            style={{
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--text-primary, #212121)',
              margin: 0,
              lineHeight: 1.25,
            }}
          >
            {currentTitle}
          </h1>
        </div>
      </div>

      {/* Right: Theme Toggle, Profile Avatar, & Logout Button */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* Spring Theme Toggle Button */}
        <motion.button
          whileTap={{ scale: 0.92 }}
          whileHover={{ scale: 1.06 }}
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
            border: '1px solid var(--border-color, #E2E8F0)',
            cursor: 'pointer',
            transition: 'background-color 0.15s ease, border-color 0.15s ease',
          }}
        >
          <motion.div
            key={theme}
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {isDark ? (
              <Sun size={20} color="#F59E0B" />
            ) : (
              <Moon size={20} color="#2E7D32" />
            )}
          </motion.div>
        </motion.button>

        {/* Profile Avatar Chip with PhotoURL Support */}
        <motion.button
          whileTap={{ scale: 0.95 }}
          whileHover={{ scale: 1.04 }}
          onClick={() => navigate('/profile')}
          title="Account & Profile Settings"
          aria-label="Account and Profile Settings"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
            border: '1px solid var(--border-color, #E2E8F0)',
            padding: '4px 10px 4px 4px',
            borderRadius: '24px',
            cursor: 'pointer',
          }}
        >
          <div
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              backgroundColor: 'var(--color-primary, #2E7D32)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '11px',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            {userProfile?.photoURL ? (
              <img
                src={userProfile.photoURL}
                alt={userProfile.fullName || 'User'}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              getInitials(userProfile?.fullName)
            )}
          </div>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--text-primary, #212121)',
              maxWidth: '90px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {userProfile?.fullName?.split(' ')[0] || 'Profile'}
          </span>
        </motion.button>

        {/* Global Persistent Logout Button */}
        <motion.button
          whileTap={{ scale: 0.92 }}
          whileHover={{ scale: 1.06 }}
          onClick={handleLogout}
          aria-label="Log Out"
          title="Sign Out of HomeHub"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '38px',
            height: '38px',
            borderRadius: '10px',
            backgroundColor: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            color: '#EF4444',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
        >
          <LogOut size={18} />
        </motion.button>
      </div>
    </header>
  );
}
