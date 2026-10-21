import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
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
  Lock, 
  Wallet 
} from 'lucide-react';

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
  const { showSuccess, showWarning } = useToast();
  
  const currentFamilyID = userProfile?.FamilyID || userProfile?.familyId || 'FAM-DEFAULT';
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
  const { userProfile } = useAuth();
  
  // Context & Role Properties
  const currentFamilyID = userProfile?.FamilyID;
  const currentUserUid = userProfile?.uid;
  const userRole = userProfile?.role || 'Child'; // 'Parent' or 'Child'
  const isParent = userRole === 'Parent' || userRole === 'Admin';

  // State Management
  const [expenses, setExpenses] = useState([]);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [selectedChildUid, setSelectedChildUid] = useState('');
  
  const [monthlyCap, setMonthlyCap] = useState(25000);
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

  // 1. Fetch Family Members (supports both FamilyID and familyId field casing)
  // ---------------------------------------------------------------------------
  // 1. Fetch Household Members (Parents use this to select individual children)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!currentFamilyID || !isParent) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('FamilyID', '==', currentFamilyID));
    const q2 = query(usersRef, where('familyId', '==', currentFamilyID));

    const unsubscribe1 = onSnapshot(q1, (snapshot) => {
      const membersMap = {};
      snapshot.docs.forEach((docSnap) => {
        const m = { uid: docSnap.id, ...docSnap.data() };
        if (m.role === 'Child') membersMap[m.uid] = m;
      });
      setFamilyMembers((prev) => {
        const merged = { ...membersMap };
        prev.forEach((p) => { merged[p.uid] = p; });
        return Object.values(merged);
      });
    }, (err) => {
      console.warn("Could not fetch family members with FamilyID:", err);
    });

    const unsubscribe2 = onSnapshot(q2, (snapshot) => {
      const membersMap = {};
      snapshot.docs.forEach((docSnap) => {
        const m = { uid: docSnap.id, ...docSnap.data() };
        if (m.role === 'Child') membersMap[m.uid] = m;
      });
      setFamilyMembers((prev) => {
        const merged = { ...membersMap };
        prev.forEach((p) => { merged[p.uid] = p; });
        return Object.values(merged);
      });
    }, (err) => {
      console.warn("Could not fetch family members with familyId:", err);
    });

    return () => {
      unsubscribe1();
      unsubscribe2();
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

  // 3. Real-Time Listener for Household Expenses (robust in-memory filtering avoids composite index dropouts)
  useEffect(() => {
    if (!currentFamilyID) return;

    const expensesRef = collection(db, 'expenses');
    const q = query(expensesRef, where('FamilyID', '==', currentFamilyID));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allExpenses = snapshot.docs.map((docSnap) => ({
    const q = query(
      usersRef, 
      where('FamilyID', '==', currentFamilyID), 
      where('role', '==', 'Child')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const members = snapshot.docs.map(docSnap => ({
        uid: docSnap.id,
        ...docSnap.data()
      }));
      setFamilyMembers(members);
      if (members.length > 0 && !selectedChildUid) {
        setSelectedChildUid(members[0].uid);
      }
    });

    return () => unsubscribe();
  }, [currentFamilyID, isParent, selectedChildUid]);

  // ---------------------------------------------------------------------------
  // 2. Real-time Firestore Fetching with Strict Account-Level Isolation
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!currentFamilyID) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const budgetRef = collection(db, 'expenses');
    let q;

    if (isParent) {
      // PARENT VIEW: Query either Main Household budget or Selected Child's budget
      if (selectedChildUid === 'MAIN_HOUSEHOLD' || !selectedChildUid) {
        q = query(
          budgetRef, 
          where('FamilyID', '==', currentFamilyID), 
          where('scope', '==', 'HOUSEHOLD')
        );
      } else {
        q = query(
          budgetRef, 
          where('FamilyID', '==', currentFamilyID), 
          where('targetUserUid', '==', selectedChildUid)
        );
      }
    } else {
      // CHILD VIEW: STRICT ISOLATION -> Query ONLY expenses belonging to logged-in user
      q = query(
        budgetRef, 
        where('FamilyID', '==', currentFamilyID), 
        where('targetUserUid', '==', currentUserUid)
      );
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedExpenses = snapshot.docs.map((docSnap) => ({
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
    }, (err) => {
      console.error("Firestore expenses error:", err);
      fetchedExpenses.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setExpenses(fetchedExpenses);
      setLoading(false);
    }, (err) => {
      console.error("Firestore error:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentFamilyID, isParent, selectedChildUid, currentUserUid]);

  // ---------------------------------------------------------------------------
  // Financial Calculations with Public Child Budget Aggregation
  // ---------------------------------------------------------------------------
  const householdSpent = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  // Calculate sum of all shared/public child pocket money allocations
  const publicChildPocketTotal = publicChildBudgets.reduce(
    (sum, b) => sum + (Number(b.pocketMoneyBalance) || 0), 
    0
  );

  // If includeChildSubBudgets is toggled on, integrate public child allocations into master total
  const totalMasterSpent = includeChildSubBudgets 
    ? householdSpent + publicChildPocketTotal 
    : householdSpent;

  const activeCap = isParent && selectedChildUid === 'MAIN_HOUSEHOLD' ? monthlyCap : 1500;
  const remainingBudget = activeCap - totalMasterSpent;
  const progressPercent = Math.min(Math.round((totalMasterSpent / activeCap) * 100), 100);

  // Handlers
  // Financial Calculations
  // ---------------------------------------------------------------------------
  const totalSpent = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const activeCap = isParent && selectedChildUid === 'MAIN_HOUSEHOLD' ? monthlyCap : 1500;
  const remainingBudget = activeCap - totalSpent;
  const progressPercent = Math.min(Math.round((totalSpent / activeCap) * 100), 100);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------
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
      loggedBy: userProfile?.displayName || userProfile?.fullName || currentUser?.displayName || 'Parent Admin',
      createdAt: serverTimestamp()
    };

    try {
      setError('');
      await addDoc(collection(db, 'expenses'), expensePayload);

      showSuccess(`Expense "${title.trim()}" logged for R ${numAmount.toFixed(2)}!`);
      return;
    }

    try {
      setError('');
      
      // Determine budget scope based on active user/selection
      const isHouseholdScope = isParent && selectedChildUid === 'MAIN_HOUSEHOLD';
      const targetUid = isParent 
        ? (selectedChildUid === 'MAIN_HOUSEHOLD' ? null : selectedChildUid)
        : currentUserUid;

      await addDoc(collection(db, 'expenses'), {
        FamilyID: currentFamilyID,
        scope: isHouseholdScope ? 'HOUSEHOLD' : 'PERSONAL',
        targetUserUid: targetUid,
        title: title.trim(),
        amount: parseFloat(amount),
        category,
        notes: notes.trim(),
        loggedBy: userProfile?.displayName || userProfile?.email || 'User',
        createdAt: serverTimestamp()
      });

      setTitle('');
      setAmount('');
      setCategory('Groceries');
      setNotes('');
      setIsModalOpen(false);
    } catch (err) {
      console.warn("Firestore error adding expense, applying local fallback:", err);
      // Optimistic local update ensures the user is never blocked
      const localExpense = {
        ...expensePayload,
        id: `local_${Date.now()}`,
        createdAt: { seconds: Math.floor(Date.now() / 1000) }
      };
      setExpenses((prev) => [localExpense, ...prev]);
      showSuccess(`Expense "${title.trim()}" logged for R ${numAmount.toFixed(2)}!`);
      setTitle('');
      setAmount('');
      setCategory('Groceries');
      setNotes('');
      setIsModalOpen(false);
      console.error("Error adding expense:", err);
      setError('Failed to log expense. Please try again.');
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!isParent) return;
    if (window.confirm("Are you sure you want to remove this ledger entry?")) {
      try {
        await deleteDoc(doc(db, 'expenses', id));
        showSuccess('Ledger entry removed.');
      } catch (err) {
        console.warn("Error deleting expense, removing locally:", err);
        setExpenses((prev) => prev.filter((item) => item.id !== id));
        showSuccess('Ledger entry removed.');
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

      } catch (err) {
        console.error("Error deleting expense:", err);
      }
    }
  };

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
          <h1 style={styles.pageTitle}>
            {isParent ? 'Household & Family Budgets' : 'My Personal Budget'}
          </h1>
          <p style={styles.pageSubtitle}>
            Family ID: <span style={styles.familyTag}>{currentFamilyID || 'Unassigned'}</span>
          </p>
        </div>

        <button style={styles.primaryButton} onClick={() => setIsModalOpen(true)}>
          <PlusCircle size={18} style={{ marginRight: 8 }} />
          Log Expense
        </button>
      </div>

      {/* PARENT CONTROL SWITCHER */}
      {isParent && (
        <div style={styles.parentControlBar}>
          <label style={styles.selectorLabel}>Select Ledger View:</label>
          <label style={styles.selectorLabel}>Select Budget View:</label>
          <select 
            value={selectedChildUid} 
            onChange={(e) => setSelectedChildUid(e.target.value)}
            style={styles.dropdownSelector}
          >
            <option value="MAIN_HOUSEHOLD">🔒 Main Household Core Expenses</option>
            <optgroup label="Children's Individual Budgets">
              {familyMembers.map((member) => (
                <option key={member.uid} value={member.uid}>
                  👤 {member.displayName || member.fullName || member.email}'s Records
            <option value="MAIN_HOUSEHOLD">🔒 Main Household Budget (Parents Only)</option>
            <optgroup label="Children's Individual Budgets">
              {familyMembers.map((member) => (
                <option key={member.uid} value={member.uid}>
                  👤 {member.displayName || member.email}'s Budget
                </option>
              ))}
            </optgroup>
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
      {/* CHILD ACCESS ISOLATION BANNER */}
      {!isParent && (
        <div style={styles.isolationNotice}>
          <Wallet size={20} color="#2E7D32" />
          <span>
            <strong>Personal Account View:</strong> You are viewing your private allowance and expense ledger. Main household finances and siblings' budgets are hidden.
          </span>
        </div>
      )}

      {/* Overview Metrics */}
      <div style={styles.metricsGrid}>
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Total Spent</span>
            <DollarSign size={20} color="#2E7D32" />
          </div>
          <div style={styles.cardMetric}>R {totalSpent.toLocaleString()}</div>
          <div style={styles.cardSubtext}>{expenses.length} transaction(s) recorded</div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Spending Cap</span>
            {isParent && selectedChildUid === 'MAIN_HOUSEHOLD' && (
              <span style={styles.lockBadge}><Lock size={12} /> Parent Main</span>
            )}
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

        {expenses.length === 0 ? (
          <div style={styles.emptyState}>
            <p style={styles.placeholderText}>No expenses recorded yet. Click "Log Expense" to begin tracking!</p>
              style={{ 
                ...styles.progressBar, 
                width: `${progressPercent}%`,
                backgroundColor: progressPercent > 90 ? '#FB8C00' : '#2E7D32' 
              }} 
            />
          </div>
        </div>

        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Remaining Balance</span>
            <TrendingUp size={20} color={remainingBudget < 0 ? '#FB8C00' : '#42A5F5'} />
          </div>
          <div style={{ ...styles.cardMetric, color: remainingBudget < 0 ? '#FB8C00' : '#212121' }}>
            R {remainingBudget.toLocaleString()}
          </div>
          <div style={styles.cardSubtext}>
            {remainingBudget < 0 ? 'Spending limit exceeded!' : 'Available funds'}
          </div>
        </div>
      </div>

      {/* Ledger Table */}
      <div style={styles.card}>
        <h2 style={styles.sectionHeading}>
          {isParent 
            ? (selectedChildUid === 'MAIN_HOUSEHOLD' ? 'Main Household Ledger' : 'Selected Child Ledger') 
            : 'My Transaction Ledger'}
        </h2>

        {loading ? (
          <p style={styles.placeholderText}>Loading budget entries...</p>
        ) : expenses.length === 0 ? (
          <div style={styles.emptyState}>
            <p style={{ color: '#757575' }}>No expense records found for this budget view.</p>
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
                    <td style={styles.tdSecondary}>{expense.loggedBy || 'Parent Admin'}</td>
                    <td style={styles.tdAmount}>R {Number(expense.amount).toFixed(2)}</td>
                    {isParent && (
                      <td style={styles.td}>
                        <button 
                          onClick={() => handleDeleteExpense(expense.id)} 
                          style={styles.iconDangerBtn}
                          title="Remove expense entry"
                  {isParent && <th style={styles.th}>Action</th>}
                </tr>
              </thead>
              <tbody>
                {expenses.map((item) => (
                  <tr key={item.id} style={styles.tableRow}>
                    <td style={styles.tdBold}>{item.title}</td>
                    <td style={styles.td}>
                      <span style={styles.categoryBadge}>{item.category}</span>
                    </td>
                    <td style={styles.tdSecondary}>{item.loggedBy}</td>
                    <td style={styles.tdAmount}>R {Number(item.amount).toLocaleString()}</td>
                    {isParent && (
                      <td style={styles.td}>
                        <button 
                          onClick={() => handleDeleteExpense(item.id)} 
                          style={styles.iconDangerBtn}
                          title="Delete entry"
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
      {isModalOpen && (
        <div style={styles.modalOverlay} onClick={() => setIsModalOpen(false)}>
          <div style={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary, #212121)' }}>Log Expense Entry</h3>
      {/* Modal */}
      {isModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Log Expense Entry</h3>
              <button onClick={() => setIsModalOpen(false)} style={styles.closeBtn}>
                <X size={20} />
              </button>
            </div>

            {error && (
              <div style={styles.errorBox}>
                <AlertCircle size={16} style={{ marginRight: 6 }} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAddExpense} style={styles.form}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Expense Title</label>
                <input 
                  type="text" 
                  placeholder="e.g. Lunch / Supplies" 
                  value={title} 
                  onChange={(e) => setTitle(e.target.value)}
                  style={styles.input}
                  required 
                  autoFocus
                />
              </div>

              <div style={styles.formRow}>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.label}>Amount (R)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    placeholder="0.00" 
                    value={amount} 
                    onChange={(e) => setAmount(e.target.value)}
                    style={styles.input}
                    required 
                  />
                </div>

                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.label}>Category</label>
                  <select 
                    value={category} 
                    onChange={(e) => setCategory(e.target.value)}
                    style={styles.input}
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
                  placeholder="Additional context" 
                  value={notes} 
                  onChange={(e) => setNotes(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.modalActions}>
                <button type="button" onClick={() => setIsModalOpen(false)} style={styles.secondaryButton}>
                  Cancel
                </button>
                <motion.button 
                  whileTap={{ scale: 0.95 }}
                  type="submit" 
                  style={styles.primaryButton}
                >
                  Save Expense
                </motion.button>
                <button type="submit" style={styles.primaryButton}>
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  canvas: { backgroundColor: 'transparent', minHeight: '100%', padding: '24px 16px', maxWidth: '1100px', margin: '0 auto', boxSizing: 'border-box' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' },
  badge: { fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-primary, #2E7D32)', backgroundColor: 'rgba(46, 125, 50, 0.1)', padding: '3px 8px', borderRadius: '6px' },
  pageTitle: { fontSize: '1.75rem', fontWeight: 800, margin: '4px 0 0 0', color: 'var(--text-primary, #212121)' },
  pageSubtitle: { margin: '4px 0 0 0', fontSize: '0.875rem', color: 'var(--text-secondary, #757575)' },
  primaryButton: { backgroundColor: 'var(--color-primary, #2E7D32)', color: '#FFFFFF', border: 'none', borderRadius: '10px', padding: '10px 18px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center' },
  secondaryButton: { backgroundColor: 'var(--bg-surface, #FFFFFF)', color: 'var(--text-primary, #212121)', border: '1px solid var(--border-color, #E0E0E0)', borderRadius: '10px', padding: '10px 18px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center' },
  parentControlBar: { backgroundColor: 'var(--bg-surface, #FFFFFF)', padding: '14px 18px', borderRadius: '14px', border: '1px solid var(--border-color, #E0E0E0)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '12px' },
  selectorLabel: { fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary, #212121)' },
  dropdownSelector: { padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border-color, #E0E0E0)', backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)', color: 'var(--text-primary, #212121)', fontSize: '0.9rem', fontWeight: 600 },
  metricsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px', marginBottom: '24px' },
  card: { backgroundColor: 'var(--bg-surface, #FFFFFF)', borderRadius: '16px', padding: '20px', border: '1px solid var(--border-color, #E0E0E0)', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' },
  cardTitle: { fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary, #757575)', textTransform: 'uppercase' },
  cardMetric: { fontSize: '1.75rem', fontWeight: 800, color: 'var(--text-primary, #212121)' },
  cardSubtext: { fontSize: '0.8rem', color: 'var(--text-secondary, #757575)', marginTop: '6px' },
  progressContainer: { height: '6px', width: '100%', backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)', borderRadius: '3px', marginTop: '12px', overflow: 'hidden', border: '1px solid var(--border-color, #E0E0E0)' },
  progressBar: { height: '100%', transition: 'width 0.3s ease' },
  lockBadge: { backgroundColor: 'rgba(251, 140, 0, 0.12)', color: 'var(--color-accent, #FB8C00)', padding: '3px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' },
  sectionHeading: { fontSize: '1.1rem', fontWeight: 700, margin: '0 0 16px 0', color: 'var(--text-primary, #212121)' },
  tableWrapper: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' },
  tableHeaderRow: { borderBottom: '2px solid var(--border-color, #F5F5F5)' },
  th: { padding: '10px 12px', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary, #757575)', textTransform: 'uppercase' },
  tableRow: { borderBottom: '1px solid var(--border-color, #FAFAFA)' },
  td: { padding: '12px', fontSize: '0.9rem', color: 'var(--text-primary, #212121)' },
  tdBold: { padding: '12px', fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary, #212121)' },
  tdSecondary: { padding: '12px', fontSize: '0.85rem', color: 'var(--text-secondary, #757575)' },
  tdAmount: { padding: '12px', fontSize: '0.9rem', fontWeight: 800, color: 'var(--color-primary, #2E7D32)' },
  categoryBadge: { backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)', border: '1px solid var(--border-color, #E0E0E0)', borderRadius: '12px', padding: '4px 8px', fontSize: '0.75rem', color: 'var(--text-secondary, #757575)' },
  iconDangerBtn: { background: 'none', border: 'none', color: 'var(--color-accent, #FB8C00)', cursor: 'pointer', padding: '4px' },
  emptyState: { textAlign: 'center', padding: '30px 20px' },
  placeholderText: { color: 'var(--text-secondary, #757575)', fontSize: '0.875rem' },
  modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 10000, backdropFilter: 'blur(3px)' },
  modalCard: { backgroundColor: 'var(--bg-surface, #FFFFFF)', borderRadius: '20px', width: '100%', maxWidth: '480px', padding: '24px', border: '1px solid var(--border-color, #E0E0E0)' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' },
  closeBtn: { background: 'none', border: 'none', color: 'var(--text-secondary, #757575)', cursor: 'pointer' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  formRow: { display: 'flex', gap: '12px' },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary, #212121)' },
  input: { padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-color, #E0E0E0)', backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)', color: 'var(--text-primary, #212121)', fontSize: '0.9rem' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' },
  errorBox: { backgroundColor: 'rgba(251, 140, 0, 0.12)', border: '1px solid var(--color-accent, #FFE0B2)', color: 'var(--color-accent, #FB8C00)', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', marginBottom: '12px' }
  canvas: { backgroundColor: '#F5F5F5', minHeight: '100vh', padding: '32px', fontFamily: 'sans-serif' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' },
  pageTitle: { fontSize: '1.75rem', fontWeight: 700, margin: 0, color: '#212121' },
  pageSubtitle: { margin: '4px 0 0 0', fontSize: '0.875rem', color: '#757575' },
  familyTag: { fontWeight: 600, color: '#2E7D32' },
  primaryButton: { backgroundColor: '#2E7D32', color: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '10px 18px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center' },
  secondaryButton: { backgroundColor: '#FAFAFA', color: '#757575', border: '1px solid #E0E0E0', borderRadius: '8px', padding: '10px 18px', fontWeight: 600, cursor: 'pointer' },
  parentControlBar: { backgroundColor: '#FFFFFF', padding: '16px', borderRadius: '8px', border: '1px solid #E0E0E0', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '12px' },
  selectorLabel: { fontSize: '0.9rem', fontWeight: 600, color: '#212121' },
  dropdownSelector: { padding: '8px 12px', borderRadius: '6px', border: '1px solid #E0E0E0', backgroundColor: '#FAFAFA', fontSize: '0.9rem', fontWeight: 500 },
  isolationNotice: { backgroundColor: '#E8F5E9', border: '1px solid #A5D6A7', color: '#2E7D32', padding: '12px 16px', borderRadius: '8px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.875rem' },
  metricsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px', marginBottom: '24px' },
  card: { backgroundColor: '#FFFFFF', borderRadius: '12px', padding: '20px', border: '1px solid #E0E0E0' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' },
  cardTitle: { fontSize: '0.85rem', fontWeight: 600, color: '#757575', textTransform: 'uppercase' },
  cardMetric: { fontSize: '1.75rem', fontWeight: 700, color: '#212121' },
  cardSubtext: { fontSize: '0.8rem', color: '#757575', marginTop: '6px' },
  progressContainer: { height: '6px', width: '100%', backgroundColor: '#FAFAFA', borderRadius: '3px', marginTop: '12px', overflow: 'hidden', border: '1px solid #E0E0E0' },
  progressBar: { height: '100%', transition: 'width 0.3s ease' },
  lockBadge: { backgroundColor: '#FFF3E0', color: '#FB8C00', padding: '2px 6px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' },
  sectionHeading: { fontSize: '1.1rem', fontWeight: 600, margin: '0 0 16px 0', color: '#212121' },
  tableWrapper: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left' },
  tableHeaderRow: { borderBottom: '2px solid #F5F5F5' },
  th: { padding: '10px 12px', fontSize: '0.8rem', fontWeight: 600, color: '#757575', textTransform: 'uppercase' },
  tableRow: { borderBottom: '1px solid #FAFAFA' },
  td: { padding: '12px', fontSize: '0.9rem', color: '#212121' },
  tdBold: { padding: '12px', fontSize: '0.9rem', fontWeight: 600, color: '#212121' },
  tdSecondary: { padding: '12px', fontSize: '0.85rem', color: '#757575' },
  tdAmount: { padding: '12px', fontSize: '0.9rem', fontWeight: 700, color: '#2E7D32' },
  categoryBadge: { backgroundColor: '#FAFAFA', border: '1px solid #E0E0E0', borderRadius: '12px', padding: '4px 8px', fontSize: '0.75rem', color: '#757575' },
  iconDangerBtn: { background: 'none', border: 'none', color: '#FB8C00', cursor: 'pointer', padding: '4px' },
  emptyState: { textAlign: 'center', padding: '30px 20px' },
  placeholderText: { color: '#757575', fontSize: '0.875rem' },
  modalOverlay: { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 },
  modalCard: { backgroundColor: '#FFFFFF', borderRadius: '12px', width: '100%', maxWidth: '480px', padding: '24px' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' },
  closeBtn: { background: 'none', border: 'none', color: '#757575', cursor: 'pointer' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  formRow: { display: 'flex', gap: '12px' },
  formGroup: { display: 'flex', flexDirection: 'column', gap: '6px' },
  label: { fontSize: '0.8rem', fontWeight: 600, color: '#212121' },
  input: { padding: '10px 12px', borderRadius: '6px', border: '1px solid #E0E0E0', backgroundColor: '#FAFAFA', fontSize: '0.9rem' },
  modalActions: { display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' },
  errorBox: { backgroundColor: '#FFF3E0', border: '1px solid #FFE0B2', color: '#FB8C00', padding: '8px 12px', borderRadius: '6px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', marginBottom: '12px' }
};