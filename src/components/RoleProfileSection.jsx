import React, { useState } from 'react';
import { 
  ShieldCheck, 
  Users, 
  Lock, 
  Award, 
  Star 
} from 'lucide-react';

export default function RoleProfileSection({ role, familyId }) {
  const isAdmin = role === 'Admin' || role === 'Parent';

  // Admin Controls State
  const [requireChoreApproval, setRequireChoreApproval] = useState(true);
  const [hideBudgetFromKids, setHideBudgetFromKids] = useState(true);

  // Child Gamified State
  const [selectedAvatarBadge, setSelectedAvatarBadge] = useState('🌟 Star Explorer');

  if (isAdmin) {
    return (
      <section style={styles.roleContainer}>
        <div style={styles.badgeHeader}>
          <ShieldCheck size={20} color="#2E7D32" />
          <h2 style={styles.roleTitle}>Parental Controls & Household Administration</h2>
        </div>
        <p style={styles.roleDesc}>
          As an Admin, you have full privileges over chore approvals, budget visibility, and household membership[cite: 9].
        </p>

        <div style={styles.cardGroup}>
          <div style={styles.adminOption}>
            <div>
              <strong style={styles.optionLabel}>Chore Approval Requirement</strong>
              <p style={styles.optionSub}>Require parents to inspect chores before marking them complete</p>
            </div>
            <input
              type="checkbox"
              checked={requireChoreApproval}
              onChange={(e) => setRequireChoreApproval(e.target.checked)}
              style={styles.checkbox}
            />
          </div>

          <div style={styles.adminOption}>
            <div>
              <strong style={styles.optionLabel}>Restricted Financial Data (Budget Shield)</strong>
              <p style={styles.optionSub}>Hide ledger entries and bank balances from child accounts[cite: 9]</p>
            </div>
            <input
              type="checkbox"
              checked={hideBudgetFromKids}
              onChange={(e) => setHideBudgetFromKids(e.target.checked)}
              style={styles.checkbox}
            />
          </div>

          <div style={styles.managementBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={16} color="#2E7D32" />
              <strong style={{ fontSize: '13px', color: '#1E1B4B' }}>Household Invitation Code</strong>
            </div>
            <div style={styles.codeSnippet}>{familyId || 'FAM-DEFAULT'}</div>
            <span style={styles.helperNotice}>Share this code with family members to let them join this hub[cite: 5, 6].</span>
          </div>
        </div>
      </section>
    );
  }

  // Child / Member View
  return (
    <section style={styles.roleContainer}>
      <div style={styles.badgeHeader}>
        <Award size={20} color="#FB8C00" />
        <h2 style={styles.roleTitle}>Child Profile & Achievement Hub</h2>
      </div>
      <p style={styles.roleDesc}>
        Track your chore achievements, active streaks, and profile badges.
      </p>

      {/* Gamification Metric Badges */}
      <div style={styles.statsRow}>
        <div style={styles.statBox}>
          <Star size={24} color="#FB8C00" />
          <div>
            <h3 style={styles.statNumber}>180 pts</h3>
            <p style={styles.statLabel}>Chore Points Earned</p>
          </div>
        </div>
        <div style={styles.statBox}>
          <Award size={24} color="#2E7D32" />
          <div>
            <h3 style={styles.statNumber}>5-Day</h3>
            <p style={styles.statLabel}>Clean Streak</p>
          </div>
        </div>
      </div>

      {/* Avatar Badge Customizer */}
      <div style={styles.childSection}>
        <label style={styles.fieldLabel}>Choose Your Household Title</label>
        <div style={styles.badgePicker}>
          {['🌟 Star Explorer', '🚀 Task Champion', '🎨 Creative Helper'].map((badge) => (
            <button
              key={badge}
              type="button"
              onClick={() => setSelectedAvatarBadge(badge)}
              style={{
                ...styles.badgeChoice,
                backgroundColor: selectedAvatarBadge === badge ? '#EDE7F6' : '#FFFFFF',
                borderColor: selectedAvatarBadge === badge ? '#4C1D95' : '#E0E0E0',
                color: selectedAvatarBadge === badge ? '#4C1D95' : '#757575',
              }}
            >
              {badge}
            </button>
          ))}
        </div>
      </div>

      {/* Parental Restriction Notice */}
      <div style={styles.restrictedNotice}>
        <Lock size={16} color="#757575" />
        <div>
          <strong style={{ fontSize: '12px', color: '#616161' }}>Parental Lock Active</strong>
          <p style={{ fontSize: '11px', color: '#757575', margin: 0 }}>
            Household budgets, chore creation, and member management can only be modified by Parents[cite: 9].
          </p>
        </div>
      </div>
    </section>
  );
}

const styles = {
  roleContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: '12px',
    padding: '1.25rem',
    border: '1px solid #E2E8F0',
  },
  badgeHeader: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' },
  roleTitle: { fontSize: '15px', fontWeight: '700', color: '#1E1B4B', margin: 0 },
  roleDesc: { fontSize: '12px', color: '#64748B', margin: '0 0 16px 0' },
  cardGroup: { display: 'flex', flexDirection: 'column', gap: '12px' },
  adminOption: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: '12px',
    borderRadius: '8px',
    border: '1px solid #E2E8F0',
  },
  optionLabel: { fontSize: '13px', color: '#1E1B4B' },
  optionSub: { fontSize: '11px', color: '#757575', margin: '2px 0 0 0' },
  checkbox: { width: '18px', height: '18px', accentColor: '#2E7D32', cursor: 'pointer' },
  managementBox: {
    backgroundColor: '#FFFFFF',
    padding: '12px',
    borderRadius: '8px',
    border: '1px solid #E2E8F0',
  },
  codeSnippet: {
    display: 'inline-block',
    fontSize: '14px',
    fontWeight: '800',
    letterSpacing: '1px',
    color: '#2E7D32',
    backgroundColor: '#E8F5E9',
    padding: '4px 10px',
    borderRadius: '4px',
    margin: '6px 0',
  },
  helperNotice: { display: 'block', fontSize: '11px', color: '#757575' },
  statsRow: { display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' },
  statBox: {
    flex: 1,
    minWidth: '140px',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    backgroundColor: '#FFFFFF',
    padding: '12px',
    borderRadius: '8px',
    border: '1px solid #E2E8F0',
  },
  statNumber: { fontSize: '16px', fontWeight: '800', color: '#1E1B4B', margin: 0 },
  statLabel: { fontSize: '11px', color: '#757575', margin: 0 },
  childSection: { marginBottom: '14px' },
  fieldLabel: { fontSize: '12px', fontWeight: '600', color: '#334155', display: 'block', marginBottom: '6px' },
  badgePicker: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  badgeChoice: {
    border: '1px solid',
    borderRadius: '20px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  restrictedNotice: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#EEEEEE',
    padding: '10px 12px',
    borderRadius: '8px',
    marginTop: '10px',
  },
};