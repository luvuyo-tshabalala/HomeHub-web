import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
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
  Home, 
  Key, 
  CheckCircle2, 
  PlusCircle, 
  Users, 
  AlertCircle, 
  Clock, 
  XCircle 
} from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import FormInput from '../components/FormInput';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function JoinFamily() {
  const navigate = useNavigate();
  const { userProfile, refreshProfile } = useAuth();
  const { showSuccess, showError } = useToast();

  const [mode, setMode] = useState('join'); // 'join' or 'create'
  const [familyName, setFamilyName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Pending join request state
  const [activePendingRequest, setActivePendingRequest] = useState(null);
  const [initialChecking, setInitialChecking] = useState(() => Boolean(auth.currentUser));

  // If user already has a familyId, redirect to dashboard
  useEffect(() => {
    if (userProfile?.familyId || userProfile?.FamilyID) {
      navigate('/dashboard');
    }
  }, [userProfile, navigate]);

  // Real-time listener for current user's pending join requests
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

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
        setInitialChecking(false);
      },
      (err) => {
        console.warn('Join requests listener error:', err);
        setInitialChecking(false);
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

  const handleCreateFamily = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedName = familyName.trim();
    if (!trimmedName) {
      setError('Please provide a household or family name.');
      return;
    }
    if (trimmedName.length < 3) {
      setError('Household name must be at least 3 characters long.');
      return;
    }

    setLoading(true);
    try {
      const user = auth.currentUser;
      if (!user) {
        setError('Active user session not found. Please log in again.');
        setLoading(false);
        return;
      }

      const familyId = generateFamilyCode();

      // 1. Create the FamilyAccount document in Cloud Firestore
      await setDoc(doc(db, 'FamilyAccount', familyId), {
        familyId: familyId,
        familyName: trimmedName,
        createdBy: user.uid,
        members: [user.uid],
        dateCreated: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // 2. Associate current user profile with new familyId and promote to Admin
      await updateDoc(doc(db, 'users', user.uid), {
        familyId: familyId,
        FamilyID: familyId,
        role: 'Admin',
        updatedAt: serverTimestamp(),
      });

      if (refreshProfile) {
        await refreshProfile();
      }

      const successMsg = `Household "${trimmedName}" created! Invite code: ${familyId}`;
      setSuccess(successMsg);
      showSuccess(successMsg);

      setTimeout(() => {
        navigate('/dashboard');
      }, 900);
    } catch (err) {
      console.error('Failed to create family:', err);
      const msg = err.message || 'Failed to create household. Please check connection.';
      setError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinFamily = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const formattedCode = joinCode.trim().toUpperCase();
    if (!formattedCode) {
      setError('Please enter your household invite code.');
      return;
    }
    if (formattedCode.length < 3 || formattedCode.length > 12) {
      setError('Please enter a valid household invite code (e.g. FAM-8X2Y).');
      return;
    }

    setLoading(true);
    try {
      const user = auth.currentUser;
      if (!user) {
        setError('Active user session not found. Please log in again.');
        setLoading(false);
        return;
      }

      // Check if user already has an active pending request
      if (activePendingRequest) {
        setError('You already have a pending join request awaiting admin approval.');
        setLoading(false);
        return;
      }

      // Validate that invite code matches an existing FamilyAccount
      let resolvedFamilyId = null;
      let resolvedFamilyName = 'Family Household';

      const familyDocRef = doc(db, 'FamilyAccount', formattedCode);
      const familyDocSnap = await getDoc(familyDocRef);

      if (familyDocSnap.exists()) {
        resolvedFamilyId = familyDocSnap.id;
        resolvedFamilyName = familyDocSnap.data().familyName || resolvedFamilyName;
      } else {
        const q = query(
          collection(db, 'FamilyAccount'),
          where('familyId', '==', formattedCode)
        );
        const querySnap = await getDocs(q);

        if (!querySnap.empty) {
          const matchedDoc = querySnap.docs[0];
          resolvedFamilyId = matchedDoc.id;
          resolvedFamilyName = matchedDoc.data().familyName || resolvedFamilyName;
        }
      }

      if (!resolvedFamilyId) {
        const errorMsg = `No household found with invite code "${formattedCode}". Please verify with your family admin.`;
        setError(errorMsg);
        showError(errorMsg);
        setLoading(false);
        return;
      }

      // Write pending request document into joinRequests
      await addDoc(collection(db, 'joinRequests'), {
        familyId: resolvedFamilyId,
        familyName: resolvedFamilyName,
        userId: user.uid,
        fullName: userProfile?.fullName || user.displayName || user.email.split('@')[0],
        email: user.email,
        requestedRole: 'Member',
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      const successMsg = `Join request submitted! An admin will review and approve your membership.`;
      setSuccess(successMsg);
      showSuccess(successMsg);
    } catch (err) {
      console.error('Join family request error:', err);
      const msg = err.message || 'Unable to submit join request. Please try again.';
      setError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelPendingRequest = async () => {
    if (!activePendingRequest) return;
    setCancelling(true);
    try {
      await deleteDoc(doc(db, 'joinRequests', activePendingRequest.id));
      setActivePendingRequest(null);
      showSuccess('Join request cancelled. You can now enter another code.');
    } catch (err) {
      console.error('Cancel request error:', err);
      showError('Failed to cancel request: ' + err.message);
    } finally {
      setCancelling(false);
    }
  };

  if (initialChecking) {
    return (
      <AuthLayout
        title="Household Onboarding"
        subtitle="Checking household membership status..."
        badge="Loading"
      >
        <div style={{ padding: '30px', textAlign: 'center' }}>
          <div className="skeleton-shimmer" style={{ width: '100%', height: '80px', borderRadius: '12px' }} />
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={
        activePendingRequest
          ? 'Join Request Pending'
          : mode === 'create'
          ? 'Create New Household'
          : 'Join Existing Family'
      }
      subtitle={
        activePendingRequest
          ? 'Your request has been submitted and is awaiting administrator verification.'
          : mode === 'create'
          ? 'Set up a household hub and invite your spouse, kids, and family members.'
          : 'Enter the invite code provided by your family admin to request access.'
      }
      badge="Household Gateway"
    >
      {/* Informative Waiting State when Join Request is Pending */}
      {activePendingRequest ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            backgroundColor: 'rgba(251, 140, 0, 0.08)',
            border: '2px solid rgba(251, 140, 0, 0.35)',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                backgroundColor: 'rgba(251, 140, 0, 0.18)',
                color: '#FB8C00',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Clock size={22} />
            </div>
            <div>
              <h3 style={{ margin: '0 0 4px 0', fontSize: '16px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                Join request submitted!
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary, #757575)', lineHeight: 1.4 }}>
                An admin will review and approve your membership. Once approved, your dashboard will automatically unlock.
              </p>
            </div>
          </div>

          {/* Requested Family Details Box */}
          <div
            style={{
              backgroundColor: 'var(--bg-surface, #FFFFFF)',
              borderRadius: '12px',
              padding: '14px 16px',
              border: '1px solid var(--border-color, #E2E8F0)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: 'var(--text-secondary, #757575)' }}>Target Household:</span>
              <strong style={{ color: 'var(--text-primary, #212121)' }}>
                {activePendingRequest.familyName || 'Family Household'}
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: 'var(--text-secondary, #757575)' }}>Invite Code:</span>
              <span
                style={{
                  fontFamily: 'monospace',
                  fontWeight: 800,
                  color: 'var(--color-primary, #2E7D32)',
                  backgroundColor: 'rgba(46, 125, 50, 0.1)',
                  padding: '2px 8px',
                  borderRadius: '6px',
                }}
              >
                {activePendingRequest.familyId}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
              <span style={{ color: 'var(--text-secondary, #757575)' }}>Status:</span>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#FB8C00',
                  backgroundColor: 'rgba(251, 140, 0, 0.15)',
                  padding: '2px 8px',
                  borderRadius: '10px',
                  textTransform: 'uppercase',
                }}
              >
                Awaiting Approval
              </span>
            </div>
          </div>

          {/* Cancel Request Button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px' }}>
            <button
              type="button"
              onClick={handleCancelPendingRequest}
              disabled={cancelling}
              style={{
                background: 'none',
                border: 'none',
                color: '#EF4444',
                fontSize: '12px',
                fontWeight: 600,
                cursor: cancelling ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 0',
              }}
            >
              <XCircle size={15} />
              <span>{cancelling ? 'Cancelling...' : 'Cancel Request & Enter Different Code'}</span>
            </button>
          </div>
        </motion.div>
      ) : (
        <>
          {/* Mode Switcher Tabs */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '8px',
              marginBottom: '20px',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setError('');
                setSuccess('');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px',
                borderRadius: '10px',
                border: mode === 'join' ? '2px solid var(--color-secondary, #42A5F5)' : '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: mode === 'join' ? 'rgba(66, 165, 245, 0.08)' : 'var(--bg-surface-subtle, #FAFAFA)',
                color: mode === 'join' ? 'var(--color-secondary, #42A5F5)' : 'var(--text-secondary, #757575)',
                fontWeight: mode === 'join' ? 700 : 500,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              <Key size={16} />
              <span>Use Invite Code</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError('');
                setSuccess('');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px',
                borderRadius: '10px',
                border: mode === 'create' ? '2px solid var(--color-primary, #2E7D32)' : '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: mode === 'create' ? 'rgba(46, 125, 50, 0.08)' : 'var(--bg-surface-subtle, #FAFAFA)',
                color: mode === 'create' ? 'var(--color-primary, #2E7D32)' : 'var(--text-secondary, #757575)',
                fontWeight: mode === 'create' ? 700 : 500,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              <PlusCircle size={16} />
              <span>New Family</span>
            </button>
          </div>

          {error && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                backgroundColor: '#FFEBEE',
                color: '#D32F2F',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 500,
                marginBottom: '1rem',
                border: '1px solid #FFCDD2',
              }}
            >
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '12px 14px',
                borderRadius: '10px',
                backgroundColor: 'rgba(46, 125, 50, 0.12)',
                border: '1px solid var(--color-primary, #2E7D32)',
                color: 'var(--color-primary, #2E7D32)',
                fontSize: '13px',
                fontWeight: 600,
                marginBottom: '16px',
              }}
            >
              <CheckCircle2 size={18} />
              <span>{success}</span>
            </div>
          )}

          {mode === 'join' ? (
            <form onSubmit={handleJoinFamily} style={{ display: 'flex', flexDirection: 'column' }}>
              <FormInput
                label="Household Invite Code"
                icon={Key}
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  if (error) setError('');
                }}
                placeholder="e.g. FAM-8X2Y"
                required
                disabled={loading}
              />

              <p style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)', margin: '-4px 0 16px 0', lineHeight: 1.4 }}>
                Ask your family administrator for their 6-character household invite code. Submitting sends a join request to the administrator.
              </p>

              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                style={{
                  height: '50px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--color-secondary, #42A5F5)',
                  color: '#FFFFFF',
                  border: 'none',
                  fontSize: '15px',
                  fontWeight: 700,
                  cursor: loading ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(66, 165, 245, 0.3)',
                  marginTop: '4px',
                }}
              >
                <Users size={18} />
                <span>{loading ? 'Submitting Request...' : 'Submit Join Request'}</span>
              </motion.button>
            </form>
          ) : (
            <form onSubmit={handleCreateFamily} style={{ display: 'flex', flexDirection: 'column' }}>
              <FormInput
                label="Household / Family Name"
                icon={Home}
                value={familyName}
                onChange={(e) => {
                  setFamilyName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g. The Miller Family"
                required
                disabled={loading}
              />

              <p style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)', margin: '-4px 0 16px 0', lineHeight: 1.4 }}>
                Creating a new household will promote your account to Household Administrator and generate an invite code for other members.
              </p>

              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                style={{
                  height: '50px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--color-primary, #2E7D32)',
                  color: '#FFFFFF',
                  border: 'none',
                  fontSize: '15px',
                  fontWeight: 700,
                  cursor: loading ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(46, 125, 50, 0.3)',
                  marginTop: '4px',
                }}
              >
                <Home size={18} />
                <span>{loading ? 'Initializing Household...' : 'Create Family Hub'}</span>
              </motion.button>
            </form>
          )}
        </>
      )}

      <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
        Have questions?{' '}
        <Link
          to="/login"
          style={{
            color: 'var(--color-primary, #2E7D32)',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Return to Sign In
        </Link>
      </div>
    </AuthLayout>
  );
}
