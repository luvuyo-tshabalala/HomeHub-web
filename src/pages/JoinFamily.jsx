import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  doc, 
  setDoc, 
  updateDoc, 
  getDoc, 
  getDocs,
  collection, 
  query, 
  where, 
  addDoc, 
  deleteDoc, 
  onSnapshot, 
  serverTimestamp 
} from 'firebase/firestore';
import { auth, db } from '../firebase/firebaseConfig';
import { 
  Key, 
  CheckCircle2, 
  PlusCircle, 
  AlertCircle, 
  Clock, 
  XCircle,
  Loader2
} from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function JoinFamily() {
  const navigate = useNavigate();
  const { userProfile, refreshProfile } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();

  const [mode, setMode] = useState('join'); // 'join' | 'create'
  const [familyName, setFamilyName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Active Pending Request State
  const [activePendingRequest, setActivePendingRequest] = useState(null);
  const [checkingPending, setCheckingPending] = useState(true);

  // 1. If user profile already has a familyId, redirect directly to dashboard
  useEffect(() => {
    if (userProfile?.familyId || userProfile?.FamilyID) {
      navigate('/dashboard');
    }
  }, [userProfile, navigate]);

  // 2. Real-time onSnapshot listener on users/{uid} for instant auto-redirect on approval
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const userDocRef = doc(db, 'users', user.uid);
    const unsubscribeUser = onSnapshot(
      userDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          const approvedFamilyId = data.familyId || data.FamilyID;
          if (approvedFamilyId) {
            showSuccess('Household join request approved by Admin! Routing to Dashboard... 🎉');
            if (refreshProfile) refreshProfile();
            navigate('/dashboard');
          }
        }
      },
      (err) => console.warn('User approval listener error:', err)
    );

    return () => unsubscribeUser();
  }, [navigate, refreshProfile, showSuccess]);

  // 3. Real-time onSnapshot listener on joinRequests for user's pending request status
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setCheckingPending(false);
      return;
    }

    const q = query(
      collection(db, 'joinRequests'),
      where('userId', '==', user.uid),
      where('status', '==', 'pending')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (!snapshot.empty) {
          const reqDoc = snapshot.docs[0];
          setActivePendingRequest({ id: reqDoc.id, ...reqDoc.data() });
        } else {
          setActivePendingRequest(null);
        }
        setCheckingPending(false);
      },
      (err) => {
        console.warn('Pending requests listener error:', err);
        setCheckingPending(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const generateFamilyCode = () => {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code = 'FAM-';
    for (let i = 0; i < 4; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  // Create Household (Become Household Admin)
  const handleCreateFamily = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedName = familyName.trim();
    if (!trimmedName || trimmedName.length < 3) {
      setError('Please provide a household name with at least 3 characters.');
      return;
    }

    setLoading(true);
    try {
      const user = auth.currentUser;
      if (!user) {
        setError('Active user session not found. Please log in.');
        setLoading(false);
        return;
      }

      const familyId = generateFamilyCode();

      // 1. Create FamilyAccount
      await setDoc(doc(db, 'FamilyAccount', familyId), {
        familyId,
        familyName: trimmedName,
        createdBy: user.uid,
        members: [user.uid],
        monthlyBudgetCap: 25000,
        baseBudget: 25000,
        monthlySalary: 35000,
        savingsGoal: 10000,
        dateCreated: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 2. Associate user profile as Admin
      await updateDoc(doc(db, 'users', user.uid), {
        familyId,
        FamilyID: familyId,
        role: 'Admin',
        updatedAt: serverTimestamp(),
      });

      if (refreshProfile) await refreshProfile();

      const msg = `Household "${trimmedName}" created! Invite code: ${familyId}`;
      setSuccess(msg);
      showSuccess(msg);

      setTimeout(() => {
        navigate('/dashboard');
      }, 700);
    } catch (err) {
      console.error('Failed to create household:', err);
      setError(err.message || 'Failed to create household.');
      showError(err.message || 'Failed to create household.');
    } finally {
      setLoading(false);
    }
  };

  // Join Request Submission (Requirement 6)
  const handleJoinFamily = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const formattedCode = joinCode.trim().toUpperCase();
    if (!formattedCode || formattedCode.length < 3) {
      setError('Please enter a valid household invite code.');
      return;
    }

    setLoading(true);
    try {
      const user = auth.currentUser;
      if (!user) {
        setError('Session expired. Please log in again.');
        setLoading(false);
        return;
      }

      if (activePendingRequest) {
        setError('You already have a pending join request awaiting admin approval.');
        setLoading(false);
        return;
      }

      // Verify existence in FamilyAccount
      let resolvedFamilyId = null;
      let resolvedFamilyName = 'Family Household';

      const directDocRef = doc(db, 'FamilyAccount', formattedCode);
      const directDocSnap = await getDoc(directDocRef);

      if (directDocSnap.exists()) {
        resolvedFamilyId = directDocSnap.id;
        resolvedFamilyName = directDocSnap.data().familyName || resolvedFamilyName;
      } else {
        const q = query(
          collection(db, 'FamilyAccount'),
          where('familyId', '==', formattedCode)
        );
        const querySnap = await getDocs(q);

        if (!querySnap.empty) {
          const matched = querySnap.docs[0];
          resolvedFamilyId = matched.id;
          resolvedFamilyName = matched.data().familyName || resolvedFamilyName;
        }
      }

      if (!resolvedFamilyId) {
        const notFoundMsg = `No household found with invite code "${formattedCode}". Please check with your household admin.`;
        setError(notFoundMsg);
        showError(notFoundMsg);
        setLoading(false);
        return;
      }

      // Create document in joinRequests: { familyId, userId, fullName, email, status: 'pending', createdAt }
      await addDoc(collection(db, 'joinRequests'), {
        familyId: resolvedFamilyId,
        familyName: resolvedFamilyName,
        userId: user.uid,
        fullName: userProfile?.fullName || user.displayName || user.email.split('@')[0],
        email: user.email,
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      const succMsg = `Request submitted to household admin for "${resolvedFamilyName}". Waiting for approval...`;
      setSuccess(succMsg);
      showSuccess(succMsg);
    } catch (err) {
      console.error('Join family request error:', err);
      setError(err.message || 'Unable to submit join request.');
      showError(err.message || 'Unable to submit join request.');
    } finally {
      setLoading(false);
    }
  };

  // Cancel Pending Request
  const handleCancelPendingRequest = async () => {
    if (!activePendingRequest?.id) return;
    if (!window.confirm('Cancel this pending join request?')) return;

    setCancelling(true);
    try {
      await deleteDoc(doc(db, 'joinRequests', activePendingRequest.id));
      setActivePendingRequest(null);
      showSuccess('Join request cancelled.');
    } catch (err) {
      console.error('Cancel request error:', err);
      showError('Failed to cancel request: ' + err.message);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <AuthLayout
      title={activePendingRequest ? 'Pending Admin Approval' : mode === 'join' ? 'Connect to Household' : 'Create New Household'}
      subtitle={
        activePendingRequest
          ? 'Your join request is awaiting admin approval'
          : mode === 'join'
          ? 'Enter your family invite code to join an existing household'
          : 'Set up a new household and invite family members'
      }
    >
      {/* 1. Pending Request State (Requirement 6) */}
      {activePendingRequest ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', textAlign: 'center', padding: '12px 0' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '50%',
              backgroundColor: 'rgba(251, 140, 0, 0.12)',
              color: 'var(--color-accent, #FB8C00)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto',
            }}
          >
            <Clock size={28} className="animate-pulse" />
          </div>

          <div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '18px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
              Request submitted to household admin
            </h3>
            <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-secondary, #757575)', lineHeight: 1.5 }}>
              Waiting for approval... As soon as the household admin approves your request, you will automatically be redirected to the dashboard.
            </p>
          </div>

          <div
            style={{
              padding: '12px 16px',
              borderRadius: '12px',
              backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
              border: '1px solid var(--border-color, #E2E8F0)',
              textAlign: 'left',
              fontSize: '13px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span style={{ color: 'var(--text-secondary, #757575)' }}>Household Code:</span>
              <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{activePendingRequest.familyId}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
              <span style={{ color: 'var(--text-secondary, #757575)' }}>Household:</span>
              <span style={{ fontWeight: 600 }}>{activePendingRequest.familyName || 'Family Household'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-secondary, #757575)' }}>Status:</span>
              <span style={{ color: 'var(--color-accent, #FB8C00)', fontWeight: 700 }}>● Pending Review</span>
            </div>
          </div>

          <button
            onClick={handleCancelPendingRequest}
            disabled={cancelling}
            className="touch-target"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '10px 16px',
              borderRadius: '10px',
              border: '1px solid var(--border-color, #E2E8F0)',
              backgroundColor: 'transparent',
              color: '#EF4444',
              fontSize: '13px',
              fontWeight: 600,
              cursor: cancelling ? 'wait' : 'pointer',
              marginTop: '4px',
            }}
          >
            <XCircle size={16} />
            <span>{cancelling ? 'Cancelling...' : 'Cancel Request'}</span>
          </button>
        </div>
      ) : (
        /* 2. Normal Onboarding Form: Join Code or Create Household */
        <div>
          {/* Mode Switcher Tabs */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px',
              padding: '4px',
              borderRadius: '12px',
              backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
              border: '1px solid var(--border-color, #E2E8F0)',
              marginBottom: '20px',
            }}
          >
            <button
              type="button"
              onClick={() => { setMode('join'); setError(''); setSuccess(''); }}
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: mode === 'join' ? 'var(--color-primary, #2E7D32)' : 'transparent',
                color: mode === 'join' ? '#FFFFFF' : 'var(--text-secondary, #757575)',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <Key size={16} />
              <span>Join Family</span>
            </button>

            <button
              type="button"
              onClick={() => { setMode('create'); setError(''); setSuccess(''); }}
              className="touch-target"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: mode === 'create' ? 'var(--color-primary, #2E7D32)' : 'transparent',
                color: mode === 'create' ? '#FFFFFF' : 'var(--text-secondary, #757575)',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <PlusCircle size={16} />
              <span>Create Family</span>
            </button>
          </div>

          {error && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                color: '#EF4444',
                fontSize: '13px',
                marginBottom: '16px',
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: 'rgba(46, 125, 50, 0.1)',
                border: '1px solid rgba(46, 125, 50, 0.25)',
                color: 'var(--color-primary, #2E7D32)',
                fontSize: '13px',
                marginBottom: '16px',
              }}
            >
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              <span>{success}</span>
            </div>
          )}

          {mode === 'join' ? (
            /* Join Form */
            <form onSubmit={handleJoinFamily} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: 'var(--text-secondary, #757575)',
                    marginBottom: '6px',
                  }}
                >
                  Household Invite Code *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. FAM-8X2Y or 6-digit code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                    color: 'var(--text-primary, #212121)',
                    fontSize: '15px',
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                    boxSizing: 'border-box',
                    textAlign: 'center',
                  }}
                />
                <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)', display: 'block', marginTop: '6px' }}>
                  Ask your household Admin for your 6-character family invite code.
                </span>
              </div>

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading}
                className="touch-target"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  width: '100%',
                  padding: '12px 20px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: 'var(--color-primary, #2E7D32)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: loading ? 'wait' : 'pointer',
                  boxShadow: '0 4px 12px rgba(46, 125, 50, 0.25)',
                }}
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <Key size={18} />}
                <span>{loading ? 'Verifying Invite Code...' : 'Submit Join Request'}</span>
              </motion.button>
            </form>
          ) : (
            /* Create Form */
            <form onSubmit={handleCreateFamily} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: 700,
                    color: 'var(--text-secondary, #757575)',
                    marginBottom: '6px',
                  }}
                >
                  Household Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. The Anderson Family, Villa Sunrise"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '12px 16px',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                    color: 'var(--text-primary, #212121)',
                    fontSize: '14px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={loading}
                className="touch-target"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  width: '100%',
                  padding: '12px 20px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: 'var(--color-primary, #2E7D32)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: loading ? 'wait' : 'pointer',
                  boxShadow: '0 4px 12px rgba(46, 125, 50, 0.25)',
                }}
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <PlusCircle size={18} />}
                <span>{loading ? 'Creating Household...' : 'Create Household & Get Code'}</span>
              </motion.button>
            </form>
          )}
        </div>
      )}
    </AuthLayout>
  );
}
