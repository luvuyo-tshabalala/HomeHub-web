import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Home, 
  CheckSquare, 
  DollarSign, 
  Calendar as CalendarIcon, 
  HeartPulse, 
  MapPin, 
  User, 
  LogOut,
  Sparkles,
  ShieldCheck
} from 'lucide-react';
import HeaderBar from './HeaderBar';
import BottomNav from './BottomNav';
import Footer from './Footer';
import QuickActionModal from './QuickActionModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const NAV_ROUTES = [
  { label: 'Dashboard', path: '/dashboard', icon: Home },
  { label: 'Chores', path: '/chores', icon: CheckSquare },
  { label: 'Budget', path: '/budget', icon: DollarSign },
  { label: 'Calendar', path: '/calendar', icon: CalendarIcon },
  { label: 'Health', path: '/health', icon: HeartPulse },
  { label: 'Location', path: '/location', icon: MapPin },
];

export default function MainLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { userProfile, logout } = useAuth();
  const { showSuccess } = useToast();
  const [quickActionOpen, setQuickActionOpen] = useState(false);

  // Responsive breakpoint tracking: < 768px is mobile
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      showSuccess('Signed out of HomeHub. See you soon!');
      navigate('/login');
    } catch (err) {
      console.warn('Logout warning:', err);
      navigate('/login');
    }
  };

  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID;
  const userInitials = (userProfile?.fullName || 'Family Member')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <div
      style={{
        minHeight: '100dvh',
        width: '100%',
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        backgroundColor: 'var(--bg-primary, #F5F5F5)',
        color: 'var(--text-primary, #212121)',
        position: 'relative',
      }}
    >
      {/* 1. Desktop Persistent Left Sidebar (>= 768px) */}
      {!isMobile && (
        <aside
          style={{
            width: '260px',
            flexShrink: 0,
            minHeight: '100vh',
            backgroundColor: 'var(--dock-bg, rgba(255, 255, 255, 0.95))',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderRight: '1px solid var(--border-color, #E2E8F0)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            height: '100vh',
            zIndex: 1010,
            boxSizing: 'border-box',
            padding: '24px 16px',
          }}
        >
          {/* Top Brand & Household Badge */}
          <div>
            <div
              onClick={() => navigate('/dashboard')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                cursor: 'pointer',
                marginBottom: '28px',
                padding: '0 8px',
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--color-primary, #2E7D32)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                  boxShadow: '0 4px 12px rgba(46, 125, 50, 0.25)',
                }}
              >
                <Sparkles size={22} />
              </div>
              <div>
                <span
                  style={{
                    fontSize: '18px',
                    fontWeight: 800,
                    letterSpacing: '-0.02em',
                    color: 'var(--text-primary, #212121)',
                    display: 'block',
                    lineHeight: 1.2,
                  }}
                >
                  HomeHub
                </span>
                {activeFamilyId && (
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: 'var(--color-primary, #2E7D32)',
                      backgroundColor: 'rgba(46, 125, 50, 0.1)',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      display: 'inline-block',
                      marginTop: '2px',
                    }}
                  >
                    Code: {activeFamilyId}
                  </span>
                )}
              </div>
            </div>

            {/* Navigation Route Links */}
            <nav style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {NAV_ROUTES.map((item) => {
                const isActive =
                  location.pathname === item.path ||
                  (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
                const Icon = item.icon;

                return (
                  <button
                    key={item.path}
                    onClick={() => navigate(item.path)}
                    className="touch-target"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '12px',
                      border: 'none',
                      backgroundColor: isActive ? 'var(--color-primary, #2E7D32)' : 'transparent',
                      color: isActive ? '#FFFFFF' : 'var(--text-secondary, #757575)',
                      fontWeight: isActive ? 700 : 500,
                      fontSize: '14px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                      boxShadow: isActive ? '0 4px 12px rgba(46, 125, 50, 0.2)' : 'none',
                    }}
                  >
                    <Icon size={19} strokeWidth={isActive ? 2.5 : 2} />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              {/* Profile Link in Sidebar */}
              <button
                onClick={() => navigate('/profile')}
                className="touch-target"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: location.pathname === '/profile' ? 'var(--color-primary, #2E7D32)' : 'transparent',
                  color: location.pathname === '/profile' ? '#FFFFFF' : 'var(--text-secondary, #757575)',
                  fontWeight: location.pathname === '/profile' ? 700 : 500,
                  fontSize: '14px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                  marginTop: '6px',
                }}
              >
                <User size={19} strokeWidth={location.pathname === '/profile' ? 2.5 : 2} />
                <span>Profile & Settings</span>
              </button>

              {/* Compliance Link */}
              <button
                onClick={() => navigate('/compliance')}
                className="touch-target"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: location.pathname === '/compliance' ? 'var(--color-primary, #2E7D32)' : 'transparent',
                  color: location.pathname === '/compliance' ? '#FFFFFF' : 'var(--text-secondary, #757575)',
                  fontWeight: location.pathname === '/compliance' ? 700 : 500,
                  fontSize: '14px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                  marginTop: '2px',
                }}
              >
                <ShieldCheck size={19} strokeWidth={location.pathname === '/compliance' ? 2.5 : 2} />
                <span>POPIA / Compliance</span>
              </button>
            </nav>
          </div>

          {/* Bottom Sidebar: User Profile Card & Sign Out Button */}
          <div
            style={{
              paddingTop: '16px',
              borderTop: '1px solid var(--border-color, #E2E8F0)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div
              onClick={() => navigate('/profile')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 10px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--color-primary, #2E7D32)',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '13px',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {userProfile?.photoURL ? (
                  <img
                    src={userProfile.photoURL}
                    alt={userProfile?.fullName || 'User'}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  userInitials
                )}
              </div>
              <div style={{ overflow: 'hidden', flex: 1 }}>
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: 700,
                    color: 'var(--text-primary, #212121)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {userProfile?.fullName || 'Family Member'}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                  {userProfile?.role || 'Member'}
                </div>
              </div>
            </div>

            {/* Session Sign-Out Button */}
            <button
              onClick={handleLogout}
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                width: '100%',
                padding: '10px 14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: 'transparent',
                color: '#EF4444',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'background-color 0.15s ease',
              }}
            >
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>
      )}

      {/* 2. Main Application Flow Area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          position: 'relative',
        }}
      >
        {/* Global Header Bar */}
        <HeaderBar />

        {/* Main Routed Content Area */}
        <main
          style={{
            flex: 1,
            width: '100%',
            boxSizing: 'border-box',
            padding: isMobile ? '16px 12px 24px 12px' : '24px 24px 32px 24px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              style={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column' }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Global Footer (With mobile bottom padding to prevent overlap with fixed BottomNav) */}
        <div style={{ paddingBottom: isMobile ? '76px' : '0' }}>
          <Footer />
        </div>

        {/* 3. Mobile Adaptive Fixed Bottom Navigation Bar (< 768px) */}
        {isMobile && <BottomNav />}

        {/* Floating Quick Action Modal */}
        <QuickActionModal
          isOpen={quickActionOpen}
          onClose={() => setQuickActionOpen(false)}
        />
      </div>
    </div>
  );
}
