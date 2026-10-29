import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Home, 
  Save, 
  CheckCircle2, 
  LogOut, 
  Camera, 
  ShieldCheck, 
  DownloadCloud, 
  UserCheck, 
  UserX, 
  UserPlus, 
  Loader2,
  Database,
  ArrowRightLeft,
  FileText,
  Lock,
  ExternalLink
} from 'lucide-react';
import { auth, db } from '../firebase/firebaseConfig';
import { 
  doc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  addDoc,
  collection, 
  query, 
  where, 
  onSnapshot, 
  writeBatch, 
  serverTimestamp 
} from 'firebase/firestore';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { uploadProfilePicture } from '../utils/storageService';

export default function Profile() {
  const navigate = useNavigate();
  const { isDark, setTheme } = useTheme();
  const { userProfile, refreshProfile, logout } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();

  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  // Avatar upload state
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);

  // Admin Section States
  const [householdMembers, setHouseholdMembers] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [backupStatus, setBackupStatus] = useState('idle'); // 'idle' | 'backing-up' | 'success' | 'error'
  const [backupSummary, setBackupSummary] = useState(null);
  const [actionProcessingId, setActionProcessingId] = useState(null);

  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID;
  const isAdmin = userProfile?.role === 'Admin' || userProfile?.role === 'Parent';

  // 1. Fetch User Data
  useEffect(() => {
    const fetchUserData = async () => {
      const user = auth.currentUser;
      if (!user) {
        navigate('/login');
        return;
      }

      try {
        const docSnap = await getDoc(doc(db, 'users', user.uid));
        if (docSnap.exists()) {
          const data = docSnap.data();
          setProfile(data);
          setFullName(data.fullName || user.displayName || '');
          if (data.photoURL) setAvatarPreview(data.photoURL);
          if (data.settings) {
            setNotificationsEnabled(data.settings.notifications ?? true);
            if (typeof data.settings.darkMode === 'boolean') {
              setTheme(data.settings.darkMode ? 'dark' : 'light');
            }
          }
        }
      } catch (err) {
        console.error('Failed to load profile details:', err);
      }
    };

    fetchUserData();
  }, [navigate, setTheme]);

  // 2. Real-time Listener for Household Members (Privilege Delegation)
  useEffect(() => {
    if (!activeFamilyId || !isAdmin) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('familyId', '==', activeFamilyId));
    const q2 = query(usersRef, where('FamilyID', '==', activeFamilyId));

    const handleDocs = (snap) => {
      const memberMap = new Map();
      snap.docs.forEach((d) => {
        const data = d.data();
        memberMap.set(d.id, {
          id: d.id,
          uid: d.id,
          fullName: data.fullName || data.displayName || data.email?.split('@')[0] || 'Member',
          email: data.email || 'No email',
          role: data.role || 'Member',
          photoURL: data.photoURL || null,
          points: data.rewardPoints ?? data.points ?? 0,
        });
      });
      return memberMap;
    };

    let map1 = new Map();
    let map2 = new Map();

    const merge = () => {
      const merged = new Map([...map1, ...map2]);
      setHouseholdMembers(Array.from(merged.values()));
    };

    const unsub1 = onSnapshot(q1, (snap) => {
      map1 = handleDocs(snap);
      merge();
    }, (err) => console.warn('Household members query error:', err));

    const unsub2 = onSnapshot(q2, (snap) => {
      map2 = handleDocs(snap);
      merge();
    }, () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [activeFamilyId, isAdmin]);

  // 3. Real-time Listener for Pending Join Requests
  useEffect(() => {
    if (!activeFamilyId || !isAdmin) return;

    const q = query(
      collection(db, 'joinRequests'),
      where('familyId', '==', activeFamilyId),
      where('status', '==', 'pending')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const fetched = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setPendingRequests(fetched);
      },
      (err) => console.warn('Pending requests error:', err)
    );

    return () => unsub();
  }, [activeFamilyId, isAdmin]);

  // 4. Handle Avatar Upload via storageService
  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const user = auth.currentUser;
    if (!user) {
      showError('No active user session found.');
      return;
    }

    const localUrl = URL.createObjectURL(file);
    setAvatarPreview(localUrl);
    setAvatarUploading(true);

    try {
      const { downloadURL } = await uploadProfilePicture(user.uid, file);
      setAvatarPreview(downloadURL);
      if (refreshProfile) await refreshProfile();
      showSuccess('Profile photo updated successfully! 📸');
    } catch (err) {
      console.error('Avatar upload failed:', err);
      showError(err.message || 'Failed to upload profile picture.');
      setAvatarPreview(profile?.photoURL || null);
    } finally {
      setAvatarUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // 5. Update Profile Settings (Name, Preferences)
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    setSaving(true);
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, {
        fullName: fullName.trim(),
        'settings.notifications': notificationsEnabled,
        'settings.darkMode': isDark,
        updatedAt: serverTimestamp(),
      });

      showSuccess('Profile settings saved successfully!');
      if (refreshProfile) await refreshProfile();
    } catch (err) {
      console.error(err);
      showError('Error updating profile: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // 6. Admin Approve Join Request via Atomic writeBatch (Phase 1 Fix)
  const handleApproveRequest = async (request) => {
    if (!activeFamilyId) {
      showError('Active household familyId is null or missing. Cannot approve request.');
      return;
    }

    const applicantUid = request.userId;
    if (!applicantUid) {
      showError('Applicant UID missing from join request.');
      return;
    }

    setActionProcessingId(request.id);
    try {
      const batch = writeBatch(db);

      // 1. joinRequests/{requestId} updates to { status: 'approved', approvedAt: serverTimestamp() }
      const reqRef = doc(db, 'joinRequests', request.id);
      batch.update(reqRef, {
        status: 'approved',
        approvedAt: serverTimestamp(),
      });

      // 2. users/{applicantUid} updates to { familyId: targetFamilyId, FamilyID: targetFamilyId, role: 'Member', updatedAt: serverTimestamp() }
      const applicantRef = doc(db, 'users', applicantUid);
      batch.update(applicantRef, {
        familyId: activeFamilyId,
        FamilyID: activeFamilyId,
        role: 'Member',
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showSuccess(`Approved ${request.fullName || 'Member'} into household ${activeFamilyId}! 🎉`);
    } catch (err) {
      console.error('Approval batch failed:', err);
      showError('Failed to approve request: ' + (err.message || 'Permission denied'));
    } finally {
      setActionProcessingId(null);
    }
  };

  // Admin Decline Join Request
  const handleDeclineRequest = async (request) => {
    setActionProcessingId(request.id);
    try {
      const reqRef = doc(db, 'joinRequests', request.id);
      await updateDoc(reqRef, {
        status: 'rejected',
        reviewedBy: auth.currentUser?.uid || 'admin',
        updatedAt: serverTimestamp(),
      });
      showSuccess(`Declined join request from ${request.fullName || 'Applicant'}.`);
    } catch (err) {
      console.error('Decline failed:', err);
      showError('Failed to decline request: ' + err.message);
    } finally {
      setActionProcessingId(null);
    }
  };

  // 7. Admin Privilege Delegation Toggle
  const handleToggleMemberRole = async (targetMember) => {
    const isTargetAdmin = targetMember.role === 'Admin' || targetMember.role === 'Parent';
    const nextRole = isTargetAdmin ? 'Member' : 'Admin';

    if (isTargetAdmin) {
      const adminCount = householdMembers.filter(
        (m) => m.role === 'Admin' || m.role === 'Parent'
      ).length;

      if (adminCount <= 1) {
        showWarning('Cannot demote yourself: at least one Administrator is required in the household.');
        return;
      }
    }

    const confirmMsg = isTargetAdmin
      ? `Demote ${targetMember.fullName} to standard Member? They will lose administrative controls.`
      : `Promote ${targetMember.fullName} to Household Administrator?`;

    if (!window.confirm(confirmMsg)) return;

    setActionProcessingId(targetMember.id);
    try {
      await updateDoc(doc(db, 'users', targetMember.id), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      showSuccess(`Updated ${targetMember.fullName}'s role to ${nextRole}!`);
      if (refreshProfile) await refreshProfile();
    } catch (err) {
      console.error('Role update failed:', err);
      showError('Failed to update member role: ' + err.message);
    } finally {
      setActionProcessingId(null);
    }
  };

  // 8. Downloadable JSON Database Backup (Phase 4 Requirement 9)
  const handleGenerateBackup = async () => {
    if (!activeFamilyId) {
      showError('No active household to backup.');
      return;
    }

    setBackupStatus('backing-up');
    try {
      const user = auth.currentUser;
      const adminName = userProfile?.fullName || user?.displayName || user?.email || 'Admin';

      // 1. Query FamilyAccount
      const familyDocSnap = await getDoc(doc(db, 'FamilyAccount', activeFamilyId));
      const familyAccountData = familyDocSnap.exists() ? { id: familyDocSnap.id, ...familyDocSnap.data() } : { familyId: activeFamilyId };

      // 2. Query Users linked to familyId
      const usersSnap1 = await getDocs(query(collection(db, 'users'), where('familyId', '==', activeFamilyId)));
      const usersSnap2 = await getDocs(query(collection(db, 'users'), where('FamilyID', '==', activeFamilyId)));
      const usersMap = new Map();
      usersSnap1.docs.forEach((d) => usersMap.set(d.id, { id: d.id, ...d.data() }));
      usersSnap2.docs.forEach((d) => usersMap.set(d.id, { id: d.id, ...d.data() }));
      const usersData = Array.from(usersMap.values());

      // 3. Query Chores
      const choresSnap1 = await getDocs(query(collection(db, 'chores'), where('familyId', '==', activeFamilyId)));
      const choresSnap2 = await getDocs(query(collection(db, 'chores'), where('FamilyID', '==', activeFamilyId)));
      const choresMap = new Map();
      choresSnap1.docs.forEach((d) => choresMap.set(d.id, { id: d.id, ...d.data() }));
      choresSnap2.docs.forEach((d) => choresMap.set(d.id, { id: d.id, ...d.data() }));
      const choresData = Array.from(choresMap.values());

      // 4. Query Transactions (and legacy expenses)
      const txSnap1 = await getDocs(query(collection(db, 'transactions'), where('familyId', '==', activeFamilyId)));
      const txSnap2 = await getDocs(query(collection(db, 'transactions'), where('FamilyID', '==', activeFamilyId)));
      const expSnap1 = await getDocs(query(collection(db, 'expenses'), where('familyId', '==', activeFamilyId)));
      const expSnap2 = await getDocs(query(collection(db, 'expenses'), where('FamilyID', '==', activeFamilyId)));
      const txMap = new Map();
      txSnap1.docs.forEach((d) => txMap.set(d.id, { id: d.id, ...d.data() }));
      txSnap2.docs.forEach((d) => txMap.set(d.id, { id: d.id, ...d.data() }));
      expSnap1.docs.forEach((d) => txMap.set(d.id, { id: d.id, ...d.data() }));
      expSnap2.docs.forEach((d) => txMap.set(d.id, { id: d.id, ...d.data() }));
      const transactionsData = Array.from(txMap.values());

      // 5. Query Health Records
      const healthSnap1 = await getDocs(query(collection(db, 'healthRecords'), where('familyId', '==', activeFamilyId)));
      const healthSnap2 = await getDocs(query(collection(db, 'healthRecords'), where('FamilyID', '==', activeFamilyId)));
      const healthMap = new Map();
      healthSnap1.docs.forEach((d) => healthMap.set(d.id, { id: d.id, ...d.data() }));
      healthSnap2.docs.forEach((d) => healthMap.set(d.id, { id: d.id, ...d.data() }));
      const healthRecordsData = Array.from(healthMap.values());

      // 6. Query Safe Zones
      const safeZonesSnap1 = await getDocs(query(collection(db, 'safeZones'), where('familyId', '==', activeFamilyId)));
      const safeZonesSnap2 = await getDocs(query(collection(db, 'safeZones'), where('FamilyID', '==', activeFamilyId)));
      const safeZonesMap = new Map();
      safeZonesSnap1.docs.forEach((d) => safeZonesMap.set(d.id, { id: d.id, ...d.data() }));
      safeZonesSnap2.docs.forEach((d) => safeZonesMap.set(d.id, { id: d.id, ...d.data() }));
      const safeZonesData = Array.from(safeZonesMap.values());

      // 7. Query Calendar Events
      const calendarSnap1 = await getDocs(query(collection(db, 'calendarEvents'), where('familyId', '==', activeFamilyId)));
      const calendarSnap2 = await getDocs(query(collection(db, 'calendarEvents'), where('FamilyID', '==', activeFamilyId)));
      const calendarMap = new Map();
      calendarSnap1.docs.forEach((d) => calendarMap.set(d.id, { id: d.id, ...d.data() }));
      calendarSnap2.docs.forEach((d) => calendarMap.set(d.id, { id: d.id, ...d.data() }));
      const calendarEventsData = Array.from(calendarMap.values());

      const totalRecordCount = 1 + usersData.length + choresData.length + transactionsData.length + healthRecordsData.length + safeZonesData.length + calendarEventsData.length;
      const exportTimestamp = new Date().toISOString();

// Sanitize Firestore Timestamp objects into ISO strings to prevent circular JSON serialization issues
      const sanitizeData = (items) => {
        if (!Array.isArray(items)) return [];
        return items.map((item) => {
          if (!item || typeof item !== 'object') return item;
          const sanitized = {};
          for (const [key, value] of Object.entries(item)) {
            sanitized[key] =
              value && typeof value.toDate === 'function'
                ? value.toDate().toISOString()
                : value;
          }
          return sanitized;
        });
      };

      // Structure into strict specification payload format
      const backupData = {
        metadata: {
          familyId: activeFamilyId,
          exportedAt: exportTimestamp,
          exportedBy: adminName,
          totalRecords: totalRecordCount,
        },
        data: {
          FamilyAccount: sanitizeData(familyAccountData),
          users: sanitizeData(usersData),
          chores: sanitizeData(choresData),
          transactions: sanitizeData(transactionsData),
          healthRecords: sanitizeData(healthRecordsData),
          safeZones: sanitizeData(safeZonesData),
          calendarEvents: sanitizeData(calendarEventsData),
        },
      };

      // 1. Trigger downloadable blob
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `HomeHub_Backup_${userProfile?.familyId || activeFamilyId}_${Date.now()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Revoke blob URL with a small timeout so the browser download stream initiates cleanly
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      // 2. Write audit record to databaseBackups collection (non-blocking)
      try {
        await addDoc(collection(db, 'databaseBackups'), {
          familyId: activeFamilyId,
          FamilyID: activeFamilyId,
          exportedBy: adminName,
          adminUid: user?.uid || auth.currentUser?.uid || '',
          totalRecords: totalRecordCount,
          exportedAt: serverTimestamp(),
          createdAt: serverTimestamp(),
        });
      } catch (auditErr) {
        console.warn('Backup audit log could not be saved to Firestore (check databaseBackups security rules):', auditErr);
      }

      setBackupStatus('success');
      setBackupSummary({
        recordCount: totalRecordCount,
        users: usersData.length,
        chores: choresData.length,
        transactions: transactionsData.length,
        health: healthRecordsData.length,
        safeZones: safeZonesData.length,
        calendarEvents: calendarEventsData.length,
        time: new Date().toLocaleTimeString(),
      });

      showSuccess(`Household database backup successfully downloaded! (${totalRecordCount} records exported) 💾`);
    } catch (err) {
      console.error('Backup generation error:', err);
      setBackupStatus('error');
      showError('Database backup failed: ' + (err.message || 'Firestore error'));
    }
  };

  const handleLogout = async () => {
    await logout();
    showSuccess('Signed out of HomeHub.');
    navigate('/login');
  };

  const userInitials = (fullName || userProfile?.fullName || 'User')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  const activePhoto = avatarPreview || profile?.photoURL || userProfile?.photoURL;

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={styles.badge}>{userProfile?.role || 'Member'} Account</span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Household: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{activeFamilyId || 'Not set'}</strong>
            </span>
          </div>
          <h1 style={styles.title}>Profile & Household Settings</h1>
          <p style={styles.subtitle}>
            Manage profile photo, preferences, administrative privileges, legal compliance, and database backups.
          </p>
        </div>

        <button onClick={handleLogout} style={styles.logoutBtn} className="touch-target">
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </div>

      <div style={styles.profileLayoutGrid}>
        {/* Left Column: Avatar & User Information */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={styles.card}>
            <h3 style={styles.cardTitle}>Identity & Avatar</h3>
            <p style={styles.cardDesc}>
              Upload a profile photo (PNG, JPG, WEBP under 5MB) to represent you across the household.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '20px 0' }}>
              <div style={{ position: 'relative' }}>
                <div style={styles.avatarLarge}>
                  {activePhoto ? (
                    <img
                      src={activePhoto}
                      alt={fullName || 'Avatar'}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    userInitials
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarUploading}
                  style={styles.avatarCameraBtn}
                  title="Upload profile picture"
                  aria-label="Upload profile picture"
                  className="touch-target"
                >
                  {avatarUploading ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarChange}
                  style={{ display: 'none' }}
                />
              </div>

              <div style={{ marginTop: '14px', textAlign: 'center' }}>
                <h4 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
                  {fullName || userProfile?.fullName || 'Family Member'}
                </h4>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                  {auth.currentUser?.email}
                </span>
              </div>
            </div>

            {/* Edit Profile Form */}
            <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={styles.formLabel}>Full Legal Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  style={styles.formInput}
                />
              </div>

              <div>
                <label style={styles.formLabel}>Email Address</label>
                <input
                  type="email"
                  disabled
                  value={auth.currentUser?.email || ''}
                  style={{ ...styles.formInput, opacity: 0.65, cursor: 'not-allowed' }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 0' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary, #212121)' }}>
                  Push Notifications
                </span>
                <input
                  type="checkbox"
                  checked={notificationsEnabled}
                  onChange={(e) => setNotificationsEnabled(e.target.checked)}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--color-primary, #2E7D32)' }}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                style={styles.primaryButton}
                className="touch-target"
              >
                <Save size={16} style={{ marginRight: '6px' }} />
                {saving ? 'Saving Changes...' : 'Save Profile Changes'}
              </button>
            </form>
          </div>

          {/* Legal, Privacy & Compliance Section */}
          <div style={styles.card}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <ShieldCheck size={18} color="var(--color-primary, #2E7D32)" />
              <h3 style={styles.cardTitle}>Legal, Privacy & Compliance</h3>
            </div>
            <p style={styles.cardDesc}>
              Review statutory POPIA and GDPR compliance documents, data subject rights, and platform terms.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px' }}>
              <Link
                to="/terms-and-privacy"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                  color: 'var(--text-primary, #212121)',
                  textDecoration: 'none',
                  fontSize: '13px',
                  fontWeight: 600,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileText size={16} color="var(--color-primary, #2E7D32)" />
                  <span>Terms of Use & Privacy Policy</span>
                </div>
                <ExternalLink size={14} color="var(--text-secondary, #757575)" />
              </Link>

              <Link
                to="/compliance"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                  color: 'var(--text-primary, #212121)',
                  textDecoration: 'none',
                  fontSize: '13px',
                  fontWeight: 600,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Lock size={16} color="#0284C7" />
                  <span>POPIA / GDPR Compliance Charter</span>
                </div>
                <ExternalLink size={14} color="var(--text-secondary, #757575)" />
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column: Admin Tools or Household Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {isAdmin ? (
            <>
              {/* ADMIN TOOL 1: PENDING HOUSEHOLD JOIN REQUESTS */}
              <div style={styles.card}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <UserPlus size={18} color="var(--color-primary, #2E7D32)" />
                    <h3 style={styles.cardTitle}>Pending Household Requests ({pendingRequests.length})</h3>
                  </div>
                  {pendingRequests.length > 0 && (
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#FB8C00', backgroundColor: 'rgba(251, 140, 0, 0.1)', padding: '2px 8px', borderRadius: '10px' }}>
                      Action Required
                    </span>
                  )}
                </div>

                <p style={styles.cardDesc}>
                  Review and approve members requesting to join household <strong>{activeFamilyId}</strong> via atomic batch update.
                </p>

                {pendingRequests.length === 0 ? (
                  <div style={styles.emptyInlineState}>
                    <CheckCircle2 size={24} color="var(--color-primary, #2E7D32)" style={{ opacity: 0.5, marginBottom: '4px' }} />
                    <span style={{ fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
                      No pending join requests at this time.
                    </span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
                    {pendingRequests.map((req) => (
                      <div key={req.id} style={styles.requestItem}>
                        <div>
                          <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                            {req.fullName || 'Applicant'}
                          </div>
                          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary, #757575)' }}>
                            {req.email}
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            onClick={() => handleApproveRequest(req)}
                            disabled={actionProcessingId === req.id}
                            style={styles.approveBtn}
                            className="touch-target"
                          >
                            <UserCheck size={15} style={{ marginRight: '4px' }} />
                            {actionProcessingId === req.id ? 'Approving...' : 'Approve'}
                          </button>

                          <button
                            onClick={() => handleDeclineRequest(req)}
                            disabled={actionProcessingId === req.id}
                            style={styles.declineBtn}
                            className="touch-target"
                          >
                            <UserX size={15} style={{ marginRight: '4px' }} />
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ADMIN TOOL 2: HOUSEHOLD PRIVILEGE DELEGATION */}
              <div style={styles.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <ShieldCheck size={18} color="var(--color-primary, #2E7D32)" />
                  <h3 style={styles.cardTitle}>Household Privilege Delegation</h3>
                </div>

                <p style={styles.cardDesc}>
                  Promote members to Admin or delegate domestic responsibilities. At least one administrator is required.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '14px' }}>
                  {householdMembers.map((member) => {
                    const isTargetAdmin = member.role === 'Admin' || member.role === 'Parent';

                    return (
                      <div key={member.id} style={styles.memberRow}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '50%',
                              backgroundColor: isTargetAdmin ? 'var(--color-primary, #2E7D32)' : '#0284C7',
                              color: '#FFFFFF',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                              fontSize: '12px',
                              overflow: 'hidden',
                            }}
                          >
                            {member.photoURL ? (
                              <img src={member.photoURL} alt={member.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              member.fullName.substring(0, 2).toUpperCase()
                            )}
                          </div>

                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                              {member.fullName} {member.id === auth.currentUser?.uid ? '(You)' : ''}
                            </div>
                            <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                              Current Role: <strong>{member.role}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Interactive Role Toggle Button */}
                        <button
                          onClick={() => handleToggleMemberRole(member)}
                          disabled={actionProcessingId === member.id}
                          className="touch-target"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '6px 12px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-color, #E2E8F0)',
                            backgroundColor: isTargetAdmin ? 'rgba(239, 68, 68, 0.08)' : 'rgba(46, 125, 50, 0.08)',
                            color: isTargetAdmin ? '#EF4444' : 'var(--color-primary, #2E7D32)',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <ArrowRightLeft size={13} />
                          <span>{isTargetAdmin ? 'Demote to Member' : 'Promote to Admin'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ADMIN TOOL 3: MANUAL DATABASE BACKUP & DIRECT DOWNLOAD (Requirement 9) */}
              <div style={styles.card}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Database size={18} color="var(--color-primary, #2E7D32)" />
                  <h3 style={styles.cardTitle}>Manual Database Backup Utility</h3>
                </div>

                <p style={styles.cardDesc}>
                  Export an immutable, structured JSON snapshot of all household records across FamilyAccount, users, chores, transactions, healthRecords, safeZones, and calendarEvents.
                </p>

                {backupSummary && (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: '12px',
                      backgroundColor: 'rgba(46, 125, 50, 0.08)',
                      border: '1px solid rgba(46, 125, 50, 0.25)',
                      fontSize: '12px',
                      color: 'var(--text-primary, #212121)',
                      margin: '14px 0',
                    }}
                  >
                    <div style={{ fontWeight: 700, color: 'var(--color-primary, #2E7D32)', marginBottom: '4px' }}>
                      Snapshot Generated at {backupSummary.time}
                    </div>
                    <div>
                      Exported <strong>{backupSummary.recordCount}</strong> total records ({backupSummary.users} members, {backupSummary.chores} chores, {backupSummary.transactions} transactions, {backupSummary.health} health logs, {backupSummary.safeZones} safe zones, {backupSummary.calendarEvents} calendar events).
                    </div>
                  </div>
                )}

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleGenerateBackup}
                  disabled={backupStatus === 'backing-up'}
                  className="touch-target"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    width: '100%',
                    padding: '12px 18px',
                    borderRadius: '12px',
                    border: 'none',
                    backgroundColor: 'var(--color-primary, #2E7D32)',
                    color: '#FFFFFF',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    cursor: backupStatus === 'backing-up' ? 'wait' : 'pointer',
                    boxShadow: '0 4px 12px rgba(46, 125, 50, 0.25)',
                    marginTop: '12px',
                  }}
                >
                  {backupStatus === 'backing-up' ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Gathering All Household Records...</span>
                    </>
                  ) : (
                    <>
                      <DownloadCloud size={17} />
                      <span>Generate Household Backup (.JSON)</span>
                    </>
                  )}
                </motion.button>
              </div>
            </>
          ) : (
            /* Member Household Info Card */
            <div style={styles.card}>
              <h3 style={styles.cardTitle}>Household Membership</h3>
              <p style={styles.cardDesc}>
                You are currently a recognized <strong>Member</strong> of household <strong>{activeFamilyId}</strong>.
              </p>
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  marginTop: '12px',
                }}
              >
                <Home size={22} color="var(--color-primary, #2E7D32)" />
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                    Active Family Code: {activeFamilyId}
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                    Contact your Household Administrator for privilege elevation or domestic ledger access.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    width: '100%',
    maxWidth: '1200px',
    margin: '0 auto',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: '16px',
  },
  title: {
    fontSize: '24px',
    fontWeight: 800,
    color: 'var(--text-primary, #212121)',
    margin: '0 0 4px 0',
  },
  subtitle: {
    fontSize: '13px',
    color: 'var(--text-secondary, #757575)',
    margin: 0,
  },
  badge: {
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: 'var(--color-primary, #2E7D32)',
    backgroundColor: 'rgba(46, 125, 50, 0.12)',
    padding: '3px 8px',
    borderRadius: '6px',
  },
  logoutBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '8px 16px',
    borderRadius: '10px',
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    color: '#EF4444',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  profileLayoutGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
    gap: '20px',
  },
  card: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '16px',
    padding: '20px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
  },
  cardTitle: {
    margin: '0 0 4px 0',
    fontSize: '16px',
    fontWeight: 700,
    color: 'var(--text-primary, #212121)',
  },
  cardDesc: {
    margin: 0,
    fontSize: '12.5px',
    color: 'var(--text-secondary, #757575)',
    lineHeight: 1.45,
  },
  avatarLarge: {
    width: '92px',
    height: '92px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '28px',
    fontWeight: 800,
    overflow: 'hidden',
    boxShadow: '0 4px 16px rgba(46, 125, 50, 0.25)',
  },
  avatarCameraBtn: {
    position: 'absolute',
    bottom: '0px',
    right: '0px',
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    border: '2px solid var(--bg-surface, #FFFFFF)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
  },
  formLabel: {
    display: 'block',
    fontSize: '12px',
    fontWeight: 700,
    color: 'var(--text-secondary, #757575)',
    marginBottom: '6px',
  },
  formInput: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '10px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    fontSize: '13.5px',
    boxSizing: 'border-box',
  },
  primaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '12px',
    padding: '10px 18px',
    fontWeight: 700,
    fontSize: '13px',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(46, 125, 50, 0.25)',
  },
  emptyInlineState: {
    padding: '24px 12px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    borderRadius: '12px',
    border: '1px dashed var(--border-color, #E2E8F0)',
    marginTop: '10px',
  },
  requestItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 14px',
    borderRadius: '12px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E2E8F0)',
    flexWrap: 'wrap',
    gap: '10px',
  },
  approveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  declineBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    backgroundColor: 'transparent',
    color: '#EF4444',
    border: '1px solid #EF4444',
    borderRadius: '8px',
    padding: '6px 12px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  memberRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 12px',
    borderRadius: '12px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E2E8F0)',
    flexWrap: 'wrap',
    gap: '10px',
  },
};
