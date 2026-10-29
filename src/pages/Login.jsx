import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  signInWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider, 
  sendPasswordResetEmail 
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/firebaseConfig';
import { 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  LogIn, 
  AlertCircle, 
  CheckCircle2, 
  X, 
  KeyRound 
} from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import FormInput from '../components/FormInput';
import { useToast } from '../context/ToastContext';

// Enforce standard RFC-compliant email formatting with minimum 3-character username requirement
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]{3,}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export default function Login() {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Password reset modal state
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccessMessage, setResetSuccessMessage] = useState('');
  const [resetErrorMessage, setResetErrorMessage] = useState('');

  const validateForm = () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      setError('Please provide both your registered email address and password.');
      return false;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError('Please enter a valid email address with at least 3 characters before the @ (e.g. user@family.com). Incomplete emails like a@gmail.com are disallowed.');
      return false;
    }
    if (password.length < 6) {
      setError('Password must contain at least 6 characters.');
      return false;
    }
    return true;
  };

  const routeUserAfterAuth = async (user) => {
    try {
      const userDocRef = doc(db, 'users', user.uid);
      const userDocSnap = await getDoc(userDocRef);

      if (userDocSnap.exists()) {
        const userData = userDocSnap.data();
        if (!userData.familyId && !userData.FamilyID) {
          navigate('/join-family');
        } else {
          navigate('/dashboard');
        }
      } else {
        // First-time record initialization
        await setDoc(userDocRef, {
          userId: user.uid,
          fullName: user.displayName || user.email.split('@')[0],
          email: user.email,
          role: 'Member',
          familyId: null,
          FamilyID: null,
          photoURL: user.photoURL || null,
          rewardPoints: 0,
          points: 0,
          completedChoresCount: 0,
          streak: 0,
          privacyConsent: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        navigate('/join-family');
      }
    } catch (fsErr) {
      console.warn('Profile navigation lookup warning:', fsErr);
      navigate('/dashboard');
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateForm()) return;

    setLoading(true);
    const trimmedEmail = email.trim();

    try {
      const userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      const user = userCredential.user;

      showSuccess(`Welcome back, ${user.displayName || user.email.split('@')[0]}! 👋`);
      await routeUserAfterAuth(user);
    } catch (err) {
      let msg = 'Failed to sign in. Please verify your credentials.';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        msg = 'Invalid email or password. Please verify your credentials or create an account.';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'Access temporarily restricted due to multiple failed attempts. Try again later or reset your password.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Please enter a valid RFC-compliant email address format.';
      }
      setError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      showSuccess(`Signed in with Google as ${user.displayName || user.email}! 🎉`);
      await routeUserAfterAuth(user);
    } catch (err) {
      console.error('Google Sign-In Error:', err);
      if (err.code !== 'auth/popup-closed-by-user') {
        const msg = err.message || 'Failed to sign in with Google. Please try again.';
        setError(msg);
        showError(msg);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleOpenResetModal = () => {
    setResetEmail(email.trim());
    setResetErrorMessage('');
    setResetSuccessMessage('');
    setIsResetModalOpen(true);
  };

  const handleSendPasswordReset = async (e) => {
    e.preventDefault();
    setResetErrorMessage('');
    setResetSuccessMessage('');

    const targetEmail = resetEmail.trim();
    if (!targetEmail || !EMAIL_REGEX.test(targetEmail)) {
      setResetErrorMessage('Please enter a valid email address (at least 3 characters before @) to receive password reset instructions.');
      return;
    }

    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setResetSuccessMessage(`Password reset link sent to ${targetEmail}. Please check your inbox (and spam folder).`);
      showSuccess('Password reset link sent! Check your inbox.');
    } catch (err) {
      let msg = 'Could not send reset email. Please verify the address and try again.';
      if (err.code === 'auth/user-not-found') {
        msg = 'No account found with this email address.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Please enter a valid email format.';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'Too many requests. Please wait a few moments before trying again.';
      }
      setResetErrorMessage(msg);
      showError(msg);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome Back"
      subtitle="Sign in to sync with your household dashboard, chores, and family updates."
      badge="Household Portal"
    >
      {error && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '12px 14px',
            backgroundColor: '#FFEBEE',
            color: '#D32F2F',
            borderRadius: '12px',
            fontSize: '13px',
            fontWeight: 600,
            marginBottom: '1rem',
            border: '1px solid #FFCDD2',
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {/* Google Sign-in Button */}
      <motion.button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={googleLoading || loading}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        style={{
          width: '100%',
          height: '48px',
          borderRadius: '12px',
          backgroundColor: 'var(--bg-surface, #FFFFFF)',
          color: 'var(--text-primary, #212121)',
          border: '1px solid var(--border-color, #CBD5E1)',
          fontSize: '14px',
          fontWeight: 600,
          cursor: (googleLoading || loading) ? 'wait' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12px',
          boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
          marginBottom: '18px',
          transition: 'border-color 0.15s ease',
        }}
      >
        {/* Google Multicolor Logo */}
        <svg width="18" height="18" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
          />
        </svg>
        <span>{googleLoading ? 'Connecting to Google...' : 'Sign in with Google'}</span>
      </motion.button>

      {/* Divider */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          margin: '0 0 18px 0',
        }}
      >
        <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color, #E2E8F0)' }} />
        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary, #757575)', textTransform: 'uppercase' }}>
          or with email
        </span>
        <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color, #E2E8F0)' }} />
      </div>

      <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column' }}>
        <FormInput
          label="Email Address *"
          type="email"
          icon={Mail}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError('');
          }}
          placeholder="e.g. sarah.jenkins@family.com"
          autoComplete="email"
          required
          disabled={loading || googleLoading}
        />

        <div>
          <FormInput
            label="Password *"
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
            disabled={loading || googleLoading}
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

          {/* Forgot Password Trigger */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '-8px', marginBottom: '14px' }}>
            <button
              type="button"
              onClick={handleOpenResetModal}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-primary, #2E7D32)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                padding: '4px 0',
                textDecoration: 'underline',
              }}
            >
              Forgot Password?
            </button>
          </div>
        </div>

        <motion.button
          type="submit"
          disabled={loading || googleLoading}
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
      </div>

      {/* Password Reset Modal */}
      <AnimatePresence>
        {isResetModalOpen && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              backdropFilter: 'blur(3px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 10000,
              padding: '16px',
            }}
            onClick={() => setIsResetModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: 'var(--bg-surface, #FFFFFF)',
                borderRadius: '16px',
                padding: '24px',
                maxWidth: '440px',
                width: '100%',
                boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
                border: '1px solid var(--border-color, #E2E8F0)',
                boxSizing: 'border-box',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '10px',
                      backgroundColor: 'rgba(46, 125, 50, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--color-primary, #2E7D32)',
                    }}
                  >
                    <KeyRound size={20} />
                  </div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                    Reset Password
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsResetModalOpen(false)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-secondary, #757575)',
                    cursor: 'pointer',
                    padding: '4px',
                  }}
                  aria-label="Close modal"
                >
                  <X size={20} />
                </button>
              </div>

              <p style={{ fontSize: '13px', color: 'var(--text-secondary, #757575)', margin: '0 0 16px 0', lineHeight: 1.4 }}>
                Enter the email address associated with your HomeHub account. We will send you a secure link to reset your password.
              </p>

              {resetSuccessMessage && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    padding: '12px',
                    backgroundColor: 'rgba(46, 125, 50, 0.12)',
                    color: 'var(--color-primary, #2E7D32)',
                    borderRadius: '10px',
                    fontSize: '13px',
                    fontWeight: 500,
                    marginBottom: '16px',
                    border: '1px solid rgba(46, 125, 50, 0.3)',
                  }}
                >
                  <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{resetSuccessMessage}</span>
                </div>
              )}

              {resetErrorMessage && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    padding: '12px',
                    backgroundColor: '#FFEBEE',
                    color: '#D32F2F',
                    borderRadius: '10px',
                    fontSize: '13px',
                    fontWeight: 500,
                    marginBottom: '16px',
                    border: '1px solid #FFCDD2',
                  }}
                >
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{resetErrorMessage}</span>
                </div>
              )}

              {!resetSuccessMessage ? (
                <form onSubmit={handleSendPasswordReset}>
                  <FormInput
                    label="Account Email Address"
                    type="email"
                    icon={Mail}
                    value={resetEmail}
                    onChange={(e) => {
                      setResetEmail(e.target.value);
                      if (resetErrorMessage) setResetErrorMessage('');
                    }}
                    placeholder="e.g. sarah.jenkins@family.com"
                    autoComplete="email"
                    required
                    disabled={resetLoading}
                  />

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                    <button
                      type="button"
                      onClick={() => setIsResetModalOpen(false)}
                      style={{
                        padding: '10px 16px',
                        borderRadius: '10px',
                        border: '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                        color: 'var(--text-secondary, #757575)',
                        fontSize: '13px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Cancel
                    </button>
                    <motion.button
                      type="submit"
                      disabled={resetLoading}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      style={{
                        padding: '10px 18px',
                        borderRadius: '10px',
                        border: 'none',
                        backgroundColor: 'var(--color-primary, #2E7D32)',
                        color: '#FFFFFF',
                        fontSize: '13px',
                        fontWeight: 700,
                        cursor: resetLoading ? 'wait' : 'pointer',
                      }}
                    >
                      {resetLoading ? 'Sending...' : 'Send Reset Link'}
                    </motion.button>
                  </div>
                </form>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button
                    type="button"
                    onClick={() => setIsResetModalOpen(false)}
                    style={{
                      padding: '10px 20px',
                      borderRadius: '10px',
                      border: 'none',
                      backgroundColor: 'var(--color-primary, #2E7D32)',
                      color: '#FFFFFF',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Done
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AuthLayout>
  );
}
