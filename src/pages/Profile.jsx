import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  User, 
  Mail, 
  Home, 
  Bell, 
  Moon, 
  Save, 
  CheckCircle2, 
  AlertCircle,
  LogOut
} from 'lucide-react';
import { auth, db } from '../firebase/firebaseConfig';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import RoleProfileSection from '../components/RoleProfileSection';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Profile() {
  const navigate = useNavigate();
  const { isDark, setTheme } = useTheme();
  const { logout } = useAuth();
  const { showSuccess, showError } = useToast();

  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    const fetchUserData = async () => {
      const user = auth.currentUser;
      if (!user) {
        // If dev bypass session
        if (sessionStorage.getItem('admin_bypass') === 'true') {
          setProfile({
            fullName: 'System Administrator (Dev Bypass)',
            email: 'admin@homehub.com',
            familyId: 'FAM-DEFAULT',
            role: 'Admin'
          });
          setFullName('System Administrator (Dev Bypass)');
          setLoading(false);
          return;
        }
        navigate('/login');
        return;
      }

      try {
        const docSnap = await getDoc(doc(db, 'users', user.uid));
        if (docSnap.exists()) {
          const data = docSnap.data();
          setProfile(data);
          setFullName(data.fullName || '');
          if (data.settings) {
            setNotificationsEnabled(data.settings.notifications ?? true);
            if (typeof data.settings.darkMode === 'boolean') {
              setTheme(data.settings.darkMode ? 'dark' : 'light');
            }
          }
        }
      } catch (err) {
        console.error('Failed to load profile details:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [navigate, setTheme]);

  const handleDarkModeToggle = (checked) => {
    setTheme(checked ? 'dark' : 'light');
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!auth.currentUser) {
      showSuccess('Preferences saved in local session.');
      return;
    }

    setSaving(true);
    setStatusMessage({ text: '', type: '' });

    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, {
        fullName: fullName.trim(),
        'settings.notifications': notificationsEnabled,
        'settings.darkMode': isDark,
        updatedAt: serverTimestamp(),
      });

      setStatusMessage({ text: 'Profile and preferences updated successfully!', type: 'success' });
      showSuccess('Profile and preferences updated successfully!');
    } catch (err) {
      console.error(err);
      setStatusMessage({ text: 'Error updating profile. Please try again.', type: 'error' });
      showError('Error updating profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    showSuccess('Signed out of HomeHub. See you soon!');
    navigate('/login');
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div className="skeleton-shimmer" style={{ width: '200px', height: '24px', margin: '0 auto' }} />
      </div>
    );
  }

  return (
    <div style={styles.pageContainer}>
      <div style={styles.profileCard}>
        {/* Profile Card Header */}
        <header style={styles.cardHeader}>
          <div style={styles.avatarLarge}>
            <User size={36} color="#FFFFFF" />
          </div>
          <div style={styles.headerMeta}>
            <h1 style={styles.nameTitle}>{fullName || 'Family User'}</h1>
            <p style={styles.roleSub}>
              {profile?.role === 'Admin' || profile?.role === 'Parent' ? 'Parent / Admin' : 'Child / Member'}
            </p>
          </div>
        </header>

        {statusMessage.text && (
          <div
            style={{
              ...styles.statusBanner,
              backgroundColor: statusMessage.type === 'success' ? 'rgba(46, 125, 50, 0.12)' : 'rgba(239, 68, 68, 0.12)',
              color: statusMessage.type === 'success' ? 'var(--color-primary, #2E7D32)' : '#EF4444',
              borderLeft: `4px solid ${statusMessage.type === 'success' ? 'var(--color-primary, #2E7D32)' : '#EF4444'}`,
            }}
          >
            {statusMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Identity & Account Information */}
        <section style={styles.section}>
          <h2 style={styles.sectionTitle}>Account Details</h2>
          <div style={styles.infoGrid}>
            <div style={styles.infoItem}>
              <Mail size={16} color="var(--text-secondary, #757575)" />
              <div>
                <span style={styles.infoLabel}>Email</span>
                <p style={styles.infoValue}>{profile?.email || auth.currentUser?.email || 'user@homehub.com'}</p>
              </div>
            </div>
            <div style={styles.infoItem}>
              <Home size={16} color="var(--text-secondary, #757575)" />
              <div>
                <span style={styles.infoLabel}>Household Code</span>
                <p style={styles.infoValue}>{profile?.familyId || profile?.FamilyID || 'FAM-DEFAULT'}</p>
              </div>
            </div>
          </div>
        </section>

        {/* User Preferences Form */}
        <form onSubmit={handleSaveSettings} style={styles.section}>
          <h2 style={styles.sectionTitle}>Preferences & Settings</h2>
          
          <div style={styles.formGroup}>
            <label style={styles.fieldLabel}>Display Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              style={styles.textInput}
              required
            />
          </div>

          <div style={styles.toggleRow}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bell size={18} color="var(--text-secondary, #757575)" />
              <div>
                <span style={styles.toggleTitle}>Push & Task Notifications</span>
                <p style={styles.toggleDesc}>Receive chore reminders and household events</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              style={styles.checkbox}
            />
          </div>

          <div style={styles.toggleRow}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Moon size={18} color="var(--text-secondary, #757575)" />
              <div>
                <span style={styles.toggleTitle}>Dark Theme Mode</span>
                <p style={styles.toggleDesc}>Reduce eye fatigue in low-light environments</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={isDark}
              onChange={(e) => handleDarkModeToggle(e.target.checked)}
              style={styles.checkbox}
            />
          </div>

          <motion.button 
            whileTap={{ scale: 0.95 }}
            type="submit" 
            style={styles.saveBtn} 
            disabled={saving}
          >
            <Save size={16} />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </motion.button>
        </form>

        {/* Differentiated Role-Based Section (Admin vs Child) */}
        <RoleProfileSection role={profile?.role} familyId={profile?.familyId || profile?.FamilyID} />

        {/* Logout Section */}
        <div style={{ marginTop: '32px', paddingTop: '20px', borderTop: '1px solid var(--border-color, #E2E8F0)' }}>
          <motion.button
            whileTap={{ scale: 0.96 }}
            whileHover={{ scale: 1.02 }}
            onClick={handleLogout}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '12px 20px',
              borderRadius: '10px',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#EF4444',
              fontWeight: 700,
              fontSize: '14px',
              cursor: 'pointer',
              width: '100%',
              justifyContent: 'center',
            }}
          >
            <LogOut size={18} />
            <span>Log Out of HomeHub</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  pageContainer: {
    padding: '2rem 1.5rem',
    maxWidth: '820px',
    margin: '0 auto',
    width: '100%',
    boxSizing: 'border-box',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    minHeight: '60vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '16px',
    padding: '2rem',
    border: '1px solid var(--border-color, #E2E8F0)',
    boxShadow: '0 4px 18px rgba(0,0,0,0.04)',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    borderBottom: '1px solid var(--border-color, #E2E8F0)',
    paddingBottom: '1.5rem',
    marginBottom: '1.5rem',
  },
  avatarLarge: {
    width: '64px',
    height: '64px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerMeta: { display: 'flex', flexDirection: 'column' },
  nameTitle: { fontSize: '22px', fontWeight: '800', color: 'var(--text-primary, #212121)', margin: '0 0 4px 0' },
  roleSub: { fontSize: '13px', color: 'var(--text-secondary, #757575)', margin: 0, fontWeight: '500' },
  statusBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 14px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    marginBottom: '1.5rem',
  },
  section: {
    marginBottom: '2rem',
    borderBottom: '1px solid var(--border-color, #E2E8F0)',
    paddingBottom: '1.5rem',
  },
  sectionTitle: { fontSize: '16px', fontWeight: '700', color: 'var(--text-primary, #212121)', marginBottom: '12px' },
  infoGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' },
  infoItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    padding: '12px',
    borderRadius: '10px',
    border: '1px solid var(--border-color, #E2E8F0)',
  },
  infoLabel: { fontSize: '11px', color: 'var(--text-secondary, #757575)', textTransform: 'uppercase', fontWeight: '600' },
  infoValue: { fontSize: '14px', fontWeight: '600', color: 'var(--text-primary, #212121)', margin: '2px 0 0 0' },
  formGroup: { marginBottom: '14px' },
  fieldLabel: { fontSize: '12px', fontWeight: '600', color: 'var(--text-primary, #212121)', display: 'block', marginBottom: '6px' },
  textInput: {
    width: '100%',
    height: '42px',
    padding: '0 12px',
    borderRadius: '8px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    boxSizing: 'border-box',
    fontSize: '14px',
  },
  toggleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 0',
  },
  toggleTitle: { fontSize: '13px', fontWeight: '600', color: 'var(--text-primary, #212121)', display: 'block' },
  toggleDesc: { fontSize: '11px', color: 'var(--text-secondary, #757575)', margin: 0 },
  checkbox: { width: '18px', height: '18px', accentColor: 'var(--color-primary, #2E7D32)', cursor: 'pointer' },
  saveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 18px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
    marginTop: '12px',
  },
};