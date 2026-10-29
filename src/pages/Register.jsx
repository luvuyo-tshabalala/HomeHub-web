import React, { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/firebaseConfig';
import { 
  User, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  UserPlus, 
  AlertCircle,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import FormInput from '../components/FormInput';
import { useToast } from '../context/ToastContext';

// Enforce standard RFC-compliant email formatting with minimum 3-character username requirement
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]{3,}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// Require minimum 2 words (first name + last name) and at least 4 alphabetical characters
const FULL_NAME_REGEX = /^[a-zA-Z]{2,}(?:\s[a-zA-Z]{2,})+$/;

// Minimum 8 characters, containing uppercase, lowercase, numeric digit, and special character
const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])/;

export default function Register() {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Dynamic Password Strength Evaluation
  const passwordCriteria = useMemo(() => {
    return {
      minLength: password.length >= 8,
      hasLower: /[a-z]/.test(password),
      hasUpper: /[A-Z]/.test(password),
      hasNumber: /\d/.test(password),
      hasSpecial: /[!@#$%^&*]/.test(password),
    };
  }, [password]);

  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: 'Enter Password', color: '#E0E0E0' };

    let score = 0;
    if (passwordCriteria.minLength) score += 20;
    if (passwordCriteria.hasLower) score += 20;
    if (passwordCriteria.hasUpper) score += 20;
    if (passwordCriteria.hasNumber) score += 20;
    if (passwordCriteria.hasSpecial) score += 20;

    switch (score) {
      case 20:
      case 40:
        return { score, label: 'Weak', color: '#EF4444' };
      case 60:
        return { score, label: 'Fair (Add Special/Digit)', color: '#FB8C00' };
      case 80:
        return { score, label: 'Good (Missing 1 requirement)', color: '#F59E0B' };
      case 100:
        return { score, label: 'Strong & Compliant', color: '#2E7D32' };
      default:
        return { score: 10, label: 'Very Weak', color: '#EF4444' };
    }
  }, [password, passwordCriteria]);

  // Immediate Password Parity Check
  const passwordsMatch = useMemo(() => {
    if (!confirmPassword) return null;
    return password === confirmPassword;
  }, [password, confirmPassword]);

  const validateForm = () => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setError('All fields are mandatory. Please fill in every required input.');
      return false;
    }

    // 1. Full Name Validation
    if (!FULL_NAME_REGEX.test(trimmedName)) {
      setError('Please provide your full legal name (minimum 2 words: first and last name, at least 4 letters).');
      return false;
    }

    // 2. Strict Email Validation
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError('Invalid email address. Username must be at least 3 characters before @ (e.g. user@family.com; test emails like a@gmail.com are rejected).');
      return false;
    }

    // 3. Password Strength (>= 8 chars, uppercase, lowercase, digit, special char)
    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return false;
    }

    if (!PASSWORD_COMPLEXITY_REGEX.test(password)) {
      setError('Password must include at least one uppercase letter, one lowercase letter, one number, and one special character (!@#$%^&*).');
      return false;
    }

    // 4. Password Parity
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your password to ensure parity.');
      return false;
    }

    // 5. Legal Terms & Privacy Consent
    if (!agreedToTerms) {
      setError('You must accept the Terms of Use and Household Data Privacy policy to proceed.');
      return false;
    }

    return true;
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateForm()) return;

    setLoading(true);
    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        trimmedEmail,
        password
      );
      const user = userCredential.user;

      // In compliance with functional RBAC specifications, every newly registered user
      // is initialized with role: 'Member' and familyId: null.
      await setDoc(doc(db, 'users', user.uid), {
        userId: user.uid,
        fullName: trimmedName,
        email: user.email,
        role: 'Member',
        familyId: null,
        FamilyID: null,
        rewardPoints: 0,
        points: 0,
        completedChoresCount: 0,
        streak: 0,
        privacyConsent: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      showSuccess('Account created! Proceeding to household onboarding 🎉');
      navigate('/join-family');
    } catch (err) {
      let msg = 'Registration failed. Please check your credentials and try again.';
      if (err.code === 'auth/email-already-in-use') {
        msg = 'This email is already registered. Please sign in instead.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'The email address format is invalid.';
      } else if (err.code === 'auth/weak-password') {
        msg = 'The password is too weak. Please use an 8+ character password with letters, digits, and special characters.';
      } else if (err.message) {
        msg = err.message;
      }
      setError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create Account"
      subtitle="Join HomeHub to coordinate chores, track domestic budgets, and sync family live location."
      badge="Household Onboarding"
    >
      {/* Top Level Error Alert */}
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

      <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column' }}>
        {/* Full Legal Name */}
        <FormInput
          label="Full Legal Name (First & Last Name) *"
          icon={User}
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            if (error) setError('');
          }}
          placeholder="e.g. Sarah Jenkins"
          autoComplete="name"
          required
          disabled={loading}
        />

        {/* Strict Email Address */}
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
          disabled={loading}
        />

        {/* Password Input */}
        <FormInput
          label="Password (Min 8 chars, uppercase, lowercase, digit & symbol) *"
          type={showPassword ? 'text' : 'password'}
          icon={Lock}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError('');
          }}
          placeholder="At least 8 chars with mixed case, digit & special"
          autoComplete="new-password"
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
              }}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          }
        />

        {/* Dynamic Password Strength Visualizer */}
        {password && (
          <div style={{ marginBottom: '16px', marginTop: '-6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 600, marginBottom: '4px' }}>
              <span style={{ color: 'var(--text-secondary, #757575)' }}>Security Strength</span>
              <span style={{ color: passwordStrength.color, fontWeight: 700 }}>{passwordStrength.label}</span>
            </div>
            <div style={{ height: '5px', backgroundColor: 'var(--border-color, #E2E8F0)', borderRadius: '3px', overflow: 'hidden' }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${passwordStrength.score}%`, backgroundColor: passwordStrength.color }}
                transition={{ duration: 0.25 }}
                style={{ height: '100%', borderRadius: '3px' }}
              />
            </div>

            {/* Checklist of requirements */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', marginTop: '8px', fontSize: '11px' }}>
              <span style={{ color: passwordCriteria.minLength ? '#2E7D32' : '#757575', display: 'flex', alignItems: 'center', gap: '4px' }}>
                {passwordCriteria.minLength ? '✓' : '○'} 8+ characters
              </span>
              <span style={{ color: passwordCriteria.hasUpper && passwordCriteria.hasLower ? '#2E7D32' : '#757575', display: 'flex', alignItems: 'center', gap: '4px' }}>
                {passwordCriteria.hasUpper && passwordCriteria.hasLower ? '✓' : '○'} Upper & lowercase
              </span>
              <span style={{ color: passwordCriteria.hasNumber ? '#2E7D32' : '#757575', display: 'flex', alignItems: 'center', gap: '4px' }}>
                {passwordCriteria.hasNumber ? '✓' : '○'} Numeric digit (0-9)
              </span>
              <span style={{ color: passwordCriteria.hasSpecial ? '#2E7D32' : '#757575', display: 'flex', alignItems: 'center', gap: '4px' }}>
                {passwordCriteria.hasSpecial ? '✓' : '○'} Special char (!@#$%^&*)
              </span>
            </div>
          </div>
        )}

        {/* Confirm Password Input */}
        <FormInput
          label="Confirm Password *"
          type={showConfirmPassword ? 'text' : 'password'}
          icon={Lock}
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (error) setError('');
          }}
          placeholder="Re-enter identical password"
          autoComplete="new-password"
          required
          disabled={loading}
          rightAction={
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary, #757575)',
                cursor: 'pointer',
                padding: '4px',
                display: 'flex',
              }}
            >
              {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          }
        />

        {/* Immediate Inline Password Parity Validation Banner */}
        <AnimatePresence>
          {confirmPassword.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 600,
                marginTop: '-8px',
                marginBottom: '16px',
                backgroundColor: passwordsMatch ? 'rgba(46, 125, 50, 0.1)' : '#FFEBEE',
                color: passwordsMatch ? '#2E7D32' : '#D32F2F',
                border: passwordsMatch ? '1px solid rgba(46, 125, 50, 0.3)' : '1px solid #FFCDD2',
              }}
            >
              {passwordsMatch ? (
                <>
                  <CheckCircle2 size={16} />
                  <span>Passwords match! Ready to proceed.</span>
                </>
              ) : (
                <>
                  <XCircle size={16} />
                  <span>Passwords do not match. Please ensure both fields are identical.</span>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Privacy Consent Checkbox with Links */}
        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            fontSize: '12px',
            color: 'var(--text-secondary, #757575)',
            marginBottom: '18px',
            cursor: 'pointer',
            lineHeight: 1.45,
          }}
        >
          <input
            type="checkbox"
            checked={agreedToTerms}
            onChange={(e) => setAgreedToTerms(e.target.checked)}
            style={{ width: '16px', height: '16px', accentColor: 'var(--color-primary, #2E7D32)', marginTop: '2px' }}
          />
          <span>
            I have read and agree to the{' '}
            <Link to="/terms-and-privacy" target="_blank" style={{ color: 'var(--color-primary, #2E7D32)', fontWeight: 600 }}>
              Terms of Use
            </Link>
            ,{' '}
            <Link to="/terms-and-privacy" target="_blank" style={{ color: 'var(--color-primary, #2E7D32)', fontWeight: 600 }}>
              Household Privacy Policy
            </Link>
            , and{' '}
            <Link to="/compliance" target="_blank" style={{ color: 'var(--color-primary, #2E7D32)', fontWeight: 600 }}>
              POPIA/GDPR Compliance Rights
            </Link>
            .
          </span>
        </label>

        {/* Submit Button */}
        <motion.button
          type="submit"
          disabled={loading || (confirmPassword.length > 0 && !passwordsMatch)}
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
            opacity: (confirmPassword.length > 0 && !passwordsMatch) ? 0.6 : 1,
          }}
        >
          <UserPlus size={18} />
          <span>{loading ? 'Creating Household Profile...' : 'Complete Registration'}</span>
        </motion.button>
      </form>

      <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
        Already have a household account?{' '}
        <Link
          to="/login"
          style={{
            color: 'var(--color-primary, #2E7D32)',
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Sign in here
        </Link>
      </div>
    </AuthLayout>
  );
}
