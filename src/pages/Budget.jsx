import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { db, auth } from '../firebase/firebaseConfig';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  updateDoc,
  doc, 
  serverTimestamp 
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { 
  DollarSign, 
  PlusCircle, 
  TrendingUp, 
  Trash2, 
  X, 
  PiggyBank,
  Wallet,
  Coins,
  Award,
  CalendarCheck,
  Sliders,
  CheckCircle2,
  Receipt,
  Tag
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const CATEGORIES = [
  'Groceries',
  'Utilities',
  'Housing & Rent',
  'Education & Kids',
  'Healthcare',
  'Transportation',
  'Entertainment',
  'Personal Allowance',
  'Other'
];

export default function Budget() {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { showSuccess, showWarning, showError } = useToast();
  
  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID;
  const isAdmin = userProfile?.role === 'Admin' || userProfile?.role === 'Parent';

  // Data States
  const [familyAccount, setFamilyAccount] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [memberCompletedChores, setMemberCompletedChores] = useState([]);
  const [memberRedemptions, setMemberRedemptions] = useState([]);

  // Modals
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isAdminControlOpen, setIsAdminControlOpen] = useState(false);
  const [filterCategory, setFilterCategory] = useState('All');

  // Expense Form State
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [notes, setNotes] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);

  // Admin Financial Controls Form State
  const [baseBudgetInput, setBaseBudgetInput] = useState(25000);
  const [monthlySalaryInput, setMonthlySalaryInput] = useState(35000);
  const [savingsGoalInput, setSavingsGoalInput] = useState(10000);
  const [updatingControls, setUpdatingControls] = useState(false);

  // 1. Real-time Listener for FamilyAccount (Salary, Base Budget, Savings Goal)
  useEffect(() => {
    if (!activeFamilyId) return;

    const famRef = doc(db, 'FamilyAccount', activeFamilyId);
    const unsubscribe = onSnapshot(
      famRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setFamilyAccount(data);
          setBaseBudgetInput(data.monthlyBudgetCap || data.baseBudget || 25000);
          setMonthlySalaryInput(data.monthlySalary || 35000);
          setSavingsGoalInput(data.savingsGoal || 10000);
        } else {
          setFamilyAccount({
            monthlyBudgetCap: 25000,
            monthlySalary: 35000,
            savingsGoal: 10000,
          });
        }
      },
      (err) => {
        console.warn('FamilyAccount budget listener error:', err);
      }
    );

    return () => unsubscribe();
  }, [activeFamilyId]);

  // 2. Real-time Listener for Household Expenses
  useEffect(() => {
    if (!activeFamilyId) return;

    const expensesRef = collection(db, 'expenses');
    const q1 = query(expensesRef, where('familyId', '==', activeFamilyId));
    const q2 = query(expensesRef, where('FamilyID', '==', activeFamilyId));

    const handleDocs = (snap) => {
      const map = new Map();
      snap.docs.forEach((d) => map.set(d.id, { id: d.id, ...d.data() }));
      return map;
    };

    let map1 = new Map();
    let map2 = new Map();

    const merge = () => {
      const merged = new Map([...map1, ...map2]);
      const list = Array.from(merged.values());
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setExpenses(list);
    };

    const unsub1 = onSnapshot(q1, (snap) => {
      map1 = handleDocs(snap);
      merge();
    }, () => {});

    const unsub2 = onSnapshot(q2, (snap) => {
      map2 = handleDocs(snap);
      merge();
    }, () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [activeFamilyId]);

  // 3. For Members: Query personal completed chores & redeemed vouchers
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !activeFamilyId || isAdmin) return;

    // Completed Chores finished by this member
    const choresRef = collection(db, 'chores');
    const qChores = query(
      choresRef,
      where('familyId', '==', activeFamilyId),
      where('completedBy', '==', user.uid)
    );

    const unsubChores = onSnapshot(qChores, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.completedAt?.seconds || 0) - (a.completedAt?.seconds || 0));
      setMemberCompletedChores(list);
    }, () => {});

    // Point Redemptions for this member
    const redemptionsRef = collection(db, 'pointRedemptions');
    const qRedemptions = query(
      redemptionsRef,
      where('familyId', '==', activeFamilyId),
      where('userId', '==', user.uid)
    );

    const unsubRedemptions = onSnapshot(qRedemptions, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setMemberRedemptions(list);
    }, () => {});

    return () => {
      unsubChores();
      unsubRedemptions();
    };
  }, [activeFamilyId, isAdmin]);

  // Admin Financial Calculations
  const householdBaseBudget = Number(familyAccount?.monthlyBudgetCap || familyAccount?.baseBudget || 25000);
  const monthlySalary = Number(familyAccount?.monthlySalary || 35000);
  const savingsGoal = Number(familyAccount?.savingsGoal || 10000);

  const totalSpent = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const remainingBudget = householdBaseBudget - totalSpent;
  const budgetRatio = Math.min(100, Math.round((totalSpent / (householdBaseBudget || 1)) * 100));

  // Member Allowance Calculations
  const userRewardPoints = Number(userProfile?.rewardPoints ?? userProfile?.points ?? 0);
  const cashAllowanceValue = (userRewardPoints / 100) * 50; // 100 PTS = R 50
  const totalEarnedChorePoints = memberCompletedChores.reduce((sum, c) => sum + (Number(c.points) || 0), 0);

  // Admin: Update Family Financial Controls on FamilyAccount/{familyId}
  const handleUpdateAdminControls = async (e) => {
    e.preventDefault();
    if (!activeFamilyId) return;

    setUpdatingControls(true);
    try {
      const famRef = doc(db, 'FamilyAccount', activeFamilyId);
      await updateDoc(famRef, {
        monthlyBudgetCap: Number(baseBudgetInput) || 25000,
        baseBudget: Number(baseBudgetInput) || 25000,
        monthlySalary: Number(monthlySalaryInput) || 35000,
        savingsGoal: Number(savingsGoalInput) || 10000,
        updatedAt: serverTimestamp(),
      });

      showSuccess('Household financial limits and salary updated! 💼');
      setIsAdminControlOpen(false);
    } catch (err) {
      console.error('Update family account budget error:', err);
      showError('Failed to update household budget: ' + err.message);
    } finally {
      setUpdatingControls(false);
    }
  };

  // Add Expense Entry
  const handleAddExpense = async (e) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);

    if (!title.trim() || !numAmount || numAmount <= 0) {
      showWarning('Please enter a valid title and positive amount.');
      return;
    }

    setSavingExpense(true);
    const user = auth.currentUser;

    try {
      await addDoc(collection(db, 'expenses'), {
        familyId: activeFamilyId,
        FamilyID: activeFamilyId,
        title: title.trim(),
        amount: numAmount,
        category,
        notes: notes.trim() || null,
        loggedBy: userProfile?.fullName || user?.displayName || 'Household Admin',
        loggedByUid: user?.uid || '',
        createdAt: serverTimestamp(),
      });

      showSuccess(`Logged expense "${title.trim()}" for R ${numAmount.toFixed(2)}!`);
      setTitle('');
      setAmount('');
      setCategory('Groceries');
      setNotes('');
      setIsExpenseModalOpen(false);
    } catch (err) {
      console.error('Add expense error:', err);
      showError('Failed to log expense: ' + err.message);
    } finally {
      setSavingExpense(false);
    }
  };

  // Delete Expense Entry (Admin only)
  const handleDeleteExpense = async (id, expTitle) => {
    if (!isAdmin) return;
    if (!window.confirm(`Delete expense record "${expTitle}"?`)) return;

    try {
      await deleteDoc(doc(db, 'expenses', id));
      showSuccess(`Expense "${expTitle}" removed.`);
    } catch (err) {
      console.error('Delete expense error:', err);
      showError('Could not delete expense.');
    }
  };

  const filteredExpenses = expenses.filter((e) => {
    if (filterCategory === 'All') return true;
    return e.category === filterCategory;
  });

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={styles.badge}>
              {isAdmin ? 'Household Ledger (Admin View)' : 'Personal Allowance & Rewards (Member View)'}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Family Code: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{activeFamilyId || 'None'}</strong>
            </span>
          </div>
          <h1 style={styles.title}>
            {isAdmin ? 'Household Budget & Domestic Ledger' : 'My Allowance & Rewards Ledger'}
          </h1>
          <p style={styles.subtitle}>
            {isAdmin
              ? 'Manage shared household expenses, salary caps, and savings goals.'
              : 'Track your personal accumulated chore allowances, points balance, and redeemed vouchers.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {isAdmin ? (
            <>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsAdminControlOpen(true)}
                style={styles.secondaryButton}
                className="touch-target"
              >
                <Sliders size={16} style={{ marginRight: '6px' }} />
                Budget & Salary Controls
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsExpenseModalOpen(true)}
                style={styles.primaryButton}
                className="touch-target"
              >
                <PlusCircle size={17} style={{ marginRight: '6px' }} />
                Log Domestic Expense
              </motion.button>
            </>
          ) : (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => navigate('/chores')}
              style={styles.primaryButton}
              className="touch-target"
            >
              <Coins size={17} style={{ marginRight: '6px' }} />
              Redeem Rewards ({userRewardPoints} PTS)
            </motion.button>
          )}
        </div>
      </div>

      {/* VIEW 1: ADMIN HOUSEHOLD LEDGER VIEW */}
      {isAdmin ? (
        <>
          {/* Overarching Household Metrics */}
          <div style={styles.metricsGrid}>
            <div style={styles.metricCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wallet size={18} color="var(--color-secondary, #42A5F5)" />
                <span style={styles.metricLabel}>Monthly Household Salary</span>
              </div>
              <div style={styles.metricValue}>R {monthlySalary.toLocaleString()}</div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                Configured family income
              </span>
            </div>

            <div style={styles.metricCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <DollarSign size={18} color="var(--color-primary, #2E7D32)" />
                <span style={styles.metricLabel}>Base Budget Cap</span>
              </div>
              <div style={{ ...styles.metricValue, color: 'var(--color-primary, #2E7D32)' }}>
                R {householdBaseBudget.toLocaleString()}
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                R {totalSpent.toLocaleString()} spent ({budgetRatio}%)
              </span>
            </div>

            <div style={styles.metricCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TrendingUp size={18} color={remainingBudget < 0 ? '#EF4444' : 'var(--color-primary, #2E7D32)'} />
                <span style={styles.metricLabel}>Remaining Balance</span>
              </div>
              <div style={{ ...styles.metricValue, color: remainingBudget < 0 ? '#EF4444' : 'var(--color-primary, #2E7D32)' }}>
                R {remainingBudget.toLocaleString()}
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                {remainingBudget < 0 ? 'Budget exceeded' : 'Within budget threshold'}
              </span>
            </div>

            <div style={styles.metricCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <PiggyBank size={18} color="var(--color-accent, #FB8C00)" />
                <span style={styles.metricLabel}>Monthly Savings Goal</span>
              </div>
              <div style={{ ...styles.metricValue, color: 'var(--color-accent, #FB8C00)' }}>
                R {savingsGoal.toLocaleString()}
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                Target savings allocation
              </span>
            </div>
          </div>

          {/* Budget Health Progress Bar */}
          <div style={styles.progressCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '13px' }}>
              <span style={{ fontWeight: 600, color: 'var(--text-primary, #212121)' }}>
                Household Budget Consumption
              </span>
              <strong style={{ color: budgetRatio > 90 ? '#EF4444' : 'var(--color-primary, #2E7D32)' }}>
                R {totalSpent.toFixed(2)} of R {householdBaseBudget.toFixed(2)} ({budgetRatio}%)
              </strong>
            </div>
            <div style={{ width: '100%', height: '10px', borderRadius: '5px', backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)', overflow: 'hidden' }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${budgetRatio}%` }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
                style={{
                  height: '100%',
                  borderRadius: '5px',
                  backgroundColor: budgetRatio > 90 ? '#EF4444' : budgetRatio > 70 ? 'var(--color-accent, #FB8C00)' : 'var(--color-primary, #2E7D32)',
                }}
              />
            </div>
          </div>

          {/* Category Filter Pills */}
          <div style={styles.filterBar}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {['All', ...CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setFilterCategory(cat)}
                  className="touch-target"
                  style={{
                    ...styles.filterChip,
                    ...(filterCategory === cat ? styles.filterChipActive : {}),
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Household Expenses List */}
          <div style={styles.expenseList}>
            {filteredExpenses.length === 0 ? (
              <div style={styles.emptyState}>
                <Receipt size={36} color="var(--color-primary, #2E7D32)" style={{ opacity: 0.5, marginBottom: '8px' }} />
                <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', color: 'var(--text-primary, #212121)' }}>
                  No domestic expenses recorded
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
                  Click "Log Domestic Expense" above to add groceries, utility bills, or household items.
                </p>
              </div>
            ) : (
              filteredExpenses.map((exp) => (
                <div key={exp.id} style={styles.expenseItem}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={styles.categoryBadge}>
                      <Tag size={16} />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                        {exp.title}
                      </h4>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                        <span>{exp.category}</span>
                        <span>•</span>
                        <span>Logged by {exp.loggedBy || 'Admin'}</span>
                        {exp.notes && <span>• {exp.notes}</span>}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <span style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
                      R {Number(exp.amount).toFixed(2)}
                    </span>
                    <button
                      onClick={() => handleDeleteExpense(exp.id, exp.title)}
                      style={styles.iconBtn}
                      title="Delete expense"
                      aria-label="Delete expense"
                      className="touch-target"
                    >
                      <Trash2 size={15} color="#EF4444" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        /* VIEW 2: MEMBER ALLOWANCE & REWARDS LEDGER (Global bank limits completely hidden) */
        <>
          <div style={styles.metricsGrid}>
            <div style={styles.metricCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Coins size={18} color="var(--color-primary, #2E7D32)" />
                <span style={styles.metricLabel}>Reward Points Balance</span>
              </div>
              <div style={{ ...styles.metricValue, color: 'var(--color-primary, #2E7D32)' }}>
                {userRewardPoints} PTS
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                Ready to convert to allowance
              </span>
            </div>

            <div style={styles.metricCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <DollarSign size={18} color="var(--color-accent, #FB8C00)" />
                <span style={styles.metricLabel}>Converted Allowance Value</span>
              </div>
              <div style={{ ...styles.metricValue, color: 'var(--color-accent, #FB8C00)' }}>
                R {cashAllowanceValue.toFixed(2)}
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                Rate: 100 PTS = R 50 cash value
              </span>
            </div>

            <div style={styles.metricCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Award size={18} color="var(--color-secondary, #42A5F5)" />
                <span style={styles.metricLabel}>Tasks Completed</span>
              </div>
              <div style={{ ...styles.metricValue, color: 'var(--color-secondary, #42A5F5)' }}>
                {memberCompletedChores.length} Chores
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                +{totalEarnedChorePoints} PTS earned in total
              </span>
            </div>

            <div style={styles.metricCard}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CalendarCheck size={18} color="#8B5CF6" />
                <span style={styles.metricLabel}>Redeemed Vouchers</span>
              </div>
              <div style={{ ...styles.metricValue, color: '#8B5CF6' }}>
                {memberRedemptions.length} Vouchers
              </div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                Allowance & chore passes
              </span>
            </div>
          </div>

          {/* Member Personal Activity Ledger */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '10px' }}>
            <h3 style={{ margin: '0', fontSize: '16px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
              Completed Task Allowances & Redemptions
            </h3>

            {memberCompletedChores.length === 0 && memberRedemptions.length === 0 ? (
              <div style={styles.emptyState}>
                <Coins size={36} color="var(--color-primary, #2E7D32)" style={{ opacity: 0.5, marginBottom: '8px' }} />
                <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', color: 'var(--text-primary, #212121)' }}>
                  No chore earnings yet
                </h3>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
                  Complete assigned household tasks in Chores to build your reward point balance!
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {/* Redemptions list */}
                {memberRedemptions.map((red) => (
                  <div key={red.id} style={styles.expenseItem}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ ...styles.categoryBadge, backgroundColor: 'rgba(251, 140, 0, 0.1)', color: '#FB8C00' }}>
                        <Coins size={16} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                          {red.title || 'Points Redemption'}
                        </h4>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                          Redeemed voucher • Status: Approved
                        </span>
                      </div>
                    </div>
                    <span style={{ fontSize: '14px', fontWeight: 700, color: '#FB8C00' }}>
                      -{red.pointsDeducted} PTS
                    </span>
                  </div>
                ))}

                {/* Completed chores list */}
                {memberCompletedChores.map((chore) => (
                  <div key={chore.id} style={styles.expenseItem}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ ...styles.categoryBadge, backgroundColor: 'rgba(46, 125, 50, 0.1)', color: 'var(--color-primary, #2E7D32)' }}>
                        <CheckCircle2 size={16} />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                          {chore.title}
                        </h4>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                          Completed task allowance
                        </span>
                      </div>
                    </div>
                    <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--color-primary, #2E7D32)' }}>
                      +{chore.points || 10} PTS
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Admin Salary & Budget Allocation Controls Modal */}
      <AnimatePresence>
        {isAdminControlOpen && (
          <div style={styles.modalOverlay} onClick={() => setIsAdminControlOpen(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              style={styles.modalContent}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={styles.modalHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Sliders size={20} color="var(--color-primary, #2E7D32)" />
                  <h3 style={styles.modalTitle}>Household Financial Controls</h3>
                </div>
                <button onClick={() => setIsAdminControlOpen(false)} style={styles.modalCloseBtn} aria-label="Close modal">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleUpdateAdminControls} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={styles.formLabel}>Household Monthly Salary / Income (ZAR)</label>
                  <input
                    type="number"
                    min="1000"
                    step="500"
                    required
                    value={monthlySalaryInput}
                    onChange={(e) => setMonthlySalaryInput(e.target.value)}
                    style={styles.formInput}
                  />
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                    Combined monthly incoming domestic earnings.
                  </span>
                </div>

                <div>
                  <label style={styles.formLabel}>Monthly Base Budget Cap (ZAR)</label>
                  <input
                    type="number"
                    min="500"
                    step="500"
                    required
                    value={baseBudgetInput}
                    onChange={(e) => setBaseBudgetInput(e.target.value)}
                    style={styles.formInput}
                  />
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                    Maximum spending cap before threshold warnings trigger.
                  </span>
                </div>

                <div>
                  <label style={styles.formLabel}>Monthly Savings Target (ZAR)</label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    required
                    value={savingsGoalInput}
                    onChange={(e) => setSavingsGoalInput(e.target.value)}
                    style={styles.formInput}
                  />
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                    Allocated reserve fund for emergencies and long-term goals.
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setIsAdminControlOpen(false)}
                    style={styles.secondaryButton}
                    className="touch-target"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updatingControls}
                    style={styles.primaryButton}
                    className="touch-target"
                  >
                    {updatingControls ? 'Saving Controls...' : 'Save Allocation Limits'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Add Domestic Expense Modal */}
      <AnimatePresence>
        {isExpenseModalOpen && (
          <div style={styles.modalOverlay} onClick={() => setIsExpenseModalOpen(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              style={styles.modalContent}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={styles.modalHeader}>
                <h3 style={styles.modalTitle}>Log Domestic Expense</h3>
                <button onClick={() => setIsExpenseModalOpen(false)} style={styles.modalCloseBtn} aria-label="Close modal">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddExpense} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={styles.formLabel}>Expense Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Weekly Supermarket Groceries, Fiber Wi-Fi Bill"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    style={styles.formInput}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={styles.formLabel}>Amount (ZAR) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      placeholder="e.g. 450.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      style={styles.formInput}
                    />
                  </div>

                  <div>
                    <label style={styles.formLabel}>Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      style={styles.formSelect}
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label style={styles.formLabel}>Notes (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Pick n Pay receipt, paid via debit card"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    style={styles.formInput}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setIsExpenseModalOpen(false)}
                    style={styles.secondaryButton}
                    className="touch-target"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingExpense}
                    style={styles.primaryButton}
                    className="touch-target"
                  >
                    {savingExpense ? 'Logging...' : 'Save Entry'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

const styles = {
  container: {
    width: '100%',
    maxWidth: '1200px',
    margin: '0 auto',
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: '16px',
  },
  title: {
    fontSize: '24px',
    fontWeight: 800,
    color: 'var(--text-primary, #212121)',
    margin: '0 0 4px 0',
  },
  subtitle: {
    fontSize: '13px',
    color: 'var(--text-secondary, #757575)',
    margin: 0,
  },
  badge: {
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: 'var(--color-primary, #2E7D32)',
    backgroundColor: 'rgba(46, 125, 50, 0.12)',
    padding: '3px 8px',
    borderRadius: '6px',
  },
  primaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '12px',
    padding: '10px 18px',
    fontWeight: 700,
    fontSize: '13px',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(46, 125, 50, 0.25)',
  },
  secondaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    color: 'var(--text-primary, #212121)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '12px',
    padding: '10px 16px',
    fontWeight: 600,
    fontSize: '13px',
    cursor: 'pointer',
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '14px',
  },
  metricCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '16px',
    padding: '16px 18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
  },
  metricLabel: {
    fontSize: '12px',
    fontWeight: 600,
    color: 'var(--text-secondary, #757575)',
  },
  metricValue: {
    fontSize: '22px',
    fontWeight: 800,
    color: 'var(--text-primary, #212121)',
  },
  progressCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '16px',
    padding: '18px 20px',
  },
  filterBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flexWrap: 'wrap',
    padding: '12px 16px',
    borderRadius: '14px',
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
  },
  filterChip: {
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-secondary, #757575)',
    borderRadius: '20px',
    padding: '6px 14px',
    fontSize: '12.5px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  filterChipActive: {
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    borderColor: 'var(--color-primary, #2E7D32)',
  },
  expenseList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  expenseItem: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '14px',
    padding: '14px 18px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
  },
  categoryBadge: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E2E8F0)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--color-primary, #2E7D32)',
    flexShrink: 0,
  },
  iconBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E2E8F0)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  emptyState: {
    padding: '48px 24px',
    textAlign: 'center',
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px dashed var(--border-color, #E2E8F0)',
    borderRadius: '16px',
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    backdropFilter: 'blur(4px)',
    WebkitBackdropFilter: 'blur(4px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2000,
    padding: '16px',
  },
  modalContent: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '18px',
    padding: '24px',
    maxWidth: '480px',
    width: '100%',
    maxHeight: '90vh',
    overflowY: 'auto',
    boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '16px',
  },
  modalTitle: {
    margin: 0,
    fontSize: '18px',
    fontWeight: 800,
    color: 'var(--text-primary, #212121)',
  },
  modalCloseBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--text-secondary, #757575)',
    cursor: 'pointer',
    padding: '4px',
  },
  formLabel: {
    display: 'block',
    fontSize: '12px',
    fontWeight: 700,
    color: 'var(--text-secondary, #757575)',
    marginBottom: '6px',
  },
  formInput: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '10px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    fontSize: '13.5px',
    boxSizing: 'border-box',
  },
  formSelect: {
    width: '100%',
    padding: '10px 14px',
    borderRadius: '10px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    fontSize: '13.5px',
    boxSizing: 'border-box',
    cursor: 'pointer',
  },
};
