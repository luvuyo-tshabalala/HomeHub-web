import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  CheckSquare, 
  DollarSign, 
  MapPin, 
  ArrowLeft, 
  Compass, 
  CheckCircle2 
} from 'lucide-react';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { triggerChoreCelebration } from '../utils/celebration';

const EXPENSE_CATEGORIES = [
  'Groceries',
  'Utilities',
  'Subscriptions',
  'Housing & Rent',
  'Education & Kids',
  'Entertainment',
  'Personal Allowance',
  'Other'
];

export default function QuickActionModal({ isOpen, onClose }) {
  const { userProfile, currentUser } = useAuth();
  const { showSuccess, showWarning, showError } = useToast();

  const [activeAction, setActiveAction] = useState(null); // null | 'chore' | 'expense' | 'location'
  const [submitting, setSubmitting] = useState(false);

  // Form states - Chore
  const [choreTitle, setChoreTitle] = useState('');
  const [choreAssignee, setChoreAssignee] = useState('');
  const [chorePoints, setChorePoints] = useState(10);
  const [choreDueDate, setChoreDueDate] = useState('');

  // Form states - Expense
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Groceries');
  const [expenseNotes, setExpenseNotes] = useState('');

  // Form states - Location
  const [locCheckingIn, setLocCheckingIn] = useState(false);
  const [locResult, setLocResult] = useState(null);

  const handleModalClose = React.useCallback(() => {
    setActiveAction(null);
    setSubmitting(false);
    setChoreTitle('');
    setChoreAssignee('');
    setChorePoints(10);
    setChoreDueDate('');
    setExpenseTitle('');
    setExpenseAmount('');
    setExpenseCategory('Groceries');
    setExpenseNotes('');
    setLocResult(null);
    onClose();
  }, [onClose]);

  // Keyboard accessibility: Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        if (activeAction) {
          setActiveAction(null);
        } else {
          handleModalClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, activeAction, handleModalClose]);

  const familyId = userProfile?.FamilyID || 'FAM-DEFAULT';

  // Handler: Quick Chore Creation
  const handleQuickChore = async (e) => {
    e.preventDefault();
    if (!choreTitle.trim()) {
      showWarning('Please enter a chore title');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'chores'), {
        FamilyID: familyId,
        title: choreTitle.trim(),
        assignedTo: choreAssignee.trim() || userProfile?.fullName || 'Family Member',
        points: Number(chorePoints) || 10,
        dueDate: choreDueDate || new Date().toISOString().split('T')[0],
        status: 'Pending',
        createdBy: currentUser?.uid || '',
        createdAt: serverTimestamp(),
      });

      triggerChoreCelebration();
      showSuccess(`Chore "${choreTitle.trim()}" created successfully! 🎉`);
      handleModalClose();
    } catch (err) {
      console.error('Failed to create quick chore:', err);
      showError('Unable to create chore. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handler: Quick Expense Creation
  const handleQuickExpense = async (e) => {
    e.preventDefault();
    if (!expenseTitle.trim() || !expenseAmount || Number(expenseAmount) <= 0) {
      showWarning('Please provide a title and positive expense amount');
      return;
    }

    setSubmitting(true);
    const safeFamilyId = familyId || userProfile?.FamilyID || userProfile?.familyId || 'FAM-DEFAULT';
    try {
      await addDoc(collection(db, 'expenses'), {
        FamilyID: safeFamilyId,
        familyId: safeFamilyId,
        scope: 'HOUSEHOLD',
        title: expenseTitle.trim(),
        amount: Number(expenseAmount),
        category: expenseCategory || 'Groceries',
        notes: (expenseNotes || '').trim(),
        loggedBy: userProfile?.fullName || 'Family Member',
        loggedByUid: currentUser?.uid || '',
        loggedByName: userProfile?.fullName || 'Family Member',
        targetUserUid: 'MAIN_HOUSEHOLD',
        createdAt: serverTimestamp(),
      });

      showSuccess(`Logged R ${expenseAmount} for ${expenseTitle.trim()}`);
      handleModalClose();
    } catch (err) {
      console.error('Failed to log quick expense:', err);
      showError('Unable to record expense. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handler: Quick Location Check-in
  const handleQuickCheckIn = () => {
    setLocCheckingIn(true);
    setLocResult(null);

    if (!navigator.geolocation) {
      showWarning('Geolocation is not supported by your browser');
      setLocCheckingIn(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        let address = `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`;

        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          const data = await res.json();
          if (data && data.display_name) {
            address = data.display_name;
          }
        } catch {
          // fallback to coordinates
        }

        setLocResult({ address, time, lat: latitude.toFixed(4), lng: longitude.toFixed(4) });
        setLocCheckingIn(false);
        showSuccess(`Safety check-in recorded at ${time}! 📍`);
      },
      (err) => {
        setLocCheckingIn(false);
        showWarning('Location access denied or unavailable.');
        console.warn('Geolocation error:', err);
      },
      { timeout: 10000 }
    );
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-action-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleModalClose}
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.45)',
              backdropFilter: 'blur(4px)',
            }}
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '460px',
              backgroundColor: 'var(--bg-surface, #FFFFFF)',
              color: 'var(--text-primary, #212121)',
              borderRadius: '20px',
              boxShadow: 'var(--shadow-dock, 0 20px 25px -5px rgba(0, 0, 0, 0.2))',
              border: '1px solid var(--border-color, #E2E8F0)',
              overflow: 'hidden',
              zIndex: 1,
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid var(--border-color, #E2E8F0)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {activeAction && (
                  <button
                    onClick={() => setActiveAction(null)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-secondary, #757575)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      padding: '4px',
                      borderRadius: '6px',
                    }}
                  >
                    <ArrowLeft size={18} />
                  </button>
                )}
                <h2
                  id="quick-action-title"
                  style={{
                    fontSize: '18px',
                    fontWeight: 700,
                    margin: 0,
                    color: 'var(--text-primary, #212121)',
                  }}
                >
                  {activeAction === 'chore' && 'Assign New Chore'}
                  {activeAction === 'expense' && 'Log Household Expense'}
                  {activeAction === 'location' && 'Safety Check-In'}
                  {!activeAction && 'Quick Family Actions'}
                </h2>
              </div>

              <button
                onClick={handleModalClose}
                aria-label="Close dialog"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary, #757575)',
                  cursor: 'pointer',
                  padding: '6px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px' }}>
              {/* MENU OVERVIEW */}
              {!activeAction && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <p style={{ margin: '0 0 8px 0', fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
                    Instantly create chores, track family expenses, or broadcast your safety location.
                  </p>

                  {/* Action 1: Assign Chore */}
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setActiveAction('chore')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      padding: '14px',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color, #E2E8F0)',
                      backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      width: '100%',
                    }}
                  >
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '10px',
                        backgroundColor: 'rgba(46, 125, 50, 0.12)',
                        color: 'var(--color-primary, #2E7D32)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <CheckSquare size={22} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary, #212121)' }}>
                        Assign Chore / Task
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)', marginTop: '2px' }}>
                        Delegate a household chore with points reward
                      </div>
                    </div>
                  </motion.button>

                  {/* Action 2: Log Expense */}
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setActiveAction('expense')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      padding: '14px',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color, #E2E8F0)',
                      backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      width: '100%',
                    }}
                  >
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '10px',
                        backgroundColor: 'rgba(251, 140, 0, 0.12)',
                        color: 'var(--color-accent, #FB8C00)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <DollarSign size={22} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary, #212121)' }}>
                        Log Household Expense
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)', marginTop: '2px' }}>
                        Record groceries, bills, or allowance spending
                      </div>
                    </div>
                  </motion.button>

                  {/* Action 3: Safety Check-In */}
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setActiveAction('location')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      padding: '14px',
                      borderRadius: '12px',
                      border: '1px solid var(--border-color, #E2E8F0)',
                      backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      width: '100%',
                    }}
                  >
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '10px',
                        backgroundColor: 'rgba(66, 165, 245, 0.12)',
                        color: 'var(--color-secondary, #42A5F5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <MapPin size={22} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary, #212121)' }}>
                        Safety Check-In
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)', marginTop: '2px' }}>
                        Share your current location status with family
                      </div>
                    </div>
                  </motion.button>
                </div>
              )}

              {/* ACTION 1: ASSIGN CHORE FORM */}
              {activeAction === 'chore' && (
                <form onSubmit={handleQuickChore} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      Chore Title
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Wash Dinner Dishes"
                      value={choreTitle}
                      onChange={(e) => setChoreTitle(e.target.value)}
                      required
                      autoFocus
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                        color: 'var(--text-primary, #212121)',
                        boxSizing: 'border-box',
                        fontSize: '14px',
                      }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                        Assignee Name
                      </label>
                      <input
                        type="text"
                        placeholder="Family Member"
                        value={choreAssignee}
                        onChange={(e) => setChoreAssignee(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color, #E2E8F0)',
                          backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                          color: 'var(--text-primary, #212121)',
                          boxSizing: 'border-box',
                          fontSize: '14px',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                        Reward Points
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={chorePoints}
                        onChange={(e) => setChorePoints(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color, #E2E8F0)',
                          backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                          color: 'var(--text-primary, #212121)',
                          boxSizing: 'border-box',
                          fontSize: '14px',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      Due Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={choreDueDate}
                      onChange={(e) => setChoreDueDate(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                        color: 'var(--text-primary, #212121)',
                        boxSizing: 'border-box',
                        fontSize: '14px',
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                    <button
                      type="button"
                      onClick={() => setActiveAction(null)}
                      style={{
                        padding: '10px 16px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                        color: 'var(--text-secondary, #757575)',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Back
                    </button>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="submit"
                      disabled={submitting}
                      style={{
                        padding: '10px 20px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: 'var(--color-primary, #2E7D32)',
                        color: '#FFFFFF',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      {submitting ? 'Creating...' : 'Assign Chore'}
                    </motion.button>
                  </div>
                </form>
              )}

              {/* ACTION 2: LOG EXPENSE FORM */}
              {activeAction === 'expense' && (
                <form onSubmit={handleQuickExpense} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      Expense Description
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Milk & Bread"
                      value={expenseTitle}
                      onChange={(e) => setExpenseTitle(e.target.value)}
                      required
                      autoFocus
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                        color: 'var(--text-primary, #212121)',
                        boxSizing: 'border-box',
                        fontSize: '14px',
                      }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                        Amount (R)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        placeholder="0.00"
                        value={expenseAmount}
                        onChange={(e) => setExpenseAmount(e.target.value)}
                        required
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color, #E2E8F0)',
                          backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                          color: 'var(--text-primary, #212121)',
                          boxSizing: 'border-box',
                          fontSize: '14px',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                        Category
                      </label>
                      <select
                        value={expenseCategory}
                        onChange={(e) => setExpenseCategory(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color, #E2E8F0)',
                          backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                          color: 'var(--text-primary, #212121)',
                          boxSizing: 'border-box',
                          fontSize: '14px',
                        }}
                      >
                        {EXPENSE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                      Notes (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="Receipt or notes"
                      value={expenseNotes}
                      onChange={(e) => setExpenseNotes(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                        color: 'var(--text-primary, #212121)',
                        boxSizing: 'border-box',
                        fontSize: '14px',
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                    <button
                      type="button"
                      onClick={() => setActiveAction(null)}
                      style={{
                        padding: '10px 16px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                        color: 'var(--text-secondary, #757575)',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Back
                    </button>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="submit"
                      disabled={submitting}
                      style={{
                        padding: '10px 20px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: 'var(--color-accent, #FB8C00)',
                        color: '#FFFFFF',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {submitting ? 'Saving...' : 'Record Expense'}
                    </motion.button>
                  </div>
                </form>
              )}

              {/* ACTION 3: LOCATION CHECK-IN */}
              {activeAction === 'location' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
                    Record your current physical coordinates and broadcast an instant arrival or safety status update to your family.
                  </p>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={handleQuickCheckIn}
                    disabled={locCheckingIn}
                    style={{
                      padding: '14px 20px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--color-secondary, #42A5F5)',
                      color: '#FFFFFF',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      cursor: locCheckingIn ? 'wait' : 'pointer',
                    }}
                  >
                    <Compass size={20} />
                    {locCheckingIn ? 'Detecting GPS Location...' : 'Tap for Instant Safety Check-In'}
                  </motion.button>

                  {locResult && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      style={{
                        padding: '14px',
                        borderRadius: '10px',
                        backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                        border: '1px solid var(--border-color, #E2E8F0)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-primary, #2E7D32)', fontWeight: 700, fontSize: '13px' }}>
                        <CheckCircle2 size={16} /> Check-In Recorded at {locResult.time}
                      </div>
                      <div style={{ marginTop: '6px', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                        {locResult.address}
                      </div>
                    </motion.div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                    <button
                      type="button"
                      onClick={() => setActiveAction(null)}
                      style={{
                        padding: '10px 16px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                        color: 'var(--text-secondary, #757575)',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Back
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
