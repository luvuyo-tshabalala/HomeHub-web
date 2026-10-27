import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Mail, 
  Home, 
  Bell, 
  Moon, 
  Save, 
  CheckCircle2, 
  AlertCircle, 
  LogOut, 
  Camera, 
  ShieldCheck, 
  Users, 
  DownloadCloud, 
  UserCheck, 
  UserX, 
  UserPlus, 
  Loader2 
} from 'lucide-react';
import { auth, db, storage } from '../firebase/firebaseConfig';
import { updateProfile } from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  onSnapshot, 
  writeBatch, 
  arrayUnion, 
  serverTimestamp 
} from 'firebase/firestore';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Profile() {
  const navigate = useNavigate();
  const { isDark, setTheme } = useTheme();
  const { userProfile, refreshProfile, logout } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();

  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null);
  const [fullName, setFullName] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ text: '', type: '' });

  // Avatar upload state
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);

  // Admin section states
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
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [navigate, setTheme]);

  // 2. Real-time Listener for Household Members (for Privilege Delegation)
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

  // 3. Real-time Listener for Pending Join Requests (Admin Approval Widget)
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

  // Handle Avatar Image Upload via Firebase Storage
  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate image format and size (< 5MB)
    if (!file.type.startsWith('image/')) {
      showError('Please select a valid image file (PNG, JPG, WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showError('Image size exceeds 5MB limit. Please select a smaller photo.');
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      showError('No active user session.');
      return;
    }

    // Set local preview immediately
    const localUrl = URL.createObjectURL(file);
    setAvatarPreview(localUrl);
    setAvatarUploading(true);

    try {
      const storagePath = `profile_pictures/${user.uid}/${Date.now()}_avatar.jpg`;
      const storageReference = ref(storage, storagePath);

      // Upload to Firebase Storage
      const uploadSnapshot = await uploadBytes(storageReference, file);
      const downloadURL = await getDownloadURL(uploadSnapshot.ref);

      // 1. Update Firebase Auth user photoURL
      await updateProfile(user, { photoURL: downloadURL });

      // 2. Update Firestore user document
      await updateDoc(doc(db, 'users', user.uid), {
        photoURL: downloadURL,
        updatedAt: serverTimestamp(),
      });

      if (refreshProfile) {
        await refreshProfile();
      }

      setAvatarPreview(downloadURL);
      showSuccess('Profile photo updated successfully! 📸');
    } catch (err) {
      console.error('Avatar upload failed:', err);
      showError('Failed to upload profile picture: ' + (err.message || 'Storage error'));
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    if (!auth.currentUser) return;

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
      showSuccess('Profile updated successfully!');
      if (refreshProfile) await refreshProfile();
    } catch (err) {
      console.error(err);
      setStatusMessage({ text: 'Error updating profile. Please try again.', type: 'error' });
      showError('Error updating profile: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Join Request Approval
  const handleApproveRequest = async (request) => {
    setActionProcessingId(request.id);
    try {
      const batch = writeBatch(db);

      // 1. Update request status
      const requestRef = doc(db, 'joinRequests', request.id);
      batch.update(requestRef, {
        status: 'approved',
        reviewedBy: auth.currentUser?.uid || 'admin',
        reviewedAt: serverTimestamp(),
      });

      // 2. Bind applicant user profile to household
      const applicantRef = doc(db, 'users', request.userId);
      batch.update(applicantRef, {
        familyId: activeFamilyId,
        FamilyID: activeFamilyId,
        role: request.requestedRole || 'Member',
        updatedAt: serverTimestamp(),
      });

      // 3. Update FamilyAccount members list
      const familyRef = doc(db, 'FamilyAccount', activeFamilyId);
      batch.update(familyRef, {
        members: arrayUnion(request.userId),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showSuccess(`Approved ${request.fullName || 'Member'} into household! 🎉`);
    } catch (err) {
      console.error('Approval failed:', err);
      showError('Failed to approve request: ' + err.message);
    } finally {
      setActionProcessingId(null);
    }
  };

  // Join Request Rejection
  const handleRejectRequest = async (request) => {
    setActionProcessingId(request.id);
    try {
      const requestRef = doc(db, 'joinRequests', request.id);
      await updateDoc(requestRef, {
        status: 'rejected',
        reviewedBy: auth.currentUser?.uid || 'admin',
        reviewedAt: serverTimestamp(),
      });
      showSuccess(`Declined request from ${request.fullName || 'Applicant'}.`);
    } catch (err) {
      console.error('Reject failed:', err);
      showError('Failed to decline request: ' + err.message);
    } finally {
      setActionProcessingId(null);
    }
  };

  // Administrative Role Delegation (Promote/Demote)
  const handleToggleMemberRole = async (targetMember) => {
    const isTargetAdmin = targetMember.role === 'Admin' || targetMember.role === 'Parent';
    const nextRole = isTargetAdmin ? 'Member' : 'Admin';

    // Prevent self-demotion if sole admin
    if (isTargetAdmin) {
      const adminCount = householdMembers.filter(m => m.role === 'Admin' || m.role === 'Parent').length;
      if (adminCount <= 1) {
        showWarning('Cannot demote yourself or the last remaining Administrator of this household.');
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

  // Manual Database Backup Utility
  const handleManualBackup = async () => {
    if (!activeFamilyId) {
      showError('No active household to backup.');
      return;
    }

    setBackupStatus('backing-up');
    try {
      const user = auth.currentUser;

      // 1. Snapshot Family Metadata
      const familyDocSnap = await getDoc(doc(db, 'FamilyAccount', activeFamilyId));
      const familyMetadata = familyDocSnap.exists() ? familyDocSnap.data() : { familyId: activeFamilyId };

      // 2. Snapshot Household Members
      const membersSnap = await getDocs(query(collection(db, 'users'), where('familyId', '==', activeFamilyId)));
      const membersData = membersSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 3. Snapshot Household Chores
      const choresSnap = await getDocs(query(collection(db, 'chores'), where('familyId', '==', activeFamilyId)));
      const choresData = choresSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 4. Snapshot Health Records
      const healthSnap = await getDocs(query(collection(db, 'healthRecords'), where('familyId', '==', activeFamilyId)));
      const healthData = healthSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // 5. Snapshot Budget & Expenses
      const expensesSnap = await getDocs(query(collection(db, 'expenses'), where('FamilyID', '==', activeFamilyId)));
      const expensesData = expensesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      const totalCount = 1 + membersData.length + choresData.length + healthData.length + expensesData.length;
      const backupId = `backup_${activeFamilyId}_${Date.now()}`;

      const backupPayload = {
        backupId,
        familyId: activeFamilyId,
        backedUpBy: user?.uid || 'unknown',
        backedUpByName: userProfile?.fullName || 'Household Administrator',
        recordCount: totalCount,
        timestamp: new Date().toISOString(),
        collections: {
          household: familyMetadata,
          membersCount: membersData.length,
          choresCount: choresData.length,
          healthCount: healthData.length,
          expensesCount: expensesData.length,
        },
        data: {
          familyAccount: familyMetadata,
          members: membersData,
          chores: choresData,
          healthRecords: healthData,
          expenses: expensesData,
        }
      };

      // Store structured JSON backup in Firestore collection
      await setDoc(doc(db, 'databaseBackups', backupId), {
        ...backupPayload,
        createdAt: serverTimestamp(),
      });

      // Trigger local browser download of the structured JSON file
      const jsonContent = JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([jsonContent], { type: 'application/json' });
      const downloadUrl = URL.createObjectURL(blob);
      const downloadLink = document.createElement('a');
      downloadLink.href = downloadUrl;
      downloadLink.download = `HomeHub_Backup_${activeFamilyId}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      URL.revokeObjectURL(downloadUrl);

      setBackupStatus('success');
      setBackupSummary({
        backupId,
        recordCount: totalCount,
        chores: choresData.length,
        health: healthData.length,
        expenses: expensesData.length,
        members: membersData.length,
        date: new Date().toLocaleTimeString(),
      });
      showSuccess(`Database snapshot saved! (${totalCount} records exported) 💾`);
    } catch (err) {
      console.error('Backup error:', err);
      setBackupStatus('error');
      showError('Database backup failed: ' + (err.message || 'Firestore error'));
    }
  };

  const handleLogout = async () => {
    await logout();
    showSuccess('Signed out of HomeHub. See you soon!');
    navigate('/login');
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase();
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div className="skeleton-shimmer" style={{ width: '220px', height: '24px', margin: '0 auto' }} />
      </div>
    );
  }

  return (
    <div style={styles.pageContainer}>
      <div style={styles.profileCard}>
        {/* Profile Card Header with Photo Upload Overlay */}
        <header style={styles.cardHeader}>
          <div style={{ position: 'relative' }}>
            <div style={styles.avatarLarge}>
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt={fullName || 'Avatar'}
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    objectFit: 'cover',
                  }}
                />
              ) : (
                <span style={{ fontSize: '24px', fontWeight: 800 }}>{getInitials(fullName)}</span>
              )}

              {/* Uploading Spinner Overlay */}
              {avatarUploading && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: '50%',
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FFFFFF',
                  }}
                >
                  <Loader2 size={24} className="animate-spin" />
                </div>
              )}
            </div>

            {/* Hidden File Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              style={{ display: 'none' }}
              aria-label="Upload profile photo"
            />

            {/* Camera Overlay Button */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              whileHover={{ scale: 1.1 }}
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={avatarUploading}
              title="Upload new profile picture"
              style={{
                position: 'absolute',
                bottom: '-2px',
                right: '-2px',
                width: '30px',
                height: '30px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-primary, #2E7D32)',
                color: '#FFFFFF',
                border: '2px solid var(--bg-surface, #FFFFFF)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: avatarUploading ? 'wait' : 'pointer',
                boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
              }}
            >
              <Camera size={15} />
            </motion.button>
          </div>

          <div style={styles.headerMeta}>
            <h1 style={styles.nameTitle}>{fullName || 'Family User'}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '10px',
                  backgroundColor: isAdmin ? 'rgba(46, 125, 50, 0.12)' : 'rgba(66, 165, 245, 0.12)',
                  color: isAdmin ? 'var(--color-primary, #2E7D32)' : 'var(--color-secondary, #42A5F5)',
                }}
              >
                {isAdmin ? 'Administrator / Parent' : 'Household Member'}
              </span>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                {profile?.rewardPoints ?? profile?.points ?? 0} PTS
              </span>
            </div>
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
                <p style={{ ...styles.infoValue, color: 'var(--color-primary, #2E7D32)', fontFamily: 'monospace' }}>
                  {activeFamilyId || 'Not Joined'}
                </p>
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
              onChange={(e) => setTheme(e.target.checked ? 'dark' : 'light')}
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

        {/* =========================================================================
            ADMIN-ONLY SECTION: PRIVILEGES, APPROVALS & DATABASE BACKUP
           ========================================================================= */}
        {isAdmin && (
          <section style={styles.section}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <ShieldCheck size={20} color="var(--color-primary, #2E7D32)" />
              <h2 style={{ ...styles.sectionTitle, margin: 0 }}>
                Parental Controls & Household Administration
              </h2>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary, #757575)', margin: '0 0 20px 0' }}>
              Manage member approvals, delegate administrative privileges, and create database snapshots.
            </p>

            {/* 1. PENDING JOIN REQUESTS APPROVAL WIDGET */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <UserPlus size={16} color="#FB8C00" />
                  <strong style={{ fontSize: '14px', color: 'var(--text-primary, #212121)' }}>
                    Pending Join Requests ({pendingRequests.length})
                  </strong>
                </div>
              </div>

              {pendingRequests.length === 0 ? (
                <div style={styles.emptySubBox}>
                  <CheckCircle2 size={20} color="var(--color-primary, #2E7D32)" style={{ opacity: 0.7 }} />
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
                    No pending household join requests. Share your code <strong>{activeFamilyId}</strong> to invite members!
                  </span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {pendingRequests.map((req) => {
                    const isProcessing = actionProcessingId === req.id;
                    return (
                      <div key={req.id} style={styles.subItemRow}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={styles.avatarMini}>{getInitials(req.fullName)}</div>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                              {req.fullName}
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                              {req.email} · Role: {req.requestedRole || 'Member'}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => handleApproveRequest(req)}
                            disabled={isProcessing}
                            style={styles.approveBtn}
                          >
                            <UserCheck size={14} />
                            <span>{isProcessing ? 'Processing...' : 'Approve'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectRequest(req)}
                            disabled={isProcessing}
                            style={styles.rejectBtn}
                          >
                            <UserX size={14} />
                            <span>Decline</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. ADMINISTRATIVE PRIVILEGES DELEGATION */}
            <div style={{ marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                <Users size={16} color="var(--color-primary, #2E7D32)" />
                <strong style={{ fontSize: '14px', color: 'var(--text-primary, #212121)' }}>
                  Household Members & Role Delegation ({householdMembers.length})
                </strong>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {householdMembers.map((member) => {
                  const isCurrent = member.id === auth.currentUser?.uid;
                  const isMemberAdmin = member.role === 'Admin' || member.role === 'Parent';
                  const isProcessing = actionProcessingId === member.id;

                  return (
                    <div key={member.id} style={styles.subItemRow}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            ...styles.avatarMini,
                            backgroundColor: isMemberAdmin ? 'var(--color-primary, #2E7D32)' : '#0284C7',
                          }}
                        >
                          {member.photoURL ? (
                            <img src={member.photoURL} alt={member.fullName} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
                          ) : (
                            getInitials(member.fullName)
                          )}
                        </div>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                            {member.fullName} {isCurrent ? '(You)' : ''}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                            {member.email} · {member.points} PTS
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '10px',
                            backgroundColor: isMemberAdmin ? 'rgba(46, 125, 50, 0.12)' : 'rgba(2, 132, 199, 0.12)',
                            color: isMemberAdmin ? 'var(--color-primary, #2E7D32)' : '#0284C7',
                          }}
                        >
                          {member.role}
                        </span>

                        {/* Interactive toggle allowing Admin to promote/demote */}
                        <button
                          type="button"
                          onClick={() => handleToggleMemberRole(member)}
                          disabled={isProcessing}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '8px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            border: '1px solid var(--border-color, #E2E8F0)',
                            backgroundColor: 'var(--bg-surface, #FFFFFF)',
                            color: isMemberAdmin ? '#EF4444' : 'var(--color-primary, #2E7D32)',
                            cursor: isProcessing ? 'wait' : 'pointer',
                          }}
                        >
                          {isMemberAdmin ? 'Demote to Member' : 'Promote to Admin'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. MANUAL DATABASE BACKUP UTILITY */}
            <div
              style={{
                backgroundColor: 'rgba(46, 125, 50, 0.05)',
                border: '1px dashed var(--color-primary, #2E7D32)',
                borderRadius: '14px',
                padding: '16px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <DownloadCloud size={18} color="var(--color-primary, #2E7D32)" />
                    <strong style={{ fontSize: '14px', color: 'var(--text-primary, #212121)' }}>
                      Household Database Backup Utility
                    </strong>
                  </div>
                  <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                    Export a full JSON snapshot of chores, health logs, budget ledger, and member profiles.
                  </p>
                </div>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={handleManualBackup}
                  disabled={backupStatus === 'backing-up'}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 16px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--color-primary, #2E7D32)',
                    color: '#FFFFFF',
                    border: 'none',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: backupStatus === 'backing-up' ? 'wait' : 'pointer',
                    boxShadow: '0 2px 8px rgba(46, 125, 50, 0.25)',
                  }}
                >
                  <DownloadCloud size={16} />
                  <span>{backupStatus === 'backing-up' ? 'Exporting...' : 'Manual Database Backup'}</span>
                </motion.button>
              </div>

              {backupSummary && (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px 14px',
                    backgroundColor: 'var(--bg-surface, #FFFFFF)',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    fontSize: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <span style={{ color: 'var(--color-primary, #2E7D32)', fontWeight: 600 }}>
                    ✓ Backup successful at {backupSummary.date}
                  </span>
                  <span style={{ color: 'var(--text-secondary, #757575)' }}>
                    Exported: {backupSummary.recordCount} total records ({backupSummary.chores} chores, {backupSummary.health} health, {backupSummary.expenses} expenses)
                  </span>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Logout Section */}
        <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--border-color, #E2E8F0)' }}>
          <motion.button
            whileTap={{ scale: 0.96 }}
            whileHover={{ scale: 1.01 }}
            onClick={handleLogout}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '12px 20px',
              borderRadius: '10px',
              backgroundColor: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              color: '#EF4444',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
              width: '100%',
              justifyContent: 'center',
            }}
          >
            <LogOut size={16} />
            <span>Log Out of HomeHub</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  pageContainer: {
    padding: '24px 16px',
    maxWidth: '840px',
    margin: '0 auto',
    width: '100%',
    boxSizing: 'border-box',
    fontFamily: 'Inter, system-ui, sans-serif',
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
    padding: '24px',
    border: '1px solid var(--border-color, #E2E8F0)',
    boxShadow: '0 4px 18px rgba(0,0,0,0.03)',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    borderBottom: '1px solid var(--border-color, #E2E8F0)',
    paddingBottom: '20px',
    marginBottom: '20px',
  },
  avatarLarge: {
    width: '72px',
    height: '72px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
    boxShadow: '0 4px 12px rgba(46, 125, 50, 0.2)',
  },
  headerMeta: { display: 'flex', flexDirection: 'column', gap: '4px' },
  nameTitle: { fontSize: '22px', fontWeight: '800', color: 'var(--text-primary, #212121)', margin: 0 },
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
    marginBottom: '24px',
    borderBottom: '1px solid var(--border-color, #E2E8F0)',
    paddingBottom: '20px',
  },
  sectionTitle: { fontSize: '16px', fontWeight: '700', color: 'var(--text-primary, #212121)', marginBottom: '12px' },
  infoGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' },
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
  infoValue: { fontSize: '14px', fontWeight: '700', color: 'var(--text-primary, #212121)', margin: '2px 0 0 0' },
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
    fontWeight: '700',
    cursor: 'pointer',
    marginTop: '12px',
  },
  subItemRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 14px',
    borderRadius: '12px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E2E8F0)',
    flexWrap: 'wrap',
    gap: '10px',
  },
  avatarMini: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '11px',
    flexShrink: 0,
    overflow: 'hidden',
  },
  approveBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '6px 12px',
    borderRadius: '8px',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    border: 'none',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  rejectBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '6px 10px',
    borderRadius: '8px',
    backgroundColor: 'transparent',
    color: '#EF4444',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  emptySubBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '14px',
    borderRadius: '10px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px dashed var(--border-color, #CBD5E1)',
  },
};
