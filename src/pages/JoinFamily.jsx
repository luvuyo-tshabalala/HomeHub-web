import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { doc, setDoc, updateDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/firebaseConfig';
import { 
  Home, 
  Key, 
  CheckCircle2, 
  PlusCircle, 
  Users 
} from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import FormInput from '../components/FormInput';
import { useToast } from '../context/ToastContext';

export default function JoinFamily() {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [mode, setMode] = useState('create'); // 'create' or 'join'
  const [familyName, setFamilyName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const generateFamilyCode = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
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
        dateCreated: serverTimestamp(),
      });

      // 2. Associate current user profile with new FamilyID and Admin role
      await updateDoc(doc(db, 'users', user.uid), {
        familyId: familyId,
        FamilyID: familyId,
        role: 'Admin',
      });

      const successMsg = `Household "${trimmedName}" created! Invite code: ${familyId}`;
      setSuccess(successMsg);
      showSuccess(successMsg);

      setTimeout(() => {
        navigate('/dashboard');
      }, 1500);
    } catch (err) {
      setError(err.message || 'Failed to create household. Please check connection.');
      showError('Failed to create household.');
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
    if (formattedCode.length < 4 || formattedCode.length > 10) {
      setError('Please enter a valid household invite code (typically 6 characters).');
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

      const familyDocRef = doc(db, 'FamilyAccount', formattedCode);
      const familyDocSnap = await getDoc(familyDocRef);

      if (!familyDocSnap.exists()) {
        const errorMsg = 'No household found with that invite code. Please verify with your admin.';
        setError(errorMsg);
        showError(errorMsg);
        setLoading(false);
        return;
      }

      await updateDoc(doc(db, 'users', user.uid), {
        familyId: formattedCode,
        FamilyID: formattedCode,
        role: 'Member',
      });

      const householdData = familyDocSnap.data();
      const successMsg = `Successfully joined "${householdData.familyName}"!`;
      setSuccess(successMsg);
      showSuccess(successMsg);

      setTimeout(() => {
        navigate('/dashboard');
      }, 1500);
    } catch (err) {
      setError(err.message || 'Unable to join family. Please try again.');
      showError('Unable to join family.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={mode === 'create' ? 'Create New Household' : 'Join Existing Family'}
      subtitle={
        mode === 'create'
          ? 'Set up a household hub and invite your spouse, kids, and family members.'
          : 'Enter the 6-character code provided by your family admin to connect.'
      }
      badge="Household Setup"
    >
      {/* Mode Switcher Pills */}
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
            setMode('create');
            setError('');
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

        <button
          type="button"
          onClick={() => {
            setMode('join');
            setError('');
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
      </div>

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

      {mode === 'create' ? (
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
            error={error}
          />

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
              marginTop: '8px',
            }}
          >
            <Home size={18} />
            <span>{loading ? 'Initializing Household...' : 'Create Family Hub'}</span>
          </motion.button>
        </form>
      ) : (
        <form onSubmit={handleJoinFamily} style={{ display: 'flex', flexDirection: 'column' }}>
          <FormInput
            label="6-Character Household Code"
            icon={Key}
            value={joinCode}
            onChange={(e) => {
              setJoinCode(e.target.value.toUpperCase());
              if (error) setError('');
            }}
            placeholder="e.g. FAM-7A9"
            required
            disabled={loading}
            error={error}
          />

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
              marginTop: '8px',
            }}
          >
            <Users size={18} />
            <span>{loading ? 'Verifying Invite Code...' : 'Join Household Unit'}</span>
          </motion.button>
        </form>
      )}

      <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
        Already connected?{' '}
        <Link
          to="/dashboard"
          style={{
            color: 'var(--color-primary, #2E7D32)',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Go to Dashboard
        </Link>
      </div>
    </AuthLayout>
  );
}