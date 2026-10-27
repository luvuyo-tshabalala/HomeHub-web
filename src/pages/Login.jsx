import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/firebaseConfig';
import { Mail, Lock, Eye, EyeOff, LogIn, AlertCircle, ShieldCheck } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import FormInput from '../components/FormInput';
import { useToast } from '../context/ToastContext';

// Default Admin configuration for local testing and initial seed
const DEFAULT_ADMIN = {
  email: 'admin@homehub.com',
  password: 'Admin123!',
  fullName: 'System Administrator',
  role: 'Admin',
  familyId: 'FAM-DEFAULT'
};

export default function Login() {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Helper: Seed admin into Firestore if needed
  const ensureAdminInFirestore = async (uid, emailAddress) => {
    try {
      const userRef = doc(db, 'users', uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        await setDoc(userRef, {
          userId: uid,
          fullName: DEFAULT_ADMIN.fullName,
          email: emailAddress,
          role: DEFAULT_ADMIN.role,
          familyId: DEFAULT_ADMIN.familyId,
          FamilyID: DEFAULT_ADMIN.familyId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (fsErr) {
      console.warn('Firestore admin write warning:', fsErr.message);
    }
  };

  const validateForm = () => {
    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!trimmedEmail || !password) {
      setError('Please provide both your email address and password.');
      return false;
    }
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid email address format.');
      return false;
    }
    if (password.length < 6) {
      setError('Password must contain at least 6 characters.');
      return false;
    }
    return true;
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateForm()) return;

    setLoading(true);
    const trimmedEmail = email.trim();

    // Dev bypass check
    if (trimmedEmail.toLowerCase() === DEFAULT_ADMIN.email && password === DEFAULT_ADMIN.password) {
      sessionStorage.setItem('admin_bypass', 'true');
      sessionStorage.setItem('user_role', 'Admin');
    }

    try {
      let userCredential;
      try {
        userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } catch (authError) {
        // If default admin doesn't exist yet in Auth, auto-provision
        if (
          trimmedEmail.toLowerCase() === DEFAULT_ADMIN.email &&
          (authError.code === 'auth/user-not-found' || authError.code === 'auth/invalid-credential')
        ) {
          userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        } else {
          throw authError;
        }
      }

      const user = userCredential.user;

      if (trimmedEmail.toLowerCase() === DEFAULT_ADMIN.email) {
        await ensureAdminInFirestore(user.uid, user.email);
      }

      // Check Firestore profile to determine route
      const userDocRef = doc(db, 'users', user.uid);
      const userDocSnap = await getDoc(userDocRef);

      showSuccess(`Welcome back, ${user.displayName || user.email.split('@')[0]}! 👋`);

      if (userDocSnap.exists()) {
        const userData = userDocSnap.data();
        if (!userData.familyId && !userData.FamilyID) {
          navigate('/join-family');
        } else {
          navigate('/dashboard');
        }
      } else {
        // Create baseline profile
        const defaultProfile = {
          userId: user.uid,
          fullName: user.displayName || user.email.split('@')[0],
          email: user.email,
          role: user.email === DEFAULT_ADMIN.email ? 'Admin' : 'Member',
          familyId: user.email === DEFAULT_ADMIN.email ? 'FAM-DEFAULT' : null,
          FamilyID: user.email === DEFAULT_ADMIN.email ? 'FAM-DEFAULT' : null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userDocRef, defaultProfile);

        if (defaultProfile.familyId) {
          navigate('/dashboard');
        } else {
          navigate('/join-family');
        }
      }
    } catch (err) {
      // Offline fallback for default admin
      if (trimmedEmail.toLowerCase() === DEFAULT_ADMIN.email && password === DEFAULT_ADMIN.password) {
        console.warn('Network or Auth server unreachable. Applying offline fallback for admin.');
        sessionStorage.setItem('admin_bypass', 'true');
        showSuccess('Offline Admin session active.');
        navigate('/dashboard');
        return;
      }

      let msg = 'Failed to sign in. Please verify your credentials.';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        msg = 'Invalid email or password. Please verify your credentials.';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'Too many attempts. Please wait a moment and try again.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Please enter a valid email address format.';
      }
      setError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAdminLogin = () => {
    setEmail(DEFAULT_ADMIN.email);
    setPassword(DEFAULT_ADMIN.password);
    setError('');
  };

  const handleEmergencyBypass = () => {
    sessionStorage.setItem('admin_bypass', 'true');
    sessionStorage.setItem('user_role', 'Admin');
    showSuccess('Entering dashboard via Admin Dev Bypass');
    navigate('/dashboard');
  };

  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to sync with your household dashboard and family updates."
      badge="Household Portal"
    >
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

      <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column' }}>
        <FormInput
          label="Email Address"
          type="email"
          icon={Mail}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError('');
          }}
          placeholder="e.g. alex@family.com"
          autoComplete="email"
          required
          disabled={loading}
        />

        <FormInput
          label="Password"
          type={showPassword ? 'text' : 'password'}
          icon={Lock}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError('');
          }}
          placeholder="Enter your password"
          autoComplete="current-password"
          required
          disabled={loading}
          rightAction={
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary, #757575)',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          }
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
          <LogIn size={18} />
          <span>{loading ? 'Signing in...' : 'Sign In to Household'}</span>
        </motion.button>
      </form>

      {/* Quick Admin Dev Testing Box */}
      <div
        style={{
          marginTop: '1.5rem',
          padding: '12px 14px',
          backgroundColor: 'rgba(46, 125, 50, 0.06)',
          border: '1px dashed rgba(46, 125, 50, 0.3)',
          borderRadius: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
          <ShieldCheck size={16} color="var(--color-primary, #2E7D32)" />
          <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-primary, #2E7D32)' }}>
            Admin Dev Helpers
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            onClick={handleQuickAdminLogin}
            style={{
              flex: 1,
              backgroundColor: 'var(--bg-surface, #FFFFFF)',
              border: '1px solid var(--border-color, #E2E8F0)',
              color: 'var(--color-primary, #2E7D32)',
              padding: '8px 10px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Auto-fill Admin
          </button>
          <button
            type="button"
            onClick={handleEmergencyBypass}
            style={{
              flex: 1,
              backgroundColor: 'var(--color-primary, #2E7D32)',
              border: 'none',
              color: '#FFFFFF',
              padding: '8px 10px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            Bypass to Hub &rarr;
          </button>
        </div>
      </div>

      <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
        Need to set up a new family hub?{' '}
        <Link
          to="/register"
          style={{
            color: 'var(--color-primary, #2E7D32)',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Create account
        </Link>
      </div>
    </AuthLayout>
  );
}
