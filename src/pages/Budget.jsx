import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { db } from '../firebase/firebaseConfig';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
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
  AlertCircle, 
  Eye, 
  EyeOff, 
  PiggyBank
} from 'lucide-react';
import ChildBudget from './ChildBudget';

const CATEGORIES = [
  'Groceries',
  'Utilities',
  'Subscriptions',
  'Housing & Rent',
  'Education & Kids',
  'Entertainment',
  'Personal Allowance',
  'Other'
];

export default function Budget() {
  const { userProfile, currentUser } = useAuth();
  const { showSuccess, showWarning, showError } = useToast();
  
  const currentFamilyID = userProfile?.FamilyID || userProfile?.familyId;
  const currentUserUid = userProfile?.uid || userProfile?.userId || currentUser?.uid || 'MAIN_HOUSEHOLD';
  const userRole = userProfile?.role || 'Parent';
  const isParent = userRole === 'Parent' || userRole === 'Admin';

  // If user is a Child, present the tailored ChildBudget module directly
  const [activeTab, setActiveTab] = useState(isParent ? 'family' : 'child');

  // State Management
  const [expenses, setExpenses] = useState([]);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [publicChildBudgets, setPublicChildBudgets] = useState([]);
  const [includeChildSubBudgets, setIncludeChildSubBudgets] = useState(true);
  const [selectedChildUid, setSelectedChildUid] = useState('MAIN_HOUSEHOLD');
  
  const [monthlyCap] = useState(25000);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // New Expense Form State
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  // Keyboard accessibility: Escape key closes modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isModalOpen) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen]);

  // 1. Fetch Household Members (Parents use this to select individual children)
  useEffect(() => {
    if (!currentFamilyID || !isParent) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('FamilyID', '==', currentFamilyID));
    const q2 = query(usersRef, where('familyId', '==', currentFamilyID));

    const handleDocs = (docs) => {
      const membersMap = {};
      docs.forEach((docSnap) => {
        const m = { uid: docSnap.id, ...docSnap.data() };
        if (m.role === 'Child' || m.intendedRole === 'Child') {
          membersMap[m.uid] = m;
        }
      });
      setFamilyMembers(Object.values(membersMap));
    };

    const unsub1 = onSnapshot(q1, (snap) => handleDocs(snap.docs), () => {});
    const unsub2 = onSnapshot(q2, (snap) => handleDocs(snap.docs), () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [currentFamilyID, isParent]);

  // 2. Query Public Child Budget Records (where isPublic === true)
  useEffect(() => {
    if (!currentFamilyID || !isParent) return;

    const childBudgetsRef = collection(db, 'child_budgets');
    const q = query(
      childBudgetsRef,
      where('familyId', '==', currentFamilyID),
      where('isPublic', '==', true)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const budgets = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      setPublicChildBudgets(budgets);
    }, (err) => {
      console.warn("Could not query public child budgets:", err);
    });

    return () => unsubscribe();
  }, [currentFamilyID, isParent]);

  // 3. Real-Time Listener for Household Expenses
  useEffect(() => {
    if (!currentFamilyID) {
      setExpenses([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const expensesRef = collection(db, 'expenses');
    const q = query(expensesRef, where('FamilyID', '==', currentFamilyID));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allExpenses = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data()
      }));

      // In-memory filter based on view selection
      let filtered = allExpenses;
      if (isParent) {
        if (selectedChildUid === 'MAIN_HOUSEHOLD') {
          filtered = allExpenses.filter(e => 
            !e.targetUserUid || 
            e.targetUserUid === 'MAIN_HOUSEHOLD' || 
            e.scope === 'HOUSEHOLD' || 
            !e.scope
          );
        } else {
          filtered = allExpenses.filter(e => e.targetUserUid === selectedChildUid);
        }
      } else {
        filtered = allExpenses.filter(e => e.targetUserUid === currentUserUid);
      }

      filtered.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setExpenses(filtered);
      setLoading(false);
    }, (err) => {
      console.error("Firestore expenses error:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentFamilyID, isParent, selectedChildUid, currentUserUid]);

  // Financial Calculations
  const householdSpent = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  // Calculate sum of all shared/public child pocket money allocations
  const publicChildPocketTotal = publicChildBudgets.reduce(
    (sum, b) => sum + (Number(b.pocketMoneyBalance) || 0), 
    0
  );

  const totalMasterSpent = includeChildSubBudgets 
    ? householdSpent + publicChildPocketTotal 
    : householdSpent;

  const activeCap = isParent && selectedChildUid === 'MAIN_HOUSEHOLD' ? monthlyCap : 1500;
  const remainingBudget = activeCap - totalMasterSpent;
  const progressPercent = Math.min(Math.round((totalMasterSpent / activeCap) * 100), 100);

  // Handlers
  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!title.trim() || !amount || Number(amount) <= 0) {
      setError('Please provide a valid title and positive amount.');
      showWarning('Please provide a valid title and positive amount.');
      return;
    }

    const numAmount = parseFloat(amount);
    const isHouseholdScope = isParent && selectedChildUid === 'MAIN_HOUSEHOLD';
    const targetUid = isParent 
      ? (selectedChildUid === 'MAIN_HOUSEHOLD' ? 'MAIN_HOUSEHOLD' : selectedChildUid)
      : (currentUserUid || 'MAIN_HOUSEHOLD');
    const safeFamilyId = currentFamilyID || 'FAM-DEFAULT';

    const expensePayload = {
      FamilyID: safeFamilyId,
      familyId: safeFamilyId,
      scope: isHouseholdScope ? 'HOUSEHOLD' : 'PERSONAL',
      targetUserUid: targetUid,
      title: title.trim(),
      amount: numAmount,
      category: category || 'Groceries',
      notes: (notes || '').trim(),
      loggedBy: userProfile?.displayName || userProfile?.fullName || currentUser?.displayName || 'Family Admin',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      setError('');
      await addDoc(collection(db, 'expenses'), expensePayload);

      showSuccess(`Expense "${title.trim()}" logged for R ${numAmount.toFixed(2)}!`);
      setTitle('');
      setAmount('');
      setCategory('Groceries');
      setNotes('');
      setIsModalOpen(false);
    } catch (err) {
      console.error("Error adding expense:", err);
      showError('Failed to log expense. Please try again.');
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!isParent) return;
    if (window.confirm("Are you sure you want to remove this ledger entry?")) {
      try {
        await deleteDoc(doc(db, 'expenses', id));
        showSuccess('Ledger entry removed.');
      } catch (err) {
        console.error("Error deleting expense:", err);
        showError('Could not delete expense.');
      }
    }
  };

  // If activeTab is 'child' (or user is Child), render ChildBudget view
  if (activeTab === 'child') {
    return (
      <div>
        {isParent && (
          <div style={{ maxWidth: '960px', margin: '16px auto 0 auto', padding: '0 16px' }}>
            <button
              onClick={() => setActiveTab('family')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                borderRadius: '10px',
                border: '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: 'var(--bg-surface, #FFFFFF)',
                color: 'var(--color-primary, #2E7D32)',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              &larr; Return to Family Master Budget
            </button>
          </div>
        )}
        <ChildBudget />
      </div>
    );
  }

  return (
    <div style={styles.canvas}>
      {/* Header Bar */}
      <div style={styles.header}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={styles.badge}>Master Ledger</span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Family ID: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{currentFamilyID || 'Unassigned'}</strong>
            </span>
          </div>
          <h1 style={styles.pageTitle}>Household & Family Budgets</h1>
          <p style={styles.pageSubtitle}>
            Consolidated family expenditures with live synchronized child sub-budgets.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setActiveTab('child')}
            style={styles.secondaryButton}
          >
            <PiggyBank size={18} style={{ marginRight: 6 }} />
            View Child Pocket Money
          </motion.button>

          <motion.button 
            whileTap={{ scale: 0.95 }}
            whileHover={{ scale: 1.02 }}
            style={styles.primaryButton} 
            onClick={() => setIsModalOpen(true)}
          >
            <PlusCircle size={18} style={{ marginRight: 8 }} />
            Log Expense
          </motion.button>
        </div>
      </div>

      {/* PARENT CONTROL SWITCHER */}
      {isParent && (
        <div style={styles.parentControlBar}>
          <label style={styles.selectorLabel}>Select Ledger View:</label>
          <select 
            value={selectedChildUid} 
            onChange={(e) => setSelectedChildUid(e.target.value)}
            style={styles.dropdownSelector}
          >
            <option value="MAIN_HOUSEHOLD">🔒 Main Household Core Expenses</option>
            {familyMembers.length > 0 && (
              <optgroup label="Children's Individual Budgets">
                {familyMembers.map((member) => (
                  <option key={member.uid} value={member.uid}>
                    👤 {member.displayName || member.fullName || member.email}'s Records
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>
      )}

      {/* Metrics Cards */}
      <div style={styles.metricsGrid}>
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Total Master Spent</span>
            <DollarSign size={20} color="var(--color-primary, #2E7D32)" />
          </div>
          <div style={styles.cardMetric}>R {totalMasterSpent.toLocaleString()}</div>
          <div style={styles.cardSubtext}>
            Core: R {householdSpent.toFixed(0)} {includeChildSubBudgets && `+ Child Sub-Budgets: R ${publicChildPocketTotal.toFixed(0)}`}
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -2 }} style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Household Cap</span>
            <TrendingUp size={20} color="var(--color-secondary, #42A5F5)" />
          </div>
          <div style={styles.cardMetric}>R {activeCap.toLocaleString()}</div>
          <div style={styles.progressContainer}>
            <div 
              style={{
                ...styles.progressBar, 
                width: `${progressPercent}%`,
                backgroundColor: progressPercent > 90 ? 'var(--color-accent, #FB8C00)' : 'var(--color-primary, #2E7D32)'
              }} 
            />
          </div>
          <div style={styles.cardSubtext}>{progressPercent}% consumed</div>
        </motion.div>

        <motion.div whileHover={{ y: -2 }} style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Remaining Balance</span>
            {remainingBudget < 0 ? (
              <span style={styles.lockBadge}>Over Limit</span>
            ) : (
              <span style={{ ...styles.lockBadge, backgroundColor: 'rgba(46, 125, 50, 0.12)', color: 'var(--color-primary, #2E7D32)' }}>
                Healthy
              </span>
            )}
          </div>
          <div style={{ ...styles.cardMetric, color: remainingBudget < 0 ? 'var(--color-accent, #FB8C00)' : 'var(--color-primary, #2E7D32)' }}>
            R {remainingBudget.toLocaleString()}
          </div>
          <div style={styles.cardSubtext}>Available for allocation</div>
        </motion.div>
      </div>

      {/* DISTINCT SECTION: Synchronized Child Sub-Budgets */}
      {isParent && selectedChildUid === 'MAIN_HOUSEHOLD' && (
        <div style={{ ...styles.card, marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Eye size={18} color="var(--color-primary, #2E7D32)" />
                <h2 style={{ ...styles.sectionHeading, margin: 0 }}>
                  Synchronized Child Sub-Budgets ({publicChildBudgets.length})
                </h2>
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: 'var(--text-secondary, #757575)' }}>
                Only child accounts with <strong>"Share Budget with Family Admin"</strong> set to Public are visible here.
              </p>
            </div>

            {/* Aggregation Toggle Switch */}
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={includeChildSubBudgets}
                onChange={(e) => setIncludeChildSubBudgets(e.target.checked)}
                style={{ width: '16px', height: '16px', accentColor: 'var(--color-primary, #2E7D32)' }}
              />
              <span>Include in Master Balance</span>
            </label>
          </div>

          {publicChildBudgets.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)', borderRadius: '12px' }}>
              <EyeOff size={24} color="#757575" style={{ marginBottom: '6px' }} />
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
                No public child sub-budgets sharing data right now. Children can toggle "Share Budget with Family Admin" in their personal view.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
              {publicChildBudgets.map((sub) => (
                <div
                  key={sub.id}
                  style={{
                    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    borderRadius: '14px',
                    padding: '14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 700,
                          backgroundColor: 'rgba(46, 125, 50, 0.12)',
                          color: 'var(--color-primary, #2E7D32)',
                          padding: '2px 8px',
                          borderRadius: '12px',
                        }}
                      >
                        Child Account
                      </span>
                      <strong style={{ fontSize: '14px', color: 'var(--text-primary, #212121)' }}>
                        {sub.childName || 'Child'}
                      </strong>
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--color-primary, #2E7D32)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Eye size={12} /> Public
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: '4px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                      Pocket Money Balance:
                    </span>
                    <strong style={{ fontSize: '15px', color: 'var(--color-primary, #2E7D32)' }}>
                      R {Number(sub.pocketMoneyBalance || 0).toFixed(2)}
                    </strong>
                  </div>

                  {sub.savingsTarget && (
                    <div style={{ fontSize: '11.5px', color: 'var(--text-secondary, #757575)', backgroundColor: 'var(--bg-surface, #FFFFFF)', padding: '6px 10px', borderRadius: '8px', border: '1px solid var(--border-color, #E2E8F0)' }}>
                      Target: <strong>{sub.savingsTarget.title}</strong> (R {sub.savingsTarget.currentSaved || 0} / R {sub.savingsTarget.targetAmount || 0})
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Household Ledger Table */}
      <div style={styles.card}>
        <h2 style={styles.sectionHeading}>
          {isParent && selectedChildUid === 'MAIN_HOUSEHOLD'
            ? 'Household Core Expenses' 
            : 'Personal Child Expenses'} ({expenses.length})
        </h2>

        {loading ? (
          <p style={styles.placeholderText}>Loading budget entries...</p>
        ) : expenses.length === 0 ? (
          <div style={styles.emptyState}>
            <p style={styles.placeholderText}>No expenses recorded yet. Click "Log Expense" to begin tracking!</p>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.tableHeaderRow}>
                  <th style={styles.th}>Title</th>
                  <th style={styles.th}>Category</th>
                  <th style={styles.th}>Logged By</th>
                  <th style={styles.th}>Amount</th>
                  {isParent && <th style={styles.th}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id} style={styles.tableRow}>
                    <td style={styles.tdBold}>{expense.title}</td>
                    <td style={styles.td}>
                      <span style={styles.categoryBadge}>{expense.category}</span>
                    </td>
                    <td style={styles.tdSecondary}>{expense.loggedBy || 'Family Admin'}</td>
                    <td style={styles.tdAmount}>R {Number(expense.amount).toFixed(2)}</td>
                    {isParent && (
                      <td style={styles.td}>
                        <button 
                          onClick={() => handleDeleteExpense(expense.id)} 
                          style={styles.iconDangerBtn}
                          title="Remove expense entry"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Log Expense */}
      <AnimatePresence>
        {isModalOpen && (
          <div style={styles.modalOverlay} onClick={() => setIsModalOpen(false)}>
            <motion.div 
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              style={styles.modalCard} 
              onClick={(e) => e.stopPropagation()}
            >
              <div style={styles.modalHeader}>
                <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary, #212121)' }}>Log Expense Entry</h3>
                <button 
                  onClick={() => setIsModalOpen(false)} 
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary, #757575)' }}
                >
                  <X size={20} />
                </button>
              </div>

              {error && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#EF4444', fontSize: '13px', marginBottom: 12 }}>
                  <AlertCircle size={16} /> {error}
                </div>
              )}

              <form onSubmit={handleAddExpense} style={styles.form}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Title / Item</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Weekly Groceries"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    style={styles.input}
                    autoFocus
                  />
                </div>

                <div style={styles.formRow}>
                  <div style={{ ...styles.formGroup, flex: 1 }}>
                    <label style={styles.label}>Amount (R)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.5"
                      required
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      style={styles.input}
                    />
                  </div>

                  <div style={{ ...styles.formGroup, flex: 1 }}>
                    <label style={styles.label}>Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      style={styles.select}
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Notes (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g., Woolworths fresh vegetables"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    style={styles.input}
                  />
                </div>

                <div style={styles.modalActions}>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    style={styles.cancelButton}
                  >
                    Cancel
                  </button>
                  <button type="submit" style={styles.primaryButton}>
                    Record Expense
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
  canvas: {
    padding: '24px 16px',
    maxWidth: '1200px',
    margin: '0 auto',
    width: '100%',
    boxSizing: 'border-box',
    fontFamily: 'Inter, system-ui, sans-serif',
    minHeight: '100%',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '16px',
  },
  badge: {
    display: 'inline-block',
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: 'var(--color-primary, #2E7D32)',
    backgroundColor: 'rgba(46, 125, 50, 0.1)',
    padding: '3px 8px',
    borderRadius: '6px',
  },
  pageTitle: {
    fontSize: '24px',
    fontWeight: 800,
    color: 'var(--text-primary, #212121)',
    margin: '4px 0 2px 0',
  },
  pageSubtitle: {
    fontSize: '13px',
    color: 'var(--text-secondary, #757575)',
    margin: 0,
  },
  primaryButton: {
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '10px 18px',
    fontSize: '14px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
  },
  secondaryButton: {
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '10px',
    padding: '10px 16px',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
  },
  parentControlBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '20px',
    padding: '12px 16px',
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '12px',
    flexWrap: 'wrap',
  },
  selectorLabel: {
    fontSize: '13px',
    fontWeight: 700,
    color: 'var(--text-primary, #212121)',
  },
  dropdownSelector: {
    padding: '8px 12px',
    borderRadius: '8px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    fontSize: '13px',
    fontWeight: 600,
    outline: 'none',
    cursor: 'pointer',
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '16px',
    marginBottom: '24px',
  },
  card: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '16px',
    padding: '20px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  cardTitle: {
    fontSize: '13px',
    fontWeight: 600,
    color: 'var(--text-secondary, #757575)',
  },
  cardMetric: {
    fontSize: '24px',
    fontWeight: 800,
    color: 'var(--text-primary, #212121)',
    margin: '4px 0',
  },
  cardSubtext: {
    fontSize: '11.5px',
    color: 'var(--text-secondary, #757575)',
  },
  lockBadge: {
    fontSize: '10.5px',
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: '12px',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    color: '#EF4444',
  },
  progressContainer: {
    height: '6px',
    backgroundColor: 'var(--border-color, #E2E8F0)',
    borderRadius: '3px',
    overflow: 'hidden',
    margin: '8px 0',
  },
  progressBar: {
    height: '100%',
    borderRadius: '3px',
    transition: 'width 0.4s ease',
  },
  sectionHeading: {
    fontSize: '16px',
    fontWeight: 700,
    color: 'var(--text-primary, #212121)',
    margin: '0 0 16px 0',
  },
  tableWrapper: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    textAlign: 'left',
  },
  tableHeaderRow: {
    borderBottom: '1px solid var(--border-color, #E2E8F0)',
  },
  th: {
    padding: '10px 12px',
    fontSize: '12px',
    fontWeight: 700,
    color: 'var(--text-secondary, #757575)',
    textTransform: 'uppercase',
  },
  tableRow: {
    borderBottom: '1px solid var(--border-color, #E2E8F0)',
  },
  td: {
    padding: '12px',
    fontSize: '13px',
    color: 'var(--text-primary, #212121)',
  },
  tdBold: {
    padding: '12px',
    fontSize: '13.5px',
    fontWeight: 600,
    color: 'var(--text-primary, #212121)',
  },
  tdSecondary: {
    padding: '12px',
    fontSize: '12.5px',
    color: 'var(--text-secondary, #757575)',
  },
  tdAmount: {
    padding: '12px',
    fontSize: '14px',
    fontWeight: 700,
    color: 'var(--color-primary, #2E7D32)',
  },
  categoryBadge: {
    fontSize: '11px',
    fontWeight: 600,
    padding: '3px 8px',
    borderRadius: '8px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E2E8F0)',
    color: 'var(--text-secondary, #757575)',
  },
  iconDangerBtn: {
    background: 'none',
    border: 'none',
    color: '#EF4444',
    cursor: 'pointer',
    padding: '4px',
    display: 'flex',
    alignItems: 'center',
    borderRadius: '4px',
  },
  emptyState: {
    padding: '32px 16px',
    textAlign: 'center',
  },
  placeholderText: {
    fontSize: '13px',
    color: 'var(--text-secondary, #757575)',
    margin: 0,
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    backdropFilter: 'blur(3px)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10000,
    padding: '16px',
  },
  modalCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '16px',
    width: '100%',
    maxWidth: '460px',
    padding: '24px',
    border: '1px solid var(--border-color, #E2E8F0)',
    boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  formRow: {
    display: 'flex',
    gap: '12px',
  },
  label: {
    fontSize: '12.5px',
    fontWeight: 600,
    color: 'var(--text-primary, #212121)',
  },
  input: {
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    fontSize: '13.5px',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
  },
  select: {
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    fontSize: '13.5px',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '10px',
  },
  cancelButton: {
    padding: '10px 16px',
    borderRadius: '8px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-secondary, #757575)',
    fontWeight: 600,
    cursor: 'pointer',
  },
};
