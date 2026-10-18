import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  PiggyBank, 
  Target, 
  PlusCircle, 
  Sparkles, 
  Eye, 
  EyeOff, 
  Gift, 
  Gamepad2, 
  Coffee, 
  HeartHandshake
} from 'lucide-react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  setDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { triggerChoreCelebration } from '../utils/celebration';

const CHILD_CATEGORIES = [
  { name: 'Savings', icon: PiggyBank, color: '#2E7D32' },
  { name: 'Toys', icon: Gamepad2, color: '#42A5F5' },
  { name: 'Snacks', icon: Coffee, color: '#FB8C00' },
  { name: 'Giving', icon: HeartHandshake, color: '#EC4899' },
  { name: 'Other', icon: Gift, color: '#8B5CF6' },
];

export default function ChildBudget() {
  const { userProfile, currentUser } = useAuth();
  const { showSuccess, showWarning, showError } = useToast();

  const familyId = userProfile?.FamilyID || userProfile?.familyId || 'FAM-DEFAULT';
  const childUid = currentUser?.uid || 'DEV_CHILD';
  const childName = userProfile?.fullName || 'Family Hero';

  // State
  const [pocketMoneyBalance, setPocketMoneyBalance] = useState(250);
  const [savingsTarget, setSavingsTarget] = useState({ title: 'New Lego Set', targetAmount: 600, currentSaved: 380 });
  const [isPublic, setIsPublic] = useState(true);
  const [expenses, setExpenses] = useState([]);

  // Modal State
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);

  // Form States
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Toys');

  const [goalTitle, setGoalTitle] = useState('');
  const [goalTargetAmount, setGoalTargetAmount] = useState('');
  const [goalCurrentSaved, setGoalCurrentSaved] = useState('');

  // 1. Sync Child Budget Meta & Privacy Settings
  useEffect(() => {
    if (!familyId || !childUid) return;

    const childBudgetDocRef = doc(db, 'child_budgets', `${familyId}_${childUid}`);

    const unsubscribe = onSnapshot(childBudgetDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (typeof data.isPublic === 'boolean') setIsPublic(data.isPublic);
        if (typeof data.pocketMoneyBalance === 'number') setPocketMoneyBalance(data.pocketMoneyBalance);
        if (data.savingsTarget) setSavingsTarget(data.savingsTarget);
      } else {
        // Initialize default record
        setDoc(childBudgetDocRef, {
          familyId,
          childUid,
          childName,
          isPublic: true,
          pocketMoneyBalance: 250,
          savingsTarget: { title: 'New Lego Set', targetAmount: 600, currentSaved: 380 },
          updatedAt: serverTimestamp(),
        }).catch(console.warn);
      }
    }, (err) => {
      console.warn("Child budget sync warning:", err);
    });

    return () => unsubscribe();
  }, [familyId, childUid, childName]);

  // 2. Real-time expenses listener for this child
  useEffect(() => {
    if (!familyId || !childUid) return;

    const q = query(
      collection(db, 'expenses'),
      where('FamilyID', '==', familyId),
      where('targetUserUid', '==', childUid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      }));
      items.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setExpenses(items);
    }, (err) => {
      console.warn("Expenses sync warning:", err);
    });

    return () => unsubscribe();
  }, [familyId, childUid]);

  // Handler: Toggle Privacy Switch
  const handleTogglePrivacy = async () => {
    const nextState = !isPublic;
    setIsPublic(nextState);

    try {
      const childBudgetDocRef = doc(db, 'child_budgets', `${familyId}_${childUid}`);
      await setDoc(childBudgetDocRef, {
        familyId,
        childUid,
        childName,
        isPublic: nextState,
        updatedAt: serverTimestamp(),
      }, { merge: true });

      if (nextState) {
        showSuccess('Budget is now shared with Family Admin 👨‍👩‍👧‍👦');
      } else {
        showWarning('Budget is now Private. Admin will not see your numbers 🔒');
      }
    } catch (err) {
      console.error(err);
      showError('Could not update privacy setting.');
    }
  };

  // Handler: Add Child Expense
  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!expenseTitle.trim() || !expenseAmount || Number(expenseAmount) <= 0) {
      showWarning('Please enter a valid expense name and amount');
      return;
    }

    const cost = parseFloat(expenseAmount);
    const safeFamilyId = familyId || 'FAM-DEFAULT';
    const expenseRecord = {
      FamilyID: safeFamilyId,
      familyId: safeFamilyId,
      scope: 'CHILD',
      targetUserUid: childUid || 'DEV_CHILD',
      loggedByUid: childUid || 'DEV_CHILD',
      loggedByName: childName || 'Child',
      title: expenseTitle.trim(),
      amount: cost,
      category: expenseCategory || 'Toys',
      createdAt: serverTimestamp(),
    };

    try {
      await addDoc(collection(db, 'expenses'), expenseRecord);

      // Adjust pocket money balance
      const newBal = Math.max(0, pocketMoneyBalance - cost);
      setPocketMoneyBalance(newBal);

      const childBudgetDocRef = doc(db, 'child_budgets', `${safeFamilyId}_${childUid}`);
      await updateDoc(childBudgetDocRef, {
        pocketMoneyBalance: newBal,
        updatedAt: serverTimestamp(),
      });

      showSuccess(`Recorded R ${cost} for ${expenseTitle}!`);
      setExpenseTitle('');
      setExpenseAmount('');
      setIsExpenseModalOpen(false);
    } catch (err) {
      console.warn("Firestore error adding child expense, applying local fallback:", err);
      const newBal = Math.max(0, pocketMoneyBalance - cost);
      setPocketMoneyBalance(newBal);
      setExpenses((prev) => [{ ...expenseRecord, id: `child_${Date.now()}` }, ...prev]);
      showSuccess(`Recorded R ${cost} for ${expenseTitle}!`);
      setExpenseTitle('');
      setExpenseAmount('');
      setIsExpenseModalOpen(false);
    }
  };

  // Handler: Update Savings Goal
  const handleUpdateGoal = async (e) => {
    e.preventDefault();
    if (!goalTitle.trim() || !goalTargetAmount) {
      showWarning('Please provide a goal name and target amount.');
      return;
    }

    const updated = {
      title: goalTitle.trim(),
      targetAmount: Number(goalTargetAmount) || 100,
      currentSaved: Number(goalCurrentSaved) || 0,
    };

    try {
      setSavingsTarget(updated);
      const childBudgetDocRef = doc(db, 'child_budgets', `${familyId}_${childUid}`);
      await setDoc(childBudgetDocRef, {
        savingsTarget: updated,
        updatedAt: serverTimestamp(),
      }, { merge: true });

      triggerChoreCelebration();
      showSuccess(`Savings target for "${goalTitle}" updated! 🎯`);
      setIsGoalModalOpen(false);
    } catch (err) {
      console.error(err);
      showError('Failed to update savings target.');
    }
  };

  const totalSpent = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const goalProgress = savingsTarget.targetAmount > 0
    ? Math.min(100, Math.round((savingsTarget.currentSaved / savingsTarget.targetAmount) * 100))
    : 0;

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '24px 16px', boxSizing: 'border-box' }}>
      {/* Top Banner with Hero Welcome & Privacy Toggle */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                color: 'var(--color-primary, #2E7D32)',
                backgroundColor: 'rgba(46, 125, 50, 0.1)',
                padding: '3px 8px',
                borderRadius: '6px',
              }}
            >
              Pocket Money & Goals
            </span>
          </div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--text-primary, #212121)', margin: 0 }}>
            {childName}'s Personal Budget 🪙
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary, #757575)', margin: '4px 0 0 0' }}>
            Track pocket money, save up for what you love, and log your treats.
          </p>
        </div>

        {/* Privacy Toggle Switch Button */}
        <motion.button
          whileTap={{ scale: 0.95 }}
          whileHover={{ scale: 1.02 }}
          onClick={handleTogglePrivacy}
          aria-label="Toggle budget sharing with family admin"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            backgroundColor: isPublic ? 'rgba(46, 125, 50, 0.12)' : 'rgba(245, 158, 11, 0.12)',
            border: `1.5px solid ${isPublic ? 'var(--color-primary, #2E7D32)' : 'var(--color-accent, #FB8C00)'}`,
            borderRadius: '24px',
            padding: '8px 16px',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          <div
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              backgroundColor: isPublic ? 'var(--color-primary, #2E7D32)' : 'var(--color-accent, #FB8C00)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isPublic ? <Eye size={15} /> : <EyeOff size={15} />}
          </div>
          <div style={{ textAlign: 'left' }}>
            <div
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: isPublic ? 'var(--color-primary, #2E7D32)' : 'var(--color-accent, #FB8C00)',
              }}
            >
              {isPublic ? 'Shared with Admin' : 'Private to Me'}
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary, #757575)' }}>
              {isPublic ? 'Parents see your progress' : 'Hidden from master budget'}
            </div>
          </div>
        </motion.button>
      </div>

      {/* Grid: 2 Hero Cards (Pocket Money & Savings Target) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        {/* Card 1: Available Pocket Money */}
        <motion.div
          whileHover={{ y: -2 }}
          style={{
            backgroundColor: 'var(--bg-surface, #FFFFFF)',
            borderRadius: '20px',
            padding: '24px',
            border: '1px solid var(--border-color, #E2E8F0)',
            boxShadow: 'var(--shadow-dock, 0 8px 20px rgba(0,0,0,0.05))',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary, #757575)', textTransform: 'uppercase' }}>
              Current Pocket Money
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                backgroundColor: 'rgba(46, 125, 50, 0.12)',
                color: 'var(--color-primary, #2E7D32)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <PiggyBank size={20} />
            </div>
          </div>

          <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
            R {pocketMoneyBalance.toFixed(2)}
          </div>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary, #757575)', marginTop: '4px' }}>
            Total spent this month: <strong>R {totalSpent.toFixed(2)}</strong>
          </p>

          <div style={{ marginTop: '16px', display: 'flex', gap: '10px' }}>
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsExpenseModalOpen(true)}
              style={{
                flex: 1,
                padding: '10px 14px',
                borderRadius: '10px',
                backgroundColor: 'var(--color-primary, #2E7D32)',
                color: '#FFFFFF',
                border: 'none',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <PlusCircle size={16} /> Log Expense
            </motion.button>
          </div>
        </motion.div>

        {/* Card 2: Savings Target Goal */}
        <motion.div
          whileHover={{ y: -2 }}
          style={{
            backgroundColor: 'var(--bg-surface, #FFFFFF)',
            borderRadius: '20px',
            padding: '24px',
            border: '1px solid var(--border-color, #E2E8F0)',
            boxShadow: 'var(--shadow-dock, 0 8px 20px rgba(0,0,0,0.05))',
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary, #757575)', textTransform: 'uppercase' }}>
              My Savings Target
            </span>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                backgroundColor: 'rgba(66, 165, 245, 0.12)',
                color: 'var(--color-secondary, #42A5F5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Target size={20} />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
              {savingsTarget.title}
            </div>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-secondary, #42A5F5)' }}>
              {goalProgress}%
            </span>
          </div>

          {/* Animated Progress Bar */}
          <div
            style={{
              height: '10px',
              width: '100%',
              backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
              borderRadius: '5px',
              border: '1px solid var(--border-color, #E2E8F0)',
              overflow: 'hidden',
              margin: '12px 0 8px 0',
            }}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${goalProgress}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
              style={{
                height: '100%',
                borderRadius: '5px',
                background: 'linear-gradient(90deg, var(--color-primary, #2E7D32), var(--color-secondary, #42A5F5))',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
            <span>Saved: R {savingsTarget.currentSaved}</span>
            <span>Target: R {savingsTarget.targetAmount}</span>
          </div>

          <div style={{ marginTop: '14px' }}>
            <button
              onClick={() => {
                setGoalTitle(savingsTarget.title);
                setGoalTargetAmount(savingsTarget.targetAmount);
                setGoalCurrentSaved(savingsTarget.currentSaved);
                setIsGoalModalOpen(true);
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-secondary, #42A5F5)',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                padding: 0,
              }}
            >
              ✏️ Edit Goal or Add Savings
            </button>
          </div>
        </motion.div>
      </div>

      {/* Categories Fast Filter / Overview */}
      <div style={{ marginBottom: '20px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary, #212121)', margin: '0 0 12px 0' }}>
          Where Does My Pocket Money Go?
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
          {CHILD_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const categorySpent = expenses
              .filter(e => e.category === cat.name)
              .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

            return (
              <div
                key={cat.name}
                style={{
                  backgroundColor: 'var(--bg-surface, #FFFFFF)',
                  padding: '12px',
                  borderRadius: '14px',
                  border: '1px solid var(--border-color, #E2E8F0)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    backgroundColor: `${cat.color}15`,
                    color: cat.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={16} />
                </div>
                <div>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary, #757575)' }}>
                    {cat.name}
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                    R {categorySpent.toFixed(0)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expenses History Table */}
      <div
        style={{
          backgroundColor: 'var(--bg-surface, #FFFFFF)',
          borderRadius: '20px',
          padding: '20px',
          border: '1px solid var(--border-color, #E2E8F0)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary, #212121)', margin: 0 }}>
            Recent Treats & Expenses
          </h2>
          <button
            onClick={() => setIsExpenseModalOpen(true)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--color-primary, #2E7D32)',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            + Add New
          </button>
        </div>

        {expenses.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-secondary, #757575)' }}>
            <Sparkles size={28} color="#42A5F5" style={{ marginBottom: '8px' }} />
            <p style={{ margin: 0, fontSize: '13px' }}>No expenses logged yet! Your pocket money is safe in the piggy bank.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {expenses.map((item) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      padding: '4px 8px',
                      borderRadius: '8px',
                      fontSize: '11px',
                      fontWeight: 700,
                      backgroundColor: 'rgba(66, 165, 245, 0.1)',
                      color: 'var(--color-secondary, #42A5F5)',
                    }}
                  >
                    {item.category}
                  </div>
                  <div>
                    <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                      {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString() : 'Just now'}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--color-accent, #FB8C00)' }}>
                  - R {Number(item.amount).toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal 1: Add Expense */}
      {isExpenseModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(0,0,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setIsExpenseModalOpen(false)}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-surface, #FFFFFF)',
              borderRadius: '20px',
              padding: '24px',
              width: '100%',
              maxWidth: '420px',
              border: '1px solid var(--border-color, #E2E8F0)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
              Log What You Spent 🍭
            </h3>
            <form onSubmit={handleAddExpense} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>What did you buy?</label>
                <input
                  type="text"
                  placeholder="e.g. Ice cream, Comic book"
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
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>Cost (R)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.5"
                    placeholder="25.00"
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
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>Category</label>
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
                    }}
                  >
                    {CHILD_CATEGORIES.map(c => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    background: 'none',
                    color: 'var(--text-secondary, #757575)',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--color-primary, #2E7D32)',
                    color: '#FFFFFF',
                    border: 'none',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Save Treat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Edit Savings Target */}
      {isGoalModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(0,0,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            backdropFilter: 'blur(4px)',
          }}
          onClick={() => setIsGoalModalOpen(false)}
        >
          <div
            style={{
              backgroundColor: 'var(--bg-surface, #FFFFFF)',
              borderRadius: '20px',
              padding: '24px',
              width: '100%',
              maxWidth: '420px',
              border: '1px solid var(--border-color, #E2E8F0)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
              Set Your Dream Goal 🚀
            </h3>
            <form onSubmit={handleUpdateGoal} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>What are you saving for?</label>
                <input
                  type="text"
                  placeholder="e.g. Mountain Bike, Tablet"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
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
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>Target Total (R)</label>
                  <input
                    type="number"
                    min="10"
                    placeholder="500"
                    value={goalTargetAmount}
                    onChange={(e) => setGoalTargetAmount(e.target.value)}
                    required
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, #E2E8F0)',
                      backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                      color: 'var(--text-primary, #212121)',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '6px' }}>Already Saved (R)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="200"
                    value={goalCurrentSaved}
                    onChange={(e) => setGoalCurrentSaved(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color, #E2E8F0)',
                      backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                      color: 'var(--text-primary, #212121)',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setIsGoalModalOpen(false)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    background: 'none',
                    color: 'var(--text-secondary, #757575)',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    backgroundColor: 'var(--color-secondary, #42A5F5)',
                    color: '#FFFFFF',
                    border: 'none',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Set Goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

