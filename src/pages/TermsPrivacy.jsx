import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, 
  Scale
} from 'lucide-react';
import Footer from '../components/Footer';

export default function TermsPrivacy() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('terms'); // 'terms' | 'privacy'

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
              <Scale size={20} color="var(--color-primary, #2E7D32)" />
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>HomeHub Legal & Privacy</h2>
            </div>
          </div>

          {/* Quick tab switcher */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setActiveTab('terms')}
              style={{
                padding: '8px 16px',
                borderRadius: '10px',
                border: activeTab === 'terms' ? 'none' : '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: activeTab === 'terms' ? 'var(--color-primary, #2E7D32)' : 'transparent',
                color: activeTab === 'terms' ? '#FFFFFF' : 'var(--text-secondary, #757575)',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Terms of Use
            </button>
            <button
              onClick={() => setActiveTab('privacy')}
              style={{
                padding: '8px 16px',
                borderRadius: '10px',
                border: activeTab === 'privacy' ? 'none' : '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: activeTab === 'privacy' ? 'var(--color-primary, #2E7D32)' : 'transparent',
                color: activeTab === 'privacy' ? '#FFFFFF' : 'var(--text-secondary, #757575)',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Privacy Policy (POPIA & GDPR)
            </button>
          </div>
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
        {activeTab === 'terms' ? (
          /* SECTION 1: TERMS OF USE */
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
                Legally Binding Agreement
              </span>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                Effective Date: October 2026
              </span>
            </div>

            <h1 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 16px 0', color: 'var(--text-primary, #212121)' }}>
              HomeHub Platform Terms of Use
            </h1>
            <p style={{ fontSize: '14px', lineHeight: 1.6, color: 'var(--text-secondary, #757575)' }}>
              Welcome to HomeHub. By creating an account, registering a family unit, submitting join requests, or participating in a shared domestic workspace, you agree to comply with these terms.
            </p>

            <hr style={{ border: 'none', borderTop: '1px solid var(--border-color, #E2E8F0)', margin: '24px 0' }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', fontSize: '14px', lineHeight: 1.65 }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary, #212121)' }}>
                  1. Household Head & Administrator Authority
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                  The creator of a Household Account is recognized as the primary <strong>Household Head (Admin)</strong>. Admins possess legal administrative powers over the tenant boundary, including:
                </p>
                <ul style={{ margin: '8px 0 0 20px', color: 'var(--text-secondary, #757575)' }}>
                  <li>Approving or declining prospective member join requests via cryptographic atomic batches.</li>
                  <li>Promoting members to administrative status or delegating domestic responsibilities.</li>
                  <li>Configuring household base budget caps, salary benchmarks, and savings allocations.</li>
                  <li>Defining and modifying geofenced safe zones and perimeter boundaries.</li>
                  <li>Exporting immutable database backups and initiating complete household deletion protocols.</li>
                </ul>
              </div>

              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary, #212121)' }}>
                  2. Role-Based Rights & Responsibilities
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                  HomeHub operates strictly on granular Role-Based Access Control (RBAC):
                </p>
                <ul style={{ margin: '8px 0 0 20px', color: 'var(--text-secondary, #757575)' }}>
                  <li><strong>Admins & Parents:</strong> Responsible for household safety, approving allowance redemptions, assigning tasks, and supervising minor accounts.</li>
                  <li><strong>Members:</strong> Entitled to view shared household calendars, log domestic expenses, track safe zones, and view assigned chores.</li>
                  <li><strong>Children:</strong> Entitled to an age-appropriate interface, completion of chore tasks, and point accumulation for allowance conversion.</li>
                </ul>
              </div>

              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary, #212121)' }}>
                  3. Chore Verification & Anti-Duplication Integrity
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                  To preserve domestic financial integrity, chore tasks marked as <strong>Completed</strong> are subject to automated verification:
                </p>
                <ul style={{ margin: '8px 0 0 20px', color: 'var(--text-secondary, #757575)' }}>
                  <li>Points are atomically awarded to the member's account document via single-execution increments.</li>
                  <li>Once marked complete, the task is permanently locked to prevent un-ticking and re-ticking point exploits.</li>
                  <li>Attempting to manipulate client-side state or execute unauthorized point redemptions constitutes a breach of service.</li>
                </ul>
              </div>

              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary, #212121)' }}>
                  4. Domestic Expense Ledger & Multi-Tenant Partitioning
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                  Transactions logged in the domestic ledger represent shared family expenditures. All ledger entries are cryptographically stamped with <code>FamilyID</code> and <code>UserID</code>.
                  In the event of domestic disputes regarding expense logs or allowance conversions, resolution is governed internally by the designated Household Head.
                </p>
              </div>

              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary, #212121)' }}>
                  5. Service Availability & Offline Persistence
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                  HomeHub provides offline caching through browser IndexedDB storage. Offline actions are queued locally and synchronized with Cloud Firestore upon network restoration. Users are responsible for maintaining hardware connectivity.
                </p>
              </div>
            </div>
          </motion.article>
        ) : (
          /* SECTION 2: PRIVACY POLICY (POPIA & GDPR) */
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
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: '#0284C7',
                  backgroundColor: 'rgba(2, 132, 199, 0.12)',
                  padding: '3px 8px',
                  borderRadius: '6px',
                }}
              >
                POPIA & GDPR Compliant
              </span>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                South African Protection of Personal Information Act & EU General Data Protection Regulation
              </span>
            </div>

            <h1 style={{ fontSize: '26px', fontWeight: 800, margin: '0 0 16px 0', color: 'var(--text-primary, #212121)' }}>
              Data Privacy & Household Partitioning Policy
            </h1>
            <p style={{ fontSize: '14px', lineHeight: 1.6, color: 'var(--text-secondary, #757575)' }}>
              At HomeHub, family privacy is our foundational architectural commitment. This Privacy Policy outlines our strict protocols regarding data minimization, multi-tenant isolation, minor protection, and encryption.
            </p>

            <hr style={{ border: 'none', borderTop: '1px solid var(--border-color, #E2E8F0)', margin: '24px 0' }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', fontSize: '14px', lineHeight: 1.65 }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary, #212121)' }}>
                  1. Principle of Data Minimization
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                  In accordance with POPIA Section 10 and GDPR Article 5(1)(c), HomeHub collects only the minimum personal data strictly necessary to fulfill domestic functions:
                </p>
                <ul style={{ margin: '8px 0 0 20px', color: 'var(--text-secondary, #757575)' }}>
                  <li><strong>Identity:</strong> Full legal name and authenticated email address for session verification.</li>
                  <li><strong>Telemetry:</strong> Real-time GPS coordinates collected solely while the live location toggle is active, stored with a 20-second throttle to conserve telemetry.</li>
                  <li><strong>Domestic Records:</strong> Chore completions, financial transactions, and family calendar events strictly linked to your family unit.</li>
                  <li>We do not sell, rent, or monetize your household data, nor do we run behavioral advertising trackers.</li>
                </ul>
              </div>

              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary, #212121)' }}>
                  2. Encryption in Transit and at Rest
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                  All domestic information is protected by industry-standard cryptography:
                </p>
                <ul style={{ margin: '8px 0 0 20px', color: 'var(--text-secondary, #757575)' }}>
                  <li><strong>In Transit:</strong> Enforced Transport Layer Security (TLS 1.2+) across all web socket and HTTP requests.</li>
                  <li><strong>At Rest:</strong> Cloud Firestore stores all records with AES-256 bit server-side encryption.</li>
                  <li><strong>Authentication:</strong> Passwords are never stored in plaintext; Firebase Authentication hashes credentials with salted scrypt/PBKDF2 algorithms.</li>
                </ul>
              </div>

              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary, #212121)' }}>
                  3. Strict Household Multi-Tenant Database Isolation
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                  Every household on HomeHub is isolated via dedicated <code>FamilyID</code> multi-tenant security rules. Firestore Security Rules enforce that no user can query, read, or modify documents outside their authenticated household code.
                </p>
              </div>

              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary, #212121)' }}>
                  4. Minor & Child Data Protection
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>
                  In compliance with POPIA Section 35 and GDPR Article 8, child accounts (under 18 years of age) can only be created or bound to a household with explicit authorization from the Household Head/Parent. Child telemetry is restricted strictly to verified household members.
                </p>
              </div>
            </div>
          </motion.article>
        )}
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
}
