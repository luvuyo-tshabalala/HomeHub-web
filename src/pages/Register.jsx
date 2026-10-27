import React, { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/firebaseConfig';
import { 
  User, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ShieldCheck, 
  UserPlus,
  Users,
  AlertCircle
} from 'lucide-react';
import AuthLayout from '../components/AuthLayout';
import FormInput from '../components/FormInput';
import { useToast } from '../context/ToastContext';

export default function Register() {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedRoleType, setSelectedRoleType] = useState('Parent'); // 'Parent' | 'Child'
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Dynamic Password Strength Evaluation
  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: 'None', color: '#E0E0E0' };

    let score = 0;
    const hasLowercase = /[a-z]/.test(password);
    const hasUppercase = /[A-Z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const hasSpecial = /[^A-Za-z0-9]/.test(password);

    if (password.length >= 8) score += 1;
    if (hasLowercase && hasUppercase) score += 1;
    if (hasNumber) score += 1;
    if (hasSpecial) score += 1;

    switch (score) {
      case 1:
        return { score: 25, label: 'Weak', color: '#EF4444' };
      case 2:
        return { score: 50, label: 'Fair', color: '#FB8C00' };
      case 3:
        return { score: 75, label: 'Good', color: '#F59E0B' };
      case 4:
        return { score: 100, label: 'Strong', color: '#2E7D32' };
      default:
        return { score: 15, label: 'Very Weak', color: '#EF4444' };
    }
  }, [password]);

  const validateForm = () => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const hasMixedLetters = /[a-z]/.test(password) && /[A-Z]/.test(password);
    const hasNumbers = /[0-9]/.test(password);

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setError('All fields are required. Please fill in every input.');
      return false;
    }
    if (trimmedName.length < 2) {
      setError('Please provide your full name (at least 2 characters).');
      return false;
    }
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please provide a valid email address.');
      return false;
    }
    if (password.length < 6) {
      setError('Password must contain at least 6 characters.');
      return false;
    }
    if (!hasMixedLetters || !hasNumbers) {
      setError('Password must contain both uppercase and lowercase letters and at least one number.');
      return false;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please verify.');
      return false;
    }
    if (!agreedToTerms) {
      setError('You must accept the household data privacy policy to continue.');
      return false;
    }
    return true;
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (!validateForm()) return;

    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      const user = userCredential.user;

      // Role-Based Access Control Sanitization:
      // In compliance with Firestore rules, initial registrations must have role 'Member'
      // and familyId null. Minors are strictly prohibited from role escalation.
      const sanitizedRole = 'Member';

      await setDoc(doc(db, 'users', user.uid), {
        userId: user.uid,
        fullName: fullName.trim(),
        email: user.email,
        role: sanitizedRole,
        intendedRole: selectedRoleType === 'Child' ? 'Child' : 'Parent',
        familyId: null,
        FamilyID: null,
        privacyConsent: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      showSuccess('Account created! Proceeding to household onboarding 🎉');
      navigate('/join-family');
    } catch (err) {
      let msg = 'Registration failed. Please try again.';
      if (err.code === 'auth/email-already-in-use') {
        msg = 'This email is already registered. Please sign in instead.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'The email address format is invalid.';
      } else if (err.code === 'auth/weak-password') {
        msg = 'The password is too weak. Please use a stronger combination.';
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
      subtitle="Join HomeHub to delegate chores, share budgets, and keep family in sync."
      badge="Onboarding"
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

      <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column' }}>
        <FormInput
          label="Full Legal Name"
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

        <FormInput
          label="Email Address"
          type="email"
          icon={Mail}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError('');
          }}
          placeholder="name@family.com"
          autoComplete="email"
          required
          disabled={loading}
        />

        {/* Family Role Intent Selector with RBAC guidance */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary, #757575)', marginBottom: '8px' }}>
            Household Role
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <button
              type="button"
              onClick={() => setSelectedRoleType('Parent')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '12px',
                borderRadius: '12px',
                border: selectedRoleType === 'Parent' ? '2px solid var(--color-primary, #2E7D32)' : '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: selectedRoleType === 'Parent' ? 'rgba(46, 125, 50, 0.08)' : 'var(--bg-surface-subtle, #FAFAFA)',
                color: selectedRoleType === 'Parent' ? 'var(--color-primary, #2E7D32)' : 'var(--text-secondary, #757575)',
                fontWeight: selectedRoleType === 'Parent' ? 700 : 500,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              <ShieldCheck size={18} />
              <span>Parent / Guardian</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRoleType('Child')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '12px',
                borderRadius: '12px',
                border: selectedRoleType === 'Child' ? '2px solid var(--color-secondary, #42A5F5)' : '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: selectedRoleType === 'Child' ? 'rgba(66, 165, 245, 0.08)' : 'var(--bg-surface-subtle, #FAFAFA)',
                color: selectedRoleType === 'Child' ? 'var(--color-secondary, #42A5F5)' : 'var(--text-secondary, #757575)',
                fontWeight: selectedRoleType === 'Child' ? 700 : 500,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              <Users size={18} />
              <span>Child / Member</span>
            </button>
          </div>
          <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-secondary, #757575)', marginTop: '6px' }}>
            {selectedRoleType === 'Child' 
              ? '🛡️ Protected minor profile. Administrative privileges are restricted.' 
              : '🔑 Household administrator privileges will be assigned upon family hub creation.'}
          </span>
        </div>

        <FormInput
          label="Password"
          type={showPassword ? 'text' : 'password'}
          icon={Lock}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError('');
          }}
          placeholder="At least 6 chars, uppercase & number"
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
          <div style={{ marginBottom: '14px', marginTop: '-6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: 600, marginBottom: '4px' }}>
              <span style={{ color: 'var(--text-secondary, #757575)' }}>Strength</span>
              <span style={{ color: passwordStrength.color }}>{passwordStrength.label}</span>
            </div>
            <div style={{ height: '4px', backgroundColor: 'var(--border-color, #E2E8F0)', borderRadius: '2px', overflow: 'hidden' }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${passwordStrength.score}%`, backgroundColor: passwordStrength.color }}
                transition={{ duration: 0.25 }}
                style={{ height: '100%', borderRadius: '2px' }}
              />
            </div>
          </div>
        )}

        <FormInput
          label="Confirm Password"
          type={showConfirmPassword ? 'text' : 'password'}
          icon={Lock}
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (error) setError('');
          }}
          placeholder="Re-enter password"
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

        {/* Privacy Consent Checkbox */}
        <label
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            fontSize: '12px',
            color: 'var(--text-secondary, #757575)',
            marginBottom: '18px',
            cursor: 'pointer',
            lineHeight: 1.4,
          }}
        >
          <input
            type="checkbox"
            checked={agreedToTerms}
            onChange={(e) => setAgreedToTerms(e.target.checked)}
            style={{ width: '16px', height: '16px', accentColor: 'var(--color-primary, #2E7D32)', marginTop: '2px' }}
          />
          <span>
            I agree to the Household Data Privacy policy, isolated family data partitioning, and end-user terms.
          </span>
        </label>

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
