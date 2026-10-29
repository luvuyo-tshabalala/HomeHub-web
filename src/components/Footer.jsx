import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, FileText, Lock } from 'lucide-react';

export default function Footer() {
  return (
    <footer
      style={{
        width: '100%',
        marginTop: 'auto',
        borderTop: '1px solid var(--border-color, #E2E8F0)',
        backgroundColor: 'var(--bg-surface, #FFFFFF)',
        color: 'var(--text-secondary, #757575)',
        padding: '24px 20px',
        boxSizing: 'border-box',
        transition: 'background-color 0.2s ease, border-color 0.2s ease',
      }}
    >
      <div
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        {/* Left Side: Brand & Legal Notice */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <p
            style={{
              margin: 0,
              fontSize: '13px',
              fontWeight: 500,
              color: 'var(--text-primary, #212121)',
              letterSpacing: '-0.01em',
            }}
          >
            © 2026 HomeHub. All rights reserved. Empowering modern family organization.
          </p>
          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary, #757575)' }}>
            Strict multi-tenant family boundary isolation • POPIA & GDPR compliant domestic ledger
          </span>
        </div>

        {/* Right Side: Compliance & Legal Navigation Links */}
        <nav
          aria-label="Legal and Compliance"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '18px',
            flexWrap: 'wrap',
          }}
        >
          <Link
            to="/terms-and-privacy"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--text-secondary, #757575)',
              textDecoration: 'none',
              transition: 'color 0.15s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-primary, #2E7D32)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary, #757575)')}
          >
            <FileText size={14} />
            <span>Terms of Use</span>
          </Link>

          <span style={{ color: 'var(--border-color, #CBD5E1)', userSelect: 'none' }}>•</span>

          <Link
            to="/terms-and-privacy"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--text-secondary, #757575)',
              textDecoration: 'none',
              transition: 'color 0.15s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-primary, #2E7D32)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary, #757575)')}
          >
            <Lock size={14} />
            <span>Privacy Policy</span>
          </Link>

          <span style={{ color: 'var(--border-color, #CBD5E1)', userSelect: 'none' }}>•</span>

          <Link
            to="/compliance"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--text-secondary, #757575)',
              textDecoration: 'none',
              transition: 'color 0.15s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-primary, #2E7D32)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary, #757575)')}
          >
            <ShieldCheck size={14} />
            <span>Compliance</span>
          </Link>
        </nav>
      </div>
    </footer>
  );
}

