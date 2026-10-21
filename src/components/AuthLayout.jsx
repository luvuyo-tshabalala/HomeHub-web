import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import HomeHubLogo from './HomeHubLogo';
import { LogIn, UserPlus, Users } from 'lucide-react';

const ONBOARDING_ROUTES = [
  { path: '/login', label: 'Sign In', icon: LogIn },
  { path: '/register', label: 'Create Account', icon: UserPlus },
  { path: '/join-family', label: 'Join Family', icon: Users },
];

export default function AuthLayout({ children, title, subtitle, badge = 'Household Portal' }) {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        boxSizing: 'border-box',
        backgroundColor: 'var(--bg-primary, #F5F5F5)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Dynamic Ambient Background Gradients */}
      <div
        style={{
          position: 'absolute',
          top: '-10%',
          left: '15%',
          width: '500px',
          height: '500px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(46, 125, 50, 0.12) 0%, rgba(66, 165, 245, 0.08) 50%, transparent 70%)',
          filter: 'blur(60px)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '-10%',
          right: '15%',
          width: '450px',
          height: '450px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(251, 140, 0, 0.1) 0%, rgba(56, 189, 248, 0.08) 60%, transparent 70%)',
          filter: 'blur(70px)',
          pointerEvents: 'none',
        }}
      />

      {/* Glassmorphic Central Authentication Card */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        style={{
          width: '100%',
          maxWidth: '480px',
          backgroundColor: 'var(--dock-bg, rgba(255, 255, 255, 0.88))',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          borderRadius: '24px',
          border: '1px solid var(--border-color, #E2E8F0)',
          boxShadow: 'var(--shadow-dock, 0 20px 40px -15px rgba(0, 0, 0, 0.1))',
          padding: '36px 32px',
          boxSizing: 'border-box',
          position: 'relative',
          zIndex: 1,
        }}
      >
        {/* Brand Header */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginBottom: '24px' }}>
          <motion.div
            whileHover={{ scale: 1.05 }}
            transition={{ type: 'spring', stiffness: 350, damping: 20 }}
            style={{ marginBottom: '14px', cursor: 'pointer' }}
            onClick={() => navigate('/login')}
          >
            <HomeHubLogo size={52} animated={false} />
          </motion.div>

          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--color-primary, #2E7D32)',
              backgroundColor: 'rgba(46, 125, 50, 0.1)',
              padding: '4px 12px',
              borderRadius: '20px',
              marginBottom: '8px',
            }}
          >
            {badge}
          </span>

          <h1
            style={{
              fontSize: '24px',
              fontWeight: 800,
              color: 'var(--text-primary, #212121)',
              margin: '0 0 6px 0',
              letterSpacing: '-0.02em',
            }}
          >
            {title}
          </h1>

          {subtitle && (
            <p
              style={{
                fontSize: '13.5px',
                color: 'var(--text-secondary, #757575)',
                margin: 0,
                lineHeight: 1.45,
              }}
            >
              {subtitle}
            </p>
          )}
        </div>

        {/* Seamless Navigation Route Switcher Tabs */}
        <div
          style={{
            display: 'flex',
            backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
            borderRadius: '12px',
            padding: '4px',
            marginBottom: '24px',
            border: '1px solid var(--border-color, #E2E8F0)',
            gap: '4px',
          }}
        >
          {ONBOARDING_ROUTES.map((route) => {
            const isActive = location.pathname === route.path;
            const Icon = route.icon;
            return (
              <button
                key={route.path}
                type="button"
                onClick={() => navigate(route.path)}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 10px',
                  borderRadius: '9px',
                  border: 'none',
                  background: isActive ? 'var(--bg-surface, #FFFFFF)' : 'transparent',
                  color: isActive ? 'var(--color-primary, #2E7D32)' : 'var(--text-secondary, #757575)',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: '12px',
                  cursor: 'pointer',
                  boxShadow: isActive ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                  transition: 'all 0.18s ease',
                  position: 'relative',
                  whiteSpace: 'nowrap',
                }}
              >
                <Icon size={14} />
                <span>{route.label}</span>
              </button>
            );
          })}
        </div>

        {/* Child Form Content */}
        {children}
      </motion.div>
    </div>
  );
}

