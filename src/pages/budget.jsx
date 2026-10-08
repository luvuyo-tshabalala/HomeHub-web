import React, { useState, useEffect } from 'react';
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
import { 
  DollarSign, 
  PlusCircle, 
  TrendingUp, 
  Trash2, 
  X, 
  AlertCircle, 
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

  // ---------------------------------------------------------------------------
  // 1. Fetch Household Members (Parents use this to select individual children)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!currentFamilyID || !isParent) return;

    const usersRef = collection(db, 'users');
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
      console.error("Error adding expense:", err);
      setError('Failed to log expense. Please try again.');
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!isParent) return;
    if (window.confirm("Are you sure you want to remove this ledger entry?")) {
      try {
        await deleteDoc(doc(db, 'expenses', id));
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
          <label style={styles.selectorLabel}>Select Budget View:</label>
          <select 
            value={selectedChildUid} 
            onChange={(e) => setSelectedChildUid(e.target.value)}
            style={styles.dropdownSelector}
          >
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