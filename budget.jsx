import React, { useState, useEffect, useContext } from 'react';
import { 
  db 
} from '../firebase/firebaseConfig';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp, 
  updateDoc 
} from 'firebase/firestore';
import { AuthContext } from '../context/AuthContext';
import { 
  DollarSign, 
  PlusCircle, 
  PieChart, 
  TrendingUp, 
  ShieldAlert, 
  Trash2, 
  X, 
  AlertCircle, 
  CheckCircle2, 
  CreditCard 
} from 'lucide-react';

const CATEGORIES = [
  'Groceries',
  'Utilities',
  'Subscriptions',
  'Housing & Rent',
  'Education & Kids',
  'Entertainment',
  'Healthcare',
  'Other'
];

export default function Budget() {
  const { userProfile } = useContext(AuthContext);
  const currentFamilyID = userProfile?.FamilyID;
  const userRole = userProfile?.role || 'Child'; // 'Parent' or 'Child'

  const [expenses, setExpenses] = useState([]);
  const [monthlyCap, setMonthlyCap] = useState(25000); // Default spending cap
  const [isEditingCap, setIsEditingCap] = useState(false);
  const [tempCap, setTempCap] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // New Expense Form State
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  // ---------------------------------------------------------------------------
  // Real-time Firestore Listener with Mandatory Database Isolation Rule
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!currentFamilyID) {
      setLoading(false);
      return;
    }

    // MANDATORY ISOLATION RULE: Filter strictly by FamilyID
    const budgetRef = collection(db, 'expenses');
    const q = query(budgetRef, where('FamilyID', '==', currentFamilyID));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedExpenses = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data()
      }));

      // Sort by timestamp descending
      fetchedExpenses.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setExpenses(fetchedExpenses);
      setLoading(false);
    }, (err) => {
      console.error("Firestore fetch error:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentFamilyID]);

  // ---------------------------------------------------------------------------
  // Financial Calculations
  // ---------------------------------------------------------------------------
  const totalSpent = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const remainingBudget = monthlyCap - totalSpent;
  const progressPercent = Math.min(Math.round((totalSpent / monthlyCap) * 100), 100);

  // Category summary calculation
  const categoryTotals = expenses.reduce((acc, curr) => {
    const cat = curr.category || 'Other';
    acc[cat] = (acc[cat] || 0) + Number(curr.amount);
    return acc;
  }, {});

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
      await addDoc(collection(db, 'expenses'), {
        FamilyID: currentFamilyID, // Enforce multi-tenant FamilyID
        title: title.trim(),
        amount: parseFloat(amount),
        category,
        notes: notes.trim(),
        loggedBy: userProfile?.displayName || userProfile?.email || 'Anonymous',
        createdAt: serverTimestamp()
      });

      // Reset & close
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
    if (userRole !== 'Parent') return;
    if (window.confirm("Are you sure you want to remove this ledger item?")) {
      try {
        await deleteDoc(doc(db, 'expenses', id));
      } catch (err) {
        console.error("Error deleting expense:", err);
      }
    }
  };

  const handleUpdateCap = (e) => {
    e.preventDefault();
    const val = parseFloat(tempCap);
    if (!isNaN(val) && val > 0) {
      setMonthlyCap(val);
      setIsEditingCap(false);
    }
  };

  return (
    <div style={styles.canvas}>
      {/* Header Bar */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.pageTitle}>Household Budget & Finances</h1>
          <p style={styles.pageSubtitle}>
            Family ID: <span style={styles.familyTag}>{currentFamilyID || 'Unassigned'}</span>
          </p>
        </div>
        <button 
          style={styles.primaryButton}
          onClick={() => setIsModalOpen(true)}
        >
          <PlusCircle size={18} style={{ marginRight: 8 }} />
          Log Expense
        </button>
      </div>

      {/* Overview Metric Cards */}
      <div style={styles.metricsGrid}>
        {/* Total Spent */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Monthly Spent</span>
            <DollarSign size={20} color="#2E7D32" />
          </div>
          <div style={styles.cardMetric}>R {totalSpent.toLocaleString()}</div>
          <div style={styles.cardSubtext}>Logged across {expenses.length} transactions</div>
        </div>

        {/* Monthly Cap & Progress */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Monthly Cap</span>
            {userRole === 'Parent' && !isEditingCap && (
              <button 
                onClick={() => { setTempCap(monthlyCap); setIsEditingCap(true); }}
                style={styles.textLink}
              >
                Edit Cap
              </button>
            )}
          </div>
          {isEditingCap ? (
            <form onSubmit={handleUpdateCap} style={{ display: 'flex', gap: 6, marginTop: 8 }}>
              <input 
                type="number" 
                value={tempCap} 
                onChange={(e) => setTempCap(e.target.value)}
                style={styles.inlineInput} 
              />
              <button type="submit" style={styles.smallSaveBtn}>Save</button>
            </form>
          ) : (
            <div style={styles.cardMetric}>R {monthlyCap.toLocaleString()}</div>
          )}
          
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

        {/* Remaining Balance */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.cardTitle}>Remaining Balance</span>
            <TrendingUp size={20} color={remainingBudget < 0 ? '#FB8C00' : '#42A5F5'} />
          </div>
          <div style={{ ...styles.cardMetric, color: remainingBudget < 0 ? '#FB8C00' : '#212121' }}>
            R {remainingBudget.toLocaleString()}
          </div>
          <div style={styles.cardSubtext}>
            {remainingBudget < 0 ? 'Monthly limit exceeded!' : 'Safe spending buffer'}
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div style={styles.mainGrid}>
        
        {/* Left Column: Financial Ledger */}
        <div style={{ ...styles.card, flex: 2 }}>
          <h2 style={styles.sectionHeading}>Household Ledger</h2>

          {loading ? (
            <p style={styles.placeholderText}>Loading ledger items...</p>
          ) : expenses.length === 0 ? (
            <div style={styles.emptyState}>
              <CreditCard size={40} color="#757575" />
              <p style={{ marginTop: 12, color: '#757575' }}>No expenses recorded for this household yet.</p>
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
                    {userRole === 'Parent' && <th style={styles.th}>Action</th>}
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
                      {userRole === 'Parent' && (
                        <td style={styles.td}>
                          <button 
                            onClick={() => handleDeleteExpense(item.id)} 
                            style={styles.iconDangerBtn}
                            title="Delete transaction"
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

        {/* Right Column: Category Breakdown & Child Shield Notice */}
        <div style={{ ...styles.sideColumn, flex: 1 }}>
          
          {/* Child-Safe Shield Banner */}
          {userRole === 'Child' ? (
            <div style={styles.childShieldBanner}>
              <ShieldAlert size={24} color="#42A5F5" style={{ minWidth: 24 }} />
              <div>
                <h4 style={styles.shieldTitle}>Child-Safe Financial View</h4>
                <p style={styles.shieldText}>
                  Administrative controls, bank integration details, and overall savings goals are restricted to Parent accounts.
                </p>
              </div>
            </div>
          ) : (
            <div style={styles.parentNoticeBanner}>
              <CheckCircle2 size={20} color="#2E7D32" style={{ minWidth: 20 }} />
              <span style={{ fontSize: '0.85rem', color: '#2E7D32', fontWeight: 500 }}>
                Parent Access Active: Full administrative deletion and limit controls unlocked.
              </span>
            </div>
          )}

          {/* Breakdown Card */}
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <h3 style={styles.sectionHeading}>Category Spending</h3>
              <PieChart size={18} color="#757575" />
            </div>

            <div style={styles.categoryList}>
              {CATEGORIES.map((cat) => {
                const amount = categoryTotals[cat] || 0;
                if (amount === 0) return null;
                const percentage = Math.round((amount / (totalSpent || 1)) * 100);

                return (
                  <div key={cat} style={styles.categoryRow}>
                    <div style={styles.categoryInfo}>
                      <span style={{ fontWeight: 500 }}>{cat}</span>
                      <span style={styles.categoryMeta}>R {amount.toLocaleString()} ({percentage}%)</span>
                    </div>
                    <div style={styles.catProgressBarContainer}>
                      <div style={{ ...styles.catProgressBar, width: `${percentage}%` }} />
                    </div>
                  </div>
                );
              })}

              {Object.keys(categoryTotals).length === 0 && (
                <p style={styles.placeholderText}>No category breakdown available.</p>
              )}
            </div>
          </div>

        </div>

      </div>

      {/* Log Expense Modal */}
      {isModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', color: '#212121' }}>Log Household Expense</h3>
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
                  placeholder="e.g. Weekly Groceries at Woolworths" 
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
                <textarea 
                  rows="2" 
                  placeholder="Additional context or payment details..." 
                  value={notes} 
                  onChange={(e) => setNotes(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.modalActions}>
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)} 
                  style={styles.secondaryButton}
                >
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

// ---------------------------------------------------------------------------
// Design System Inline Styles (Using Master Tokens)
// ---------------------------------------------------------------------------
const styles = {
  canvas: {
    backgroundColor: '#F5F5F5',
    minHeight: '100vh',
    padding: '32px',
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    color: '#212121',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
  },
  pageTitle: {
    fontSize: '1.75rem',
    fontWeight: 700,
    margin: 0,
    color: '#212121',
  },
  pageSubtitle: {
    margin: '4px 0 0 0',
    fontSize: '0.875rem',
    color: '#757575',
  },
  familyTag: {
    fontWeight: 600,
    color: '#2E7D32',
  },
  primaryButton: {
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 18px',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    boxShadow: '0 2px 4px rgba(0,0,0,0.08)',
  },
  secondaryButton: {
    backgroundColor: '#FAFAFA',
    color: '#757575',
    border: '1px solid #E0E0E0',
    borderRadius: '8px',
    padding: '10px 18px',
    fontSize: '0.9rem',
    fontWeight: 600,
    cursor: 'pointer',
  },
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
    gap: '20px',
    marginBottom: '24px',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    padding: '20px',
    border: '1px solid #E0E0E0',
    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  cardTitle: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: '#757575',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  cardMetric: {
    fontSize: '1.75rem',
    fontWeight: 700,
    color: '#212121',
  },
  cardSubtext: {
    fontSize: '0.8rem',
    color: '#757575',
    marginTop: '6px',
  },
  textLink: {
    background: 'none',
    border: 'none',
    color: '#42A5F5',
    fontSize: '0.8rem',
    fontWeight: 600,
    cursor: 'pointer',
    padding: 0,
  },
  progressContainer: {
    height: '6px',
    width: '100%',
    backgroundColor: '#FAFAFA',
    borderRadius: '3px',
    marginTop: '12px',
    overflow: 'hidden',
    border: '1px solid #E0E0E0',
  },
  progressBar: {
    height: '100%',
    transition: 'width 0.3s ease',
  },
  mainGrid: {
    display: 'flex',
    gap: '24px',
    flexWrap: 'wrap',
  },
  sideColumn: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  sectionHeading: {
    fontSize: '1.1rem',
    fontWeight: 600,
    margin: '0 0 16px 0',
    color: '#212121',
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
    borderBottom: '2px solid #F5F5F5',
  },
  th: {
    padding: '10px 12px',
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#757575',
    textTransform: 'uppercase',
  },
  tableRow: {
    borderBottom: '1px solid #FAFAFA',
  },
  td: {
    padding: '12px',
    fontSize: '0.9rem',
    color: '#212121',
  },
  tdBold: {
    padding: '12px',
    fontSize: '0.9rem',
    fontWeight: 600,
    color: '#212121',
  },
  tdSecondary: {
    padding: '12px',
    fontSize: '0.85rem',
    color: '#757575',
  },
  tdAmount: {
    padding: '12px',
    fontSize: '0.9rem',
    fontWeight: 700,
    color: '#2E7D32',
  },
  categoryBadge: {
    backgroundColor: '#FAFAFA',
    border: '1px solid #E0E0E0',
    borderRadius: '12px',
    padding: '4px 8px',
    fontSize: '0.75rem',
    color: '#757575',
    fontWeight: 500,
  },
  iconDangerBtn: {
    background: 'none',
    border: 'none',
    color: '#FB8C00',
    cursor: 'pointer',
    padding: '4px',
  },
  childShieldBanner: {
    backgroundColor: '#E3F2FD',
    border: '1px solid #90CAF9',
    borderRadius: '12px',
    padding: '16px',
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-start',
  },
  shieldTitle: {
    margin: '0 0 4px 0',
    fontSize: '0.9rem',
    fontWeight: 600,
    color: '#1565C0',
  },
  shieldText: {
    margin: 0,
    fontSize: '0.8rem',
    color: '#1E88E5',
    lineHeight: 1.4,
  },
  parentNoticeBanner: {
    backgroundColor: '#E8F5E9',
    border: '1px solid #A5D6A7',
    borderRadius: '8px',
    padding: '12px',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  categoryList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  categoryRow: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  categoryInfo: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.85rem',
  },
  categoryMeta: {
    color: '#757575',
    fontSize: '0.8rem',
  },
  catProgressBarContainer: {
    height: '4px',
    backgroundColor: '#FAFAFA',
    borderRadius: '2px',
    overflow: 'hidden',
  },
  catProgressBar: {
    height: '100%',
    backgroundColor: '#42A5F5',
  },
  emptyState: {
    textAlign: 'center',
    padding: '40px 20px',
  },
  placeholderText: {
    color: '#757575',
    fontSize: '0.875rem',
    margin: 0,
  },
  inlineInput: {
    width: '100px',
    padding: '4px 8px',
    borderRadius: '4px',
    border: '1px solid #E0E0E0',
  },
  smallSaveBtn: {
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '4px',
    padding: '4px 8px',
    fontSize: '0.75rem',
    cursor: 'pointer',
  },

  /* Modal Styling */
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '480px',
    padding: '24px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
  },
  modalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#757575',
    cursor: 'pointer',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  formRow: {
    display: 'flex',
    gap: '12px',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  label: {
    fontSize: '0.8rem',
    fontWeight: 600,
    color: '#212121',
  },
  input: {
    padding: '10px 12px',
    borderRadius: '6px',
    border: '1px solid #E0E0E0',
    backgroundColor: '#FAFAFA',
    fontSize: '0.9rem',
    color: '#212121',
    outline: 'none',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '8px',
  },
  errorBox: {
    backgroundColor: '#FFF3E0',
    border: '1px solid #FFE0B2',
    color: '#FB8C00',
    padding: '8px 12px',
    borderRadius: '6px',
    fontSize: '0.85rem',
    display: 'flex',
    alignItems: 'center',
    marginBottom: '12px',
  }
};