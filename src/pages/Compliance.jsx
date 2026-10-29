import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  ShieldCheck, 
  ArrowLeft, 
  Download, 
  RefreshCw, 
  Trash2, 
  Mail
} from 'lucide-react';
import Footer from '../components/Footer';

export default function Compliance() {
  const navigate = useNavigate();

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--bg-primary, #F5F5F5)',
        color: 'var(--text-primary, #212121)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Navbar */}
      <header
        style={{
          backgroundColor: 'var(--bg-surface, #FFFFFF)',
          borderBottom: '1px solid var(--border-color, #E2E8F0)',
          padding: '16px 24px',
          position: 'sticky',
          top: 0,
          zIndex: 100,
        }}
      >
        <div
          style={{
            maxWidth: '1100px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => navigate(-1)}
              aria-label="Go back"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                color: 'var(--text-primary, #212121)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={22} color="var(--color-primary, #2E7D32)" />
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Regulatory Compliance & User Rights</h2>
            </div>
          </div>

          <Link
            to="/terms-and-privacy"
            style={{
              fontSize: '13px',
              fontWeight: 700,
              color: 'var(--color-primary, #2E7D32)',
              textDecoration: 'none',
            }}
          >
            Terms & Privacy Policy →
          </Link>
        </div>
      </header>

      {/* Main Body */}
      <main
        style={{
          flex: 1,
          maxWidth: '1000px',
          width: '100%',
          margin: '0 auto',
          padding: '32px 20px 48px 20px',
          boxSizing: 'border-box',
        }}
      >
        <motion.article
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          style={{
            backgroundColor: 'var(--bg-surface, #FFFFFF)',
            borderRadius: '18px',
            border: '1px solid var(--border-color, #E2E8F0)',
            padding: '32px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.03)',
          }}
        >
          {/* Header Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                color: 'var(--color-primary, #2E7D32)',
                backgroundColor: 'rgba(46, 125, 50, 0.12)',
                padding: '3px 8px',
                borderRadius: '6px',
              }}
            >
              Statutory Compliance
            </span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              POPIA (Act No. 4 of 2013) & EU GDPR (Regulation 2016/679)
            </span>
          </div>

          <h1 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 16px 0', color: 'var(--text-primary, #212121)' }}>
            Compliance Charter & Data Subject Rights
          </h1>
          <p style={{ fontSize: '14px', lineHeight: 1.6, color: 'var(--text-secondary, #757575)' }}>
            HomeHub provides tools for families to organize while strictly honoring data sovereignty, user access rights, rectification procedures, and data portability protocols.
          </p>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color, #E2E8F0)', margin: '24px 0' }} />

          {/* Core Rights Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '18px', marginBottom: '32px' }}>
            {/* Right 1: Portability / Export */}
            <div
              style={{
                padding: '20px',
                borderRadius: '14px',
                backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                border: '1px solid var(--border-color, #E2E8F0)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-primary, #2E7D32)' }}>
                <Download size={20} />
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Right to Data Portability</h3>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', fontWeight: 600 }}>
                POPIA Section 23 • GDPR Article 20
              </span>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.5, color: 'var(--text-secondary, #757575)' }}>
                Household Administrators have an on-demand direct download utility in <strong>Profile & Settings</strong> to export all family documents (members, chores, transactions, health logs, safe zones, and calendar events) in structured, open JSON format.
              </p>
            </div>

            {/* Right 2: Rectification */}
            <div
              style={{
                padding: '20px',
                borderRadius: '14px',
                backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                border: '1px solid var(--border-color, #E2E8F0)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0284C7' }}>
                <RefreshCw size={20} />
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Right to Rectification</h3>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', fontWeight: 600 }}>
                POPIA Section 24 • GDPR Article 16
              </span>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.5, color: 'var(--text-secondary, #757575)' }}>
                Every household member can immediately update inaccurate identity data, modify full names, change profile photos, update notifications, and request password resets directly in their account portal.
              </p>
            </div>

            {/* Right 3: Erasure / Right to be Forgotten */}
            <div
              style={{
                padding: '20px',
                borderRadius: '14px',
                backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                border: '1px solid var(--border-color, #E2E8F0)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#EF4444' }}>
                <Trash2 size={20} />
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>Right to Erasure (Be Forgotten)</h3>
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', fontWeight: 600 }}>
                POPIA Section 24 • GDPR Article 17
              </span>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.5, color: 'var(--text-secondary, #757575)' }}>
                Upon request, household members can request immediate account deletion. When an Admin dissolves a family hub, all tenant records (chores, transactions, GPS logs, and records) are permanently purged from Cloud Firestore.
              </p>
            </div>
          </div>

          {/* Section: Protocols */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', fontSize: '14px', lineHeight: 1.65 }}>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 8px 0', color: 'var(--text-primary, #212121)' }}>
                Household Multi-Tenant Isolation Verification
              </h3>
              <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                HomeHub employs row-level and collection-level security partitioning. Every collection, including <code>FamilyAccount</code>, <code>users</code>, <code>chores</code>, <code>transactions</code>, <code>safeZones</code>, <code>calendarEvents</code>, and <code>healthRecords</code>, requires strict equality matching against the authenticated user's active <code>familyId</code>. Cross-tenant leakage is strictly prevented at the database driver level.
              </p>
            </div>

            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 8px 0', color: 'var(--text-primary, #212121)' }}>
                Security Incident Notification Protocol
              </h3>
              <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                In accordance with POPIA Section 22 and GDPR Article 33, HomeHub maintains automated audit logging for database exports and administrative privilege elevations. In the unlikely event of a security breach affecting personal household data, the Information Regulator and impacted account holders will be notified without undue delay.
              </p>
            </div>

            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 8px 0', color: 'var(--text-primary, #212121)' }}>
                Compliance & Data Protection Contact
              </h3>
              <p style={{ margin: '0 0 8px 0', color: 'var(--text-secondary, #757575)' }}>
                For compliance inquiries, data subject access requests (DSAR), or manual account deletion orders:
              </p>
              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                }}
              >
                <Mail size={20} color="var(--color-primary, #2E7D32)" />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px' }}>HomeHub Data Protection & Legal Office</div>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                    Email: compliance@homehub.family • Reference: POPIA/GDPR Data Governance
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.article>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
