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
  increment, 
  serverTimestamp 
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { triggerChoreCelebration } from '../utils/celebration';
import SplashTransition from '../components/SplashTransition';
import AnimatedPageIcon from '../components/AnimatedPageIcon';
import ChoreLeaderboard from '../components/ChoreLeaderboard';

export default function Dashboard() {
  const navigate = useNavigate();
  const { userProfile } = useAuth();
  const { showSuccess } = useToast();

  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(() => {
    const hasSeenSplash = sessionStorage.getItem('homehub_has_seen_splash');
    return !hasSeenSplash;
  });

  // Data states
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

  const familyId = userProfile?.familyId || userProfile?.FamilyID || currentUser?.familyId || currentUser?.FamilyID;

  // 1. Fetch User Profile
  useEffect(() => {
    const fetchUserProfile = async () => {
      const user = auth.currentUser;
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            const normalizedFamilyId = data.familyId || data.FamilyID || null;
            setCurrentUser({
              ...data,
              uid: user.uid,
              fullName: data.fullName || user.displayName || 'Family Member',
              role: data.role || 'Member',
              familyId: normalizedFamilyId,
              FamilyID: normalizedFamilyId,
              photoURL: data.photoURL || user.photoURL || null,
            });
          } else {
            setCurrentUser({
              uid: user.uid,
              fullName: user.displayName || 'Family Member',
              role: 'Member',
              familyId: null,
              FamilyID: null,
              photoURL: user.photoURL || null,
            });
          }
        } catch (err) {
          console.warn('Dashboard profile fallback applied:', err);
          setCurrentUser({
            uid: user.uid,
            fullName: user.displayName || 'Family Member',
            role: 'Member',
            familyId: null,
            FamilyID: null,
            photoURL: user.photoURL || null,
          });
        }
      } else {
        navigate('/login');
      }
      setLoading(false);
    };

    fetchUserProfile();
  }, [navigate]);

  // 2. Real-time Chores Listener
  useEffect(() => {
    if (!familyId) return;

    const choresRef = collection(db, 'chores');
    const q1 = query(choresRef, where('familyId', '==', familyId));
    const q2 = query(choresRef, where('FamilyID', '==', familyId));

    const handleSnapshot = (snapshot) => {
      const choreMap = new Map();
      snapshot.docs.forEach((docSnap) => {
        choreMap.set(docSnap.id, { id: docSnap.id, ...docSnap.data() });
      });
      return choreMap;
    };

    let map1 = new Map();
    let map2 = new Map();

    const merge = () => {
      const merged = new Map([...map1, ...map2]);
      setChores(Array.from(merged.values()));
    };

    const unsub1 = onSnapshot(q1, (snapshot) => {
      map1 = handleSnapshot(snapshot);
      merge();
    }, (err) => console.warn('Chores listener error (familyId):', err));

    const unsub2 = onSnapshot(q2, (snapshot) => {
      map2 = handleSnapshot(snapshot);
      merge();
    }, () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [familyId]);

  // 3. Real-time Expenses & Public Child Budgets Listener
  useEffect(() => {
    if (!familyId) return;

    const expensesQuery1 = query(collection(db, 'expenses'), where('FamilyID', '==', familyId));
    const expensesQuery2 = query(collection(db, 'expenses'), where('familyId', '==', familyId));

    const handleExpenseDocs = (snap) => {
      const map = new Map();
      snap.docs.forEach((d) => map.set(d.id, { id: d.id, ...d.data() }));
      return map;
    };

    let emap1 = new Map();
    let emap2 = new Map();

    const mergeExpenses = () => {
      setExpenses(Array.from(new Map([...emap1, ...emap2]).values()));
    };

    const unsubE1 = onSnapshot(expensesQuery1, (snap) => {
      emap1 = handleExpenseDocs(snap);
      mergeExpenses();
    }, () => {});

    const unsubE2 = onSnapshot(expensesQuery2, (snap) => {
      emap2 = handleExpenseDocs(snap);
      mergeExpenses();
    }, () => {});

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
      unsubE1();
      unsubE2();
      unsubChildBudgets();
    };
  }, [familyId]);

  // 4. Real-time Family Members Listener
  useEffect(() => {
    if (!familyId || !currentUser) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('familyId', '==', familyId));
    const q2 = query(usersRef, where('FamilyID', '==', familyId));

    const handleDocs = (docs) => {
      const memberMap = new Map();

      // Ensure current user is included
      memberMap.set(currentUser.uid || 'current', {
        id: currentUser.uid || 'current',
        fullName: currentUser.fullName || 'You',
        role: currentUser.role || 'Member',
        photoURL: currentUser.photoURL || null,
        isOnline: true,
        isCurrentUser: true,
      });

      docs.forEach((d) => {
        const data = d.data();
        memberMap.set(d.id, {
          id: d.id,
          fullName: data.fullName || data.displayName || data.email?.split('@')[0] || 'Member',
          role: data.role || 'Member',
          photoURL: data.photoURL || null,
          isOnline: true,
          isCurrentUser: d.id === currentUser.uid,
        });
      });

      setFamilyMembers(Array.from(memberMap.values()));
    };

    const unsub1 = onSnapshot(q1, (snapshot) => {
      handleDocs(snapshot.docs);
    }, () => {
      setFamilyMembers([{
        id: currentUser.uid || 'current',
        fullName: currentUser.fullName || 'You',
        role: currentUser.role || 'Member',
        photoURL: currentUser.photoURL || null,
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

  // Quick Chore Status Advancement with atomic points crediting
  const handleToggleChore = async (chore) => {
    const isCompleted = chore.status === 'Completed';
    const nextStatus = isCompleted ? 'Pending' : 'Completed';
    const user = auth.currentUser;

    try {
      if (nextStatus === 'Completed') {
        const pointsToAdd = Number(chore.points) || 10;

        await updateDoc(doc(db, 'chores', chore.id), {
          status: 'Completed',
          completedBy: user?.uid || '',
          completedByName: userProfile?.fullName || user?.displayName || 'Family Member',
          completedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (user) {
          await updateDoc(doc(db, 'users', user.uid), {
            points: increment(pointsToAdd),
            rewardPoints: increment(pointsToAdd),
            completedChoresCount: increment(1),
            streak: increment(1),
            updatedAt: serverTimestamp(),
          });
        }

        triggerChoreCelebration();
        showSuccess(`Chore "${chore.title}" finished! +${pointsToAdd} PTS 🎉`);
      } else {
        await updateDoc(doc(db, 'chores', chore.id), {
          status: 'Pending',
          updatedAt: serverTimestamp(),
        });
        showSuccess(`Chore moved back to Pending.`);
      }
    } catch (err) {
      console.error('Chore advancement error:', err);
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
      </div>
    );
  }

  const activePhoto = userProfile?.photoURL || currentUser?.photoURL;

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
              Invite Code: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{familyId || 'Not Joined'}</strong>
            </span>
          </div>
          <h1 style={styles.title}>Welcome back, {currentUser?.fullName?.split(' ')[0] || 'Friend'}! 👋</h1>
          <p style={styles.subtitle}>
            Overview of pending chores, family budget, active members, leaderboard, and shared agenda.
          </p>
        </div>

        <button onClick={() => navigate('/profile')} style={styles.profileBtn}>
          <div style={styles.avatarCircle}>
            {activePhoto ? (
              <img
                src={activePhoto}
                alt={currentUser?.fullName || 'User'}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              getInitials(currentUser?.fullName)
            )}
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

      {/* Dedicated Chore Leaderboard Widget Section */}
      <div style={{ marginBottom: '24px' }}>
        <ChoreLeaderboard familyId={familyId} isWidget={true} />
      </div>

      {/* 5-Container Responsive Grid Layout */}
      <div style={styles.dashboardGrid}>
        
        {/* CONTAINER 1: CHORES CONTAINER */}
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={Sparkles} color="var(--color-primary, #2E7D32)" bgColor="rgba(46, 125, 50, 0.12)" size={20} containerSize={38} pulse={true} />
              <div>
                <h2 style={styles.cardTitle}>Household Chores</h2>
                <span style={styles.cardSubtitle}>
                  {chores.filter(c => c.status !== 'Completed').length} active tasks
                </span>
              </div>
            </div>
            <button onClick={() => navigate('/chores')} style={styles.linkBtn}>
              View All <ChevronRight size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
            {chores.length === 0 ? (
              <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-secondary, #757575)' }}>
                <CheckCircle2 size={32} color="var(--color-primary, #2E7D32)" style={{ opacity: 0.6, marginBottom: '6px' }} />
                <p style={{ margin: 0, fontSize: '13px' }}>All chores completed! Great teamwork.</p>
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
                        type="button"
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
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '18px', marginTop: '12px' }}>
            <div style={{ position: 'relative', width: '100px', height: '100px', flexShrink: 0 }}>
              <svg width="100" height="100" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="transparent"
                  stroke="var(--border-color, #E2E8F0)"
                  strokeWidth="12"
                />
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

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: 'var(--text-secondary, #757575)' }}>Household Core</span>
                <strong style={{ color: 'var(--text-primary, #212121)' }}>R {totalCoreExpenses.toFixed(0)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: 'var(--text-secondary, #757575)' }}>Public Sub-Budgets</span>
                <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>R {totalChildPocketMoney.toFixed(0)}</strong>
              </div>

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
                <span>Include child allocations</span>
              </label>
            </div>
          </div>
        </motion.div>

        {/* CONTAINER 3: FAMILY MEMBERS & ONLINE STATUS */}
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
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
                        backgroundColor: member.role === 'Admin' ? 'var(--color-primary, #2E7D32)' : '#0284C7',
                        color: '#FFFFFF',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '11px',
                        overflow: 'hidden',
                      }}
                    >
                      {member.photoURL ? (
                        <img src={member.photoURL} alt={member.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        getInitials(member.fullName || 'FM')
                      )}
                    </div>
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
                      {member.role || 'Member'}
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

        {/* CONTAINER 4: CALENDAR MINI-CONTAINER */}
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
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

        {/* CONTAINER 5: LOCATION MINI-CONTAINER */}
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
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
    fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    backgroundColor: 'transparent',
    minHeight: '100%',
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
    width: '34px',
    height: '34px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '12px',
    overflow: 'hidden',
  },
  dashboardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: '16px',
  },
  card: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '16px',
    padding: '18px',
    border: '1px solid var(--border-color, #E2E8F0)',
    boxShadow: '0 4px 18px rgba(0,0,0,0.03)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: '15px',
    fontWeight: 700,
    color: 'var(--text-primary, #212121)',
    margin: 0,
  },
  cardSubtitle: {
    fontSize: '11.5px',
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
    gap: '4px',
    padding: 0,
  },
};
