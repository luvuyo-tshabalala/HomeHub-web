import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  CheckCircle2, 
  Circle, 
  DollarSign, 
  Calendar as CalendarIcon, 
  MapPin, 
  ChevronRight, 
  Users, 
  Sparkles,
  Compass,
  UserPlus
} from 'lucide-react';
import { auth, db } from '../firebase/firebaseConfig';
import { 
  doc, 
  getDoc, 
  collection, 
  query, 
  where, 
  onSnapshot, 
  updateDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { useToast } from '../context/ToastContext';
import { triggerChoreCelebration } from '../utils/celebration';
import SplashTransition from '../components/SplashTransition';
import AnimatedPageIcon from '../components/AnimatedPageIcon';

export default function Dashboard() {
  const navigate = useNavigate();
  const { showSuccess } = useToast();

  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(() => {
    // Show splash once per session
    const hasSeenSplash = sessionStorage.getItem('homehub_has_seen_splash');
    return !hasSeenSplash;
  });

  // Data states for the 5 containers
  const [chores, setChores] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [publicChildBudgets, setPublicChildBudgets] = useState([]);
  const [showPublicSubBudgets, setShowPublicSubBudgets] = useState(true);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [upcomingEvents] = useState([
    { id: 'e1', title: 'Pediatric Checkup', dateLabel: 'Today, 14:30', tag: 'urgent', color: '#FB8C00' },
    { id: 'e2', title: 'Soccer Practice', dateLabel: 'Today, 17:00', tag: 'info', color: '#42A5F5' },
    { id: 'e3', title: 'Family Dinner Out', dateLabel: 'Tomorrow, 19:00', tag: 'success', color: '#2E7D32' },
  ]);

  const familyId = currentUser?.familyId || currentUser?.FamilyID || 'FAM-DEFAULT';

  // 1. Fetch User Profile
  useEffect(() => {
    const fetchUserProfile = async () => {
      const user = auth.currentUser;
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            setCurrentUser({
              ...data,
              uid: user.uid,
              fullName: data.fullName || user.displayName || 'Family Member',
              role: data.role || (user.email === 'admin@homehub.com' ? 'Admin' : 'Member'),
              familyId: data.familyId || data.FamilyID || 'FAM-DEFAULT',
              FamilyID: data.FamilyID || data.familyId || 'FAM-DEFAULT',
            });
          } else {
            setCurrentUser({
              uid: user.uid,
              fullName: user.email === 'admin@homehub.com' ? 'System Administrator' : 'Family Member',
              role: user.email === 'admin@homehub.com' ? 'Admin' : 'Member',
              familyId: 'FAM-DEFAULT',
              FamilyID: 'FAM-DEFAULT',
            });
          }
        } catch (err) {
          console.warn('Fallback applied:', err);
          setCurrentUser({
            uid: user.uid,
            fullName: user.displayName || 'Family Member',
            role: 'Member',
            familyId: 'FAM-DEFAULT',
            FamilyID: 'FAM-DEFAULT'
          });
        }
      } else {
        // If dev bypass session
        if (sessionStorage.getItem('admin_bypass') === 'true') {
          setCurrentUser({
            uid: 'admin-bypass-id',
            fullName: 'System Administrator (Dev Bypass)',
            role: 'Admin',
            familyId: 'FAM-DEFAULT',
            FamilyID: 'FAM-DEFAULT',
          });
        } else {
          navigate('/login');
        }
      }
      setLoading(false);
    };

    fetchUserProfile();
  }, [navigate]);

  // 2. Real-time Chores Listener
  useEffect(() => {
    if (!familyId) return;

    const q = query(collection(db, 'chores'), where('FamilyID', '==', familyId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setChores(items);
    }, (err) => console.warn('Chores listener error:', err));

    return () => unsubscribe();
  }, [familyId]);

  // 3. Real-time Expenses & Public Child Budgets Listener
  useEffect(() => {
    if (!familyId) return;

    const expensesQuery = query(collection(db, 'expenses'), where('FamilyID', '==', familyId));
    const unsubExpenses = onSnapshot(expensesQuery, (snapshot) => {
      const items = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setExpenses(items);
    }, (err) => console.warn('Expenses listener error:', err));

    const childBudgetsQuery = query(
      collection(db, 'child_budgets'), 
      where('familyId', '==', familyId),
      where('isPublic', '==', true)
    );
    const unsubChildBudgets = onSnapshot(childBudgetsQuery, (snapshot) => {
      const items = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setPublicChildBudgets(items);
    }, (err) => console.warn('Child budgets error:', err));

    return () => {
      unsubExpenses();
      unsubChildBudgets();
    };
  }, [familyId]);

  // 4. Real-time Family Members Listener (Query both field names and accurately merge current user)
  useEffect(() => {
    if (!familyId || !currentUser) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('familyId', '==', familyId));
    const q2 = query(usersRef, where('FamilyID', '==', familyId));

    const handleDocs = (docs) => {
      const memberMap = new Map();

      // Ensure current user is always included with accurate details
      memberMap.set(currentUser.uid || 'current', {
        id: currentUser.uid || 'current',
        fullName: currentUser.fullName || 'You',
        role: currentUser.role || 'Admin',
        isOnline: true,
        isCurrentUser: true,
      });

      docs.forEach((d) => {
        const data = d.data();
        memberMap.set(d.id, {
          id: d.id,
          fullName: data.fullName || data.displayName || data.email?.split('@')[0] || 'Member',
          role: data.role || 'Member',
          isOnline: true,
          isCurrentUser: d.id === currentUser.uid,
        });
      });

      setFamilyMembers(Array.from(memberMap.values()));
    };

    const unsub1 = onSnapshot(q1, (snapshot) => {
      handleDocs(snapshot.docs);
    }, () => {
      // Fallback: keep current user visible
      setFamilyMembers([{
        id: currentUser.uid || 'current',
        fullName: currentUser.fullName || 'You',
        role: currentUser.role || 'Admin',
        isOnline: true,
        isCurrentUser: true,
      }]);
    });

    const unsub2 = onSnapshot(q2, (snapshot) => {
      handleDocs(snapshot.docs);
    }, () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [familyId, currentUser]);

  // Quick Chore Status Advancement
  const handleToggleChore = async (chore) => {
    const isCompleted = chore.status === 'Completed';
    const nextStatus = isCompleted ? 'Pending' : 'Completed';

    try {
      await updateDoc(doc(db, 'chores', chore.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      if (nextStatus === 'Completed') {
        triggerChoreCelebration();
        showSuccess(`Chore "${chore.title}" finished! +${chore.points || 10} PTS 🎉`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase();
  };

  // Budget calculations
  const totalCoreExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalChildPocketMoney = publicChildBudgets.reduce((sum, b) => sum + (Number(b.pocketMoneyBalance) || 0), 0);
  const grandTotalSpent = showPublicSubBudgets ? totalCoreExpenses + totalChildPocketMoney : totalCoreExpenses;
  const monthlyCap = 25000;
  const budgetRatio = Math.min(100, Math.round((grandTotalSpent / monthlyCap) * 100));

  if (loading) {
    return (
      <div style={styles.pageContainer}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
          <div className="skeleton-shimmer" style={{ width: '180px', height: '24px' }} />
          <div className="skeleton-shimmer" style={{ width: '320px', height: '36px' }} />
        </div>
        <div style={styles.dashboardGrid}>
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} style={styles.card}>
              <div className="skeleton-shimmer" style={{ width: '50%', height: '24px', marginBottom: '14px' }} />
              <div className="skeleton-shimmer" style={{ width: '90%', height: '60px' }} />
            </div>
          ))}
        </div>
import { 
  CheckCircle2, 
  Clock, 
  Calendar as CalendarIcon, 
  DollarSign, 
  Utensils, 
  MapPin, 
  ShieldAlert, 
  PlusCircle, 
  LogOut, 
  UserCheck, 
  TrendingUp, 
  ChevronRight 
} from 'lucide-react';
import { auth, db } from '../firebase/firebaseConfig';
import { signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export default function Dashboard() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // User Profile Loader with Admin Fallback
  useEffect(() => {
  const fetchUserProfile = async () => {
    const isBypass = sessionStorage.getItem('admin_bypass') === 'true';
    const user = auth.currentUser;

    if (isBypass || user?.email === 'admin@homehub.com') {
      setCurrentUser({
        fullName: 'System Administrator',
        role: 'Parent / Admin',
        familyId: 'FAM-DEFAULT'
      });
      setLoading(false);
      return;
    }

    if (user) {
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          setCurrentUser(userDoc.data());
        } else {
          setCurrentUser({ fullName: 'Household Member', role: 'Member', familyId: 'FAM-DEFAULT' });
        }
      } catch (err) {
        console.warn('Firestore fetch failed, using fallback:', err);
        setCurrentUser({ fullName: 'System Administrator', role: 'Admin', familyId: 'FAM-DEFAULT' });
      }
    } else {
      // If neither is present, redirect to login
      navigate('/login');
    }
    setLoading(false);
  };

  fetchUserProfile();
}, [navigate]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.log('Signed out locally');
    }
    navigate('/login');
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.spinner}></div>
        <p style={{ marginTop: '1rem', color: '#757575' }}>Loading Household Hub...</p>
      </div>
    );
  }

  return (
    <div style={styles.pageContainer}>
      {/* Animated Splash Transition on first dashboard load */}
      <SplashTransition
        isVisible={showSplash}
        onComplete={() => {
          sessionStorage.setItem('homehub_has_seen_splash', 'true');
          setShowSplash(false);
        }}
      />

      {/* Header Bar */}
      <div style={styles.header}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <span style={styles.badge}>Live Family Hub</span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Invite Code: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{familyId}</strong>
            </span>
          </div>
          <h1 style={styles.title}>Welcome back, {currentUser?.fullName?.split(' ')[0] || 'Friend'}! 👋</h1>
          <p style={styles.subtitle}>
            Overview of pending chores, family budget, active members, and shared agenda.
          </p>
        </div>

        <button onClick={() => navigate('/profile')} style={styles.profileBtn}>
          <div style={styles.avatarCircle}>
            {getInitials(currentUser?.fullName)}
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
              {currentUser?.fullName || 'Profile'}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
              {currentUser?.role || 'Member'}
            </div>
          </div>
        </button>
      </div>

      {/* 5-Container Responsive Grid Layout */}
      <div style={styles.dashboardGrid}>
        
        {/* CONTAINER 1: CHORES CONTAINER */}
        <motion.div whileHover={{ y: -2 }} style={{ ...styles.card, gridColumn: 'span 1' }}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={Sparkles} color="var(--color-primary, #2E7D32)" bgColor="rgba(46, 125, 50, 0.12)" size={20} containerSize={38} pulse={true} />
              <div>
                <h2 style={styles.cardTitle}>Household Chores</h2>
                <span style={styles.cardSubtitle}>
                  {chores.filter(c => c.status !== 'Completed').length} active tasks
                </span>
              </div>
      {/* Top Header */}
      <header style={styles.header}>
        <div>
          <div style={styles.badge}>Household Dashboard</div>
          <h1 style={styles.title}>Welcome back, {currentUser?.fullName || 'Parent'}! 👋</h1>
          <p style={styles.subtitle}>
            Role: <strong>{currentUser?.role || 'Admin'}</strong> | Family Code: <strong>{currentUser?.familyId || 'FAM-DEFAULT'}</strong>
          </p>
        </div>
        <button onClick={handleLogout} style={styles.logoutButton}>
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </header>

      {/* Quick Action Navigation Bar */}
      <section style={styles.quickActionBar}>
        <button onClick={() => navigate('/chores')} style={{ ...styles.actionBtn, backgroundColor: '#2E7D32' }}>
          <PlusCircle size={18} /> Assign Chore
        </button>
        <button onClick={() => navigate('/budget')} style={{ ...styles.actionBtn, backgroundColor: '#FB8C00' }}>
          <DollarSign size={18} /> Log Expense
        </button>
        <button onClick={() => navigate('/calendar')} style={{ ...styles.actionBtn, backgroundColor: '#42A5F5' }}>
          <CalendarIcon size={18} /> Schedule Event
        </button>
        <button onClick={() => navigate('/location')} style={{ ...styles.actionBtn, backgroundColor: '#5C6BC0' }}>
          <MapPin size={18} /> Member Check-In
        </button>
      </section>

      {/* Grid Dashboard Modules */}
      <div style={styles.dashboardGrid}>
        
        {/* Module 1: Chores & Tasks (Lesedi) */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 color="#2E7D32" size={20} />
              <h2 style={styles.cardTitle}>Today's Chores</h2>
            </div>
            <button onClick={() => navigate('/chores')} style={styles.linkBtn}>
              View All <ChevronRight size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
            {chores.length === 0 ? (
              <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-secondary, #757575)' }}>
                <CheckCircle2 size={32} color="var(--color-primary, #2E7D32)" style={{ opacity: 0.6, marginBottom: '6px' }} />
                <p style={{ margin: 0, fontSize: '13px' }}>All chores completed! Tap the + FAB to add new chores.</p>
              </div>
            ) : (
              chores.slice(0, 4).map((chore) => {
                const isDone = chore.status === 'Completed';
                return (
                  <div
                    key={chore.id}
                    onClick={() => handleToggleChore(chore)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: '12px',
                      backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                      border: '1px solid var(--border-color, #E2E8F0)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <button
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          color: isDone ? 'var(--color-primary, #2E7D32)' : 'var(--text-secondary, #757575)',
                        }}
                      >
                        {isDone ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                      </button>
                      <div>
                        <div
                          style={{
                            fontSize: '13px',
                            fontWeight: 600,
                            color: isDone ? 'var(--text-secondary, #757575)' : 'var(--text-primary, #212121)',
                            textDecoration: isDone ? 'line-through' : 'none',
                          }}
                        >
                          {chore.title}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                          Assigned to: {chore.assignedTo || 'Anyone'}
                        </div>
                      </div>
                    </div>

                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '12px',
                        backgroundColor: isDone ? 'rgba(46, 125, 50, 0.12)' : 'rgba(251, 140, 0, 0.12)',
                        color: isDone ? 'var(--color-primary, #2E7D32)' : 'var(--color-accent, #FB8C00)',
                      }}
                    >
                      +{chore.points || 10} pts
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </motion.div>

        {/* CONTAINER 2: BUDGET CONTAINER WITH DONUT CHART */}
        <motion.div whileHover={{ y: -2 }} style={{ ...styles.card, gridColumn: 'span 1' }}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={DollarSign} color="var(--color-accent, #FB8C00)" bgColor="rgba(251, 140, 0, 0.12)" size={20} containerSize={38} />
              <div>
                <h2 style={styles.cardTitle}>Budget Breakdown</h2>
                <span style={styles.cardSubtitle}>R {grandTotalSpent.toLocaleString()} of R {monthlyCap.toLocaleString()}</span>
              </div>
            </div>
            <button onClick={() => navigate('/budget')} style={styles.linkBtn}>
              Full Ledger <ChevronRight size={14} />
            </button>
          </div>

          {/* Interactive Lightweight SVG Donut Chart */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px', marginTop: '12px' }}>
            <div style={{ position: 'relative', width: '100px', height: '100px', flexShrink: 0 }}>
              <svg width="100" height="100" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
                {/* Background Track */}
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="transparent"
                  stroke="var(--border-color, #E2E8F0)"
                  strokeWidth="12"
                />
                {/* Primary Allocation Progress Arc */}
                <motion.circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="transparent"
                  stroke={budgetRatio > 90 ? '#FB8C00' : 'var(--color-primary, #2E7D32)'}
                  strokeWidth="12"
                  strokeDasharray="238.76"
                  initial={{ strokeDashoffset: 238.76 }}
                  animate={{ strokeDashoffset: 238.76 - (238.76 * budgetRatio) / 100 }}
                  transition={{ duration: 1.2, ease: 'easeOut' }}
                  strokeLinecap="round"
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
                  {budgetRatio}%
                </span>
                <span style={{ fontSize: '9px', fontWeight: 600, color: 'var(--text-secondary, #757575)' }}>
                  used
                </span>
              </div>
            </div>

            {/* Category Chips / Legend */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: 'var(--text-secondary, #757575)' }}>Household Core</span>
                <strong style={{ color: 'var(--text-primary, #212121)' }}>R {totalCoreExpenses.toFixed(0)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: 'var(--text-secondary, #757575)' }}>Public Sub-Budgets</span>
                <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>R {totalChildPocketMoney.toFixed(0)}</strong>
              </div>

              {/* Toggle to preview public sub-budgets */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '11px',
                  color: 'var(--text-secondary, #757575)',
                  cursor: 'pointer',
                  marginTop: '4px',
                }}
              >
                <input
                  type="checkbox"
                  checked={showPublicSubBudgets}
                  onChange={(e) => setShowPublicSubBudgets(e.target.checked)}
                  style={{ width: '13px', height: '13px', accentColor: 'var(--color-primary, #2E7D32)' }}
                />
                <span>Include public child allocations</span>
              </label>
            </div>
          </div>
        </motion.div>

        {/* CONTAINER 3: FAMILY MEMBERS & ONLINE STATUS */}
        <motion.div whileHover={{ y: -2 }} style={{ ...styles.card, gridColumn: 'span 1' }}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={Users} color="var(--color-secondary, #42A5F5)" bgColor="rgba(66, 165, 245, 0.12)" size={20} containerSize={38} />
              <div>
                <h2 style={styles.cardTitle}>Family Members</h2>
                <span style={styles.cardSubtitle}>
                  {familyMembers.length} {familyMembers.length === 1 ? 'member' : 'members'} in household
                </span>
              </div>
            </div>
            <button onClick={() => navigate('/profile')} style={styles.linkBtn}>
              Settings <ChevronRight size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
            {familyMembers.map((member) => (
              <div
                key={member.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ position: 'relative' }}>
                    <div
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        backgroundColor: member.role === 'Child' ? '#38BDF8' : '#2E7D32',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '11px',
                      }}
                    >
                      {getInitials(member.fullName || 'FM')}
                    </div>
                    {/* Live Online Indicator Dot */}
                    <span
                      style={{
                        position: 'absolute',
                        bottom: '-1px',
                        right: '-1px',
                        width: '9px',
                        height: '9px',
                        borderRadius: '50%',
                        backgroundColor: '#4ADE80',
                        border: '2px solid var(--bg-surface, #FFFFFF)',
                      }}
                    />
                  </div>

                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                      {member.fullName} {member.isCurrentUser ? '(You)' : ''}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                      {member.role === 'Child' ? 'Child Member' : member.role || 'Member'}
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '10px',
                    backgroundColor: member.role === 'Admin' ? 'rgba(46, 125, 50, 0.12)' : 'rgba(66, 165, 245, 0.12)',
                    color: member.role === 'Admin' ? 'var(--color-primary, #2E7D32)' : 'var(--color-secondary, #42A5F5)',
                  }}
                >
                  {member.role || 'Member'}
                </span>
              </div>
            ))}

            {familyMembers.length <= 1 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(66, 165, 245, 0.08)',
                  border: '1px dashed var(--color-secondary, #42A5F5)',
                  fontSize: '12px',
                  color: 'var(--text-secondary, #757575)',
                  marginTop: '4px',
                }}
              >
                <UserPlus size={16} color="var(--color-secondary, #42A5F5)" />
                <span>Share invite code <strong>{familyId}</strong> to add family members!</span>
              </div>
            )}
          </div>
        </motion.div>

        {/* CONTAINER 4: CALENDAR MINI-CONTAINER (COMPACT) */}
        <motion.div whileHover={{ y: -2 }} style={{ ...styles.card, gridColumn: 'span 1' }}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={CalendarIcon} color="#EC4899" bgColor="rgba(236, 72, 153, 0.12)" size={20} containerSize={38} />
              <div>
                <h2 style={styles.cardTitle}>Upcoming Agenda</h2>
                <span style={styles.cardSubtitle}>Today & Tomorrow</span>
              </div>
            </div>
            <button onClick={() => navigate('/calendar')} style={styles.linkBtn}>
              Full Schedule <ChevronRight size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
            {upcomingEvents.map((evt) => (
              <div
                key={evt.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      width: '6px',
                      height: '28px',
                      borderRadius: '3px',
                      backgroundColor: evt.color,
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                      {evt.title}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                      {evt.dateLabel}
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: evt.color,
                    backgroundColor: `${evt.color}15`,
                    padding: '2px 6px',
                    borderRadius: '6px',
                  }}
                >
                  {evt.tag}
                </span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* CONTAINER 5: LOCATION MINI-CONTAINER (COMPACT) */}
        <motion.div whileHover={{ y: -2 }} style={{ ...styles.card, gridColumn: 'span 1' }}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={MapPin} color="#8B5CF6" bgColor="rgba(139, 92, 246, 0.12)" size={20} containerSize={38} pulse={true} />
              <div>
                <h2 style={styles.cardTitle}>Live Location Preview</h2>
                <span style={styles.cardSubtitle}>{familyMembers.length} active on radar</span>
              </div>
            </div>
            <button onClick={() => navigate('/location')} style={styles.linkBtn}>
              Live Map <ChevronRight size={14} />
            </button>
          </div>

          <div
            onClick={() => navigate('/location')}
            style={{
              position: 'relative',
              borderRadius: '14px',
              height: '110px',
              backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
              border: '1px solid var(--border-color, #E2E8F0)',
              overflow: 'hidden',
              cursor: 'pointer',
              marginTop: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundImage: 'radial-gradient(var(--border-color, #E2E8F0) 1px, transparent 1px)',
              backgroundSize: '16px 16px',
            }}
          >
            {/* Pulsing Radar Wave Visualizer */}
            <motion.div
              animate={{ scale: [1, 2, 1], opacity: [0.6, 0, 0.6] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                backgroundColor: 'rgba(46, 125, 50, 0.25)',
              }}
            />

            <div
              style={{
                zIndex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                backgroundColor: 'var(--dock-bg, rgba(255, 255, 255, 0.9))',
                padding: '6px 14px',
                borderRadius: '20px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: 'var(--color-primary, #2E7D32)' }}>
                <Compass size={14} /> Home Perimeter Secured
              </div>
              <span style={{ fontSize: '10px', color: 'var(--text-secondary, #757575)' }}>
                Tap for real-time Leaflet family radar
              </span>
            </div>
          </div>
        </motion.div>
          <div style={styles.progressContainer}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
              <span>Completion Rate</span>
              <strong>67%</strong>
            </div>
            <div style={styles.progressBarTrack}>
              <div style={{ ...styles.progressBarFill, width: '67%', backgroundColor: '#2E7D32' }} />
            </div>
          </div>
          <ul style={styles.list}>
            <li style={styles.listItem}>
              <div>
                <strong>Empty Dishwasher</strong>
                <p style={styles.subText}>Assigned to: Lesedi</p>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#E8F5E9', color: '#2E7D32' }}>Done</span>
            </li>
            <li style={styles.listItem}>
              <div>
                <strong>Take Out Recycling</strong>
                <p style={styles.subText}>Assigned to: Thabang</p>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#FFF3E0', color: '#FB8C00' }}>Pending</span>
            </li>
          </ul>
        </div>

        {/* Module 2: Budget & Finances (Khwezi) */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <DollarSign color="#FB8C00" size={20} />
              <h2 style={styles.cardTitle}>Monthly Budget</h2>
            </div>
            <button onClick={() => navigate('/budget')} style={styles.linkBtn}>
              Ledger <ChevronRight size={14} />
            </button>
          </div>
          <div style={styles.metricRow}>
            <div>
              <p style={styles.subText}>Spent this month</p>
              <h3 style={styles.metricText}>R 8,450</h3>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={styles.subText}>Limit</p>
              <h4 style={{ color: '#757575', fontSize: '15px' }}>R 12,000</h4>
            </div>
          </div>
          <div style={styles.progressBarTrack}>
            <div style={{ ...styles.progressBarFill, width: '70%', backgroundColor: '#FB8C00' }} />
          </div>
          <p style={{ ...styles.subText, marginTop: '10px' }}>
            <TrendingUp size={14} style={{ display: 'inline', marginRight: '4px' }} />
            R 3,550 remaining until next pay cycle.
          </p>
        </div>

        {/* Module 3: Calendar & Meal Prep (Thabang) */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CalendarIcon color="#42A5F5" size={20} />
              <h2 style={styles.cardTitle}>Upcoming Events & Meals</h2>
            </div>
            <button onClick={() => navigate('/calendar')} style={styles.linkBtn}>
              Planner <ChevronRight size={14} />
            </button>
          </div>
          <div style={{ marginBottom: '12px', padding: '10px', backgroundColor: '#F0F9FF', borderRadius: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#0284C7', fontSize: '13px', fontWeight: '600' }}>
              <Utensils size={15} /> Tonight's Dinner
            </div>
            <p style={{ fontSize: '14px', marginTop: '4px', color: '#212121' }}>Grilled Chicken Pasta & Garden Salad</p>
          </div>
          <ul style={styles.list}>
            <li style={styles.listItem}>
              <div>
                <strong>Soccer Practice</strong>
                <p style={styles.subText}>Tomorrow at 16:00</p>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#E0F2FE', color: '#0284C7' }}>Sports</span>
            </li>
          </ul>
        </div>

        {/* Module 4: Location Check-ins & Health (Lee) */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MapPin color="#5C6BC0" size={20} />
              <h2 style={styles.cardTitle}>Family Safety Status</h2>
            </div>
            <button onClick={() => navigate('/location')} style={styles.linkBtn}>
              Map View <ChevronRight size={14} />
            </button>
          </div>
          <ul style={styles.list}>
            <li style={styles.listItem}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <UserCheck size={16} color="#2E7D32" />
                <div>
                  <strong>Lee</strong>
                  <p style={styles.subText}>Checked in: Home (10 mins ago)</p>
                </div>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#E8F5E9', color: '#2E7D32' }}>Safe</span>
            </li>
            <li style={styles.listItem}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={16} color="#757575" />
                <div>
                  <strong>Khwezi</strong>
                  <p style={styles.subText}>In Transit - School Campus</p>
                </div>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#F5F5F5', color: '#757575' }}>Active</span>
            </li>
          </ul>
        </div>

      </div>
    </div>
  );
}

const styles = {
  pageContainer: {
    padding: '24px 16px',
    maxWidth: '1200px',
    margin: '0 auto',
    width: '100%',
    boxSizing: 'border-box',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    backgroundColor: 'transparent',
    padding: '2rem',
    maxWidth: '1200px',
    margin: '0 auto',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    backgroundColor: '#FAFAFA',
    minHeight: '100vh',
  },
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
  },
  spinner: {
    width: '36px',
    height: '36px',
    border: '4px solid #E0E0E0',
    borderTop: '4px solid #2E7D32',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '16px',
  },
  title: { fontSize: '24px', fontWeight: 800, color: 'var(--text-primary, #212121)', margin: '0 0 4px 0' },
  subtitle: { fontSize: '13px', color: 'var(--text-secondary, #757575)', margin: 0 },
  badge: {
    display: 'inline-block',
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase',
    color: 'var(--color-primary, #2E7D32)',
    backgroundColor: 'rgba(46, 125, 50, 0.12)',
    padding: '3px 8px',
    borderRadius: '6px',
  },
  profileBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    padding: '6px 14px',
    borderRadius: '24px',
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
  },
  avatarCircle: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '12px',
    marginBottom: '1.5rem',
  },
  badge: {
    display: 'inline-block',
    fontSize: '11px',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#2E7D32',
    backgroundColor: '#E8F5E9',
    padding: '4px 8px',
    borderRadius: '4px',
    marginBottom: '6px',
  },
  title: { fontSize: '26px', color: '#212121', margin: '0 0 4px 0' },
  subtitle: { fontSize: '13px', color: '#757575', margin: 0 },
  logoutButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: '#FFF',
    border: '1px solid #E0E0E0',
    padding: '8px 14px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '13px',
    color: '#D32F2F',
    fontWeight: '600',
  },
  quickActionBar: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
    marginBottom: '2rem',
  },
  actionBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: '#FFFFFF',
    border: 'none',
    padding: '10px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(0,0,0,0.06)',
  },
  dashboardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: '20px',
  },
  card: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '16px',
    padding: '20px',
    border: '1px solid var(--border-color, #E2E8F0)',
    boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
    gap: '1.5rem',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    padding: '1.25rem',
    border: '1px solid #EEEEEE',
    boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '10px',
  },
  cardTitle: {
    fontSize: '15px',
    fontWeight: 700,
    color: 'var(--text-primary, #212121)',
    margin: 0,
  },
  cardSubtitle: {
    fontSize: '11px',
    color: 'var(--text-secondary, #757575)',
  },
  linkBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--color-primary, #2E7D32)',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
    marginBottom: '1rem',
  },
  cardTitle: { fontSize: '16px', fontWeight: '700', color: '#212121', margin: 0 },
  linkBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
    background: 'none',
    border: 'none',
    color: '#2E7D32',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  progressContainer: { marginBottom: '1rem' },
  progressBarTrack: {
    width: '100%',
    height: '6px',
    backgroundColor: '#EEEEEE',
    borderRadius: '3px',
    overflow: 'hidden',
  },
  progressBarFill: { height: '100%', borderRadius: '3px' },
  metricRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: '8px',
  },
  metricText: { fontSize: '22px', fontWeight: '700', color: '#212121', margin: 0 },
  list: { listStyle: 'none', padding: 0, margin: 0 },
  listItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 0',
    borderBottom: '1px solid #F5F5F5',
  },
  subText: { fontSize: '12px', color: '#757575', margin: '2px 0 0 0' },
  pill: {
    fontSize: '11px',
    fontWeight: '700',
    padding: '3px 8px',
    borderRadius: '12px',
  },
};