import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/firebaseConfig';
import { Mail, Lock, Eye, EyeOff, LogIn } from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import FormInput from '../components/FormInput';
import { useToast } from '../context/ToastContext';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/firebaseConfig';
import { Mail, Lock, Eye, EyeOff, ShieldCheck, LogIn, AlertCircle } from 'lucide-react';
import './Login.css';

// Default Admin configuration
const DEFAULT_ADMIN = {
  email: 'admin@homehub.com',
  password: 'Admin123!',
  fullName: 'System Administrator',
  role: 'Parent', // or 'Admin'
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

  // Helper: Seed or ensure admin exists in Firestore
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
          createdAt: serverTimestamp(),
        });
      }
    } catch (fsErr) {
      console.warn('Firestore write warning (rules or offline):', fsErr.message);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please provide both your email address and password.');
      setError('Please provide both your email and password.');
      return;
    }

    setLoading(true);

    // Bypass check: allow immediate local access if matching default admin
    if (trimmedEmail.toLowerCase() === DEFAULT_ADMIN.email && password === DEFAULT_ADMIN.password) {
      sessionStorage.setItem('admin_bypass', 'true');
      sessionStorage.setItem('user_role', 'Admin');
    }

    try {
      const userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      const user = userCredential.user;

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
        const defaultProfile = {
          userId: user.uid,
          fullName: user.displayName || user.email.split('@')[0],
          email: user.email,
          role: user.email === 'admin@homehub.com' ? 'Admin' : 'Member',
          familyId: 'FAM-DEFAULT',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        await setDoc(userDocRef, defaultProfile);
        navigate('/dashboard');
      }
    } catch (err) {
      let msg = 'Failed to sign in. Please verify your credentials.';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        msg = 'Invalid email or password. Please verify your credentials.';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'Too many attempts. Please wait a few moments and try again.';
      // 1. Attempt standard Firebase Auth sign-in
      let userCredential;
      try {
        userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } catch (authError) {
        // If default admin doesn't exist yet in Firebase Auth, auto-create it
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

      // 2. Ensure Firestore profile exists for this admin
      if (trimmedEmail.toLowerCase() === DEFAULT_ADMIN.email) {
        await ensureAdminInFirestore(user.uid, user.email);
      }

      navigate('/dashboard');
    } catch (err) {
      // If Firestore or Firebase Auth completely fails, but credentials match default admin, grant emergency access
      if (trimmedEmail.toLowerCase() === DEFAULT_ADMIN.email && password === DEFAULT_ADMIN.password) {
        console.warn('Network or Firestore failed. Granting offline Admin fallback.');
        navigate('/dashboard');
        return;
      }

      switch (err.code) {
        case 'auth/invalid-credential':
        case 'auth/user-not-found':
        case 'auth/wrong-password':
          setError('Invalid email or password. Please verify and try again.');
          break;
        case 'auth/invalid-email':
          setError('Please enter a valid email address format.');
          break;
        default:
          setError(err.message || 'Login failed. Please check your connection.');
      }
      setError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Instant one-click admin login for testing
  const handleQuickAdminLogin = () => {
    setEmail(DEFAULT_ADMIN.email);
    setPassword(DEFAULT_ADMIN.password);
  };

  // Emergency direct bypass into Dashboard
  const handleEmergencyBypass = () => {
    sessionStorage.setItem('admin_bypass', 'true');
    sessionStorage.setItem('user_role', 'Admin');
    navigate('/dashboard');
  };

  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to sync with your household dashboard and family updates."
      badge="Household Portal"
    >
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
          error={error}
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

        {/* Call to action with spring scale micro-interaction */}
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
    <div className="login-wrapper" style={styles.container}>
      <div className="login-card" style={styles.card}>
        <header style={styles.header}>
          <div style={styles.badge}>HomeHub</div>
          <h1 style={styles.title}>Welcome Back</h1>
          <p style={styles.subtitle}>Sign in to access your household dashboard.</p>
        </header>

        {error && (
          <div style={styles.errorBox}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} style={styles.form}>
          <div style={styles.formGroup}>
            <label style={styles.label}>Email Address</label>
            <div style={styles.inputWrapper}>
              <Mail size={18} color="#757575" />
              <input
                type="email"
                placeholder="name@family.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={styles.input}
                disabled={loading}
              />
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Password</label>
            <div style={styles.inputWrapper}>
              <Lock size={18} color="#757575" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={styles.input}
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} style={styles.submitBtn}>
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        {/* Quick Admin Dev Tools */}
        <div style={styles.adminDevBox}>
          <div style={styles.devHeader}>
            <ShieldCheck size={16} color="#2E7D32" />
            <span style={{ fontSize: '12px', fontWeight: '700', color: '#2E7D32' }}>Admin Dev Helpers</span>
          </div>
          <div style={styles.devActions}>
            <button type="button" onClick={handleQuickAdminLogin} style={styles.devBtnSecondary}>
              Auto-fill Admin
            </button>
            <button type="button" onClick={handleEmergencyBypass} style={styles.devBtnPrimary}>
              Bypass to Dashboard &rarr;
            </button>
          </div>
        </div>

        <footer style={styles.footer}>
          <p style={{ margin: 0, fontSize: '13px', color: '#757575' }}>
            Need an account? <Link to="/register" style={{ color: '#2E7D32', fontWeight: '700' }}>Sign Up</Link>
          </p>
        </footer>
      </div>
    </AuthLayout>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: '1rem',
    fontFamily: 'system-ui, sans-serif',
  },
  card: {
    width: '100%',
    maxWidth: '440px',
    backgroundColor: '#FFFFFF',
    borderRadius: '16px',
    padding: '2rem',
    boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
    border: '1px solid #E0E0E0',
  },
  header: { marginBottom: '1.5rem', textAlign: 'center' },
  badge: {
    display: 'inline-block',
    fontSize: '11px',
    fontWeight: '700',
    color: '#2E7D32',
    backgroundColor: '#E8F5E9',
    padding: '4px 10px',
    borderRadius: '20px',
    marginBottom: '8px',
  },
  title: { fontSize: '24px', fontWeight: '700', margin: '0 0 6px 0', color: '#212121' },
  subtitle: { fontSize: '13px', color: '#757575', margin: 0 },
  errorBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 14px',
    backgroundColor: '#FFEBEE',
    color: '#D32F2F',
    borderRadius: '8px',
    fontSize: '13px',
    marginBottom: '1rem',
  },
  form: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '12px', fontWeight: '600', color: '#424242' },
  inputWrapper: {
    display: 'flex',
    alignItems: 'center',
    border: '1px solid #E0E0E0',
    borderRadius: '10px',
    padding: '0 12px',
    backgroundColor: '#FAFAFA',
    height: '46px',
    gap: '8px',
  },
  input: {
    flex: 1,
    border: 'none',
    outline: 'none',
    backgroundColor: 'transparent',
    fontSize: '14px',
  },
  eyeBtn: { background: 'none', border: 'none', cursor: 'pointer', color: '#757575', display: 'flex' },
  submitBtn: {
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    border: 'none',
    height: '46px',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: '700',
    cursor: 'pointer',
    marginTop: '6px',
  },
  adminDevBox: {
    marginTop: '1.5rem',
    padding: '12px',
    backgroundColor: '#F1F8E9',
    border: '1px dashed #A5D6A7',
    borderRadius: '10px',
  },
  devHeader: { display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' },
  devActions: { display: 'flex', gap: '8px' },
  devBtnSecondary: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    border: '1px solid #C8E6C9',
    color: '#2E7D32',
    padding: '6px 10px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  devBtnPrimary: {
    flex: 1,
    backgroundColor: '#2E7D32',
    border: 'none',
    color: '#FFFFFF',
    padding: '6px 10px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  footer: { marginTop: '1.5rem', textAlign: 'center' },
};