import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldCheck } from 'lucide-react';

export default function PrivateRoute() {
  const { currentUser, userProfile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
          backgroundColor: 'var(--bg-primary, #F5F5F5)',
          color: 'var(--text-primary, #212121)',
        }}
      >
        <div
          style={{
            width: '44px',
            height: '44px',
            border: '4px solid var(--border-color, #E2E8F0)',
            borderTopColor: 'var(--color-primary, #2E7D32)',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600 }}>
          <ShieldCheck size={18} color="var(--color-primary, #2E7D32)" />
          <span>Securing Household Session...</span>
        </div>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // Not authenticated at all -> login page
  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Authenticated, but no household joined or created -> join family onboarding
  const hasFamily = Boolean(userProfile?.familyId || userProfile?.FamilyID);
  if (!hasFamily) {
    return <Navigate to="/join-family" replace />;
  }

  return <Outlet />;
}

