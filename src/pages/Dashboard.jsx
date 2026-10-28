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
  HeartPulse,
  Pill,
  AlertTriangle,
  Coins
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
  const { userProfile, refreshProfile } = useAuth();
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
  const [healthRecords, setHealthRecords] = useState([]);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [memberRedemptions, setMemberRedemptions] = useState([]);
  const [upcomingEvents] = useState([
    { id: 'e1', title: 'Pediatric Checkup', dateLabel: 'Today, 14:30', tag: 'urgent', color: '#FB8C00' },
    { id: 'e2', title: 'Soccer Practice', dateLabel: 'Today, 17:00', tag: 'info', color: '#42A5F5' },
    { id: 'e3', title: 'Family Dinner Out', dateLabel: 'Tomorrow, 19:00', tag: 'success', color: '#2E7D32' },
  ]);

  const familyId = userProfile?.familyId || userProfile?.FamilyID || currentUser?.familyId || currentUser?.FamilyID;
  const isAdmin = userProfile?.role === 'Admin' || userProfile?.role === 'Parent' || currentUser?.role === 'Admin';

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
              rewardPoints: Number(data.rewardPoints ?? data.points ?? 0),
            });
          } else {
            setCurrentUser({
              uid: user.uid,
              fullName: user.displayName || 'Family Member',
              role: 'Member',
              familyId: null,
              FamilyID: null,
              photoURL: user.photoURL || null,
              rewardPoints: 0,
            });
          }
        } catch (err) {
          console.warn('Dashboard profile fallback applied:', err);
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
    }, () => {});

    const unsub2 = onSnapshot(q2, (snapshot) => {
      map2 = handleSnapshot(snapshot);
      merge();
    }, () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [familyId]);

  // 3. Real-time Health Records Listener (Requirement 4)
  useEffect(() => {
    if (!familyId) return;

    const healthRef = collection(db, 'healthRecords');
    const q1 = query(healthRef, where('familyId', '==', familyId));
    const q2 = query(healthRef, where('FamilyID', '==', familyId));

    const handleHealthDocs = (snap) => {
      const map = new Map();
      snap.docs.forEach((d) => map.set(d.id, { id: d.id, ...d.data() }));
      return map;
    };

    let hmap1 = new Map();
    let hmap2 = new Map();

    const mergeHealth = () => {
      const merged = new Map([...hmap1, ...hmap2]);
      const list = Array.from(merged.values());
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setHealthRecords(list);
    };

    const unsubH1 = onSnapshot(q1, (snap) => {
      hmap1 = handleHealthDocs(snap);
      mergeHealth();
    }, () => {});

    const unsubH2 = onSnapshot(q2, (snap) => {
      hmap2 = handleHealthDocs(snap);
      mergeHealth();
    }, () => {});

    return () => {
      unsubH1();
      unsubH2();
    };
  }, [familyId]);

  // 4. Real-time Household Expenses Listener
  useEffect(() => {
    if (!familyId) return;

    const expensesQuery1 = query(collection(db, 'expenses'), where('familyId', '==', familyId));
    const expensesQuery2 = query(collection(db, 'expenses'), where('FamilyID', '==', familyId));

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

    return () => {
      unsubE1();
      unsubE2();
    };
  }, [familyId]);

  // 5. Full Household Members Directory (Requirement 4)
  useEffect(() => {
    if (!familyId || !currentUser) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('familyId', '==', familyId));
    const q2 = query(usersRef, where('FamilyID', '==', familyId));

    const handleDocs = (docs) => {
      const memberMap = new Map();

      // Ensure current user is explicitly in the directory
      memberMap.set(currentUser.uid || 'current', {
        id: currentUser.uid || 'current',
        fullName: currentUser.fullName || 'You',
        role: currentUser.role || 'Member',
        photoURL: currentUser.photoURL || null,
        isOnline: true,
        isCurrentUser: true,
        currentLocation: currentUser.currentLocation || null,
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
          currentLocation: data.currentLocation || null,
        });
      });

      const list = Array.from(memberMap.values());
      // Admins first, then alphabetical
      list.sort((a, b) => {
        if (a.isCurrentUser) return -1;
        if (b.isCurrentUser) return 1;
        if (a.role === 'Admin' && b.role !== 'Admin') return -1;
        if (a.role !== 'Admin' && b.role === 'Admin') return 1;
        return a.fullName.localeCompare(b.fullName);
      });

      setFamilyMembers(list);
    };

    let m1 = new Map();
    let m2 = new Map();

    const mergeMembers = () => {
      const merged = Array.from(new Map([...m1, ...m2]).values());
      handleDocs(merged);
    };

    const unsubM1 = onSnapshot(q1, (snap) => {
      snap.docs.forEach(d => m1.set(d.id, d));
      mergeMembers();
    }, () => {});

    const unsubM2 = onSnapshot(q2, (snap) => {
      snap.docs.forEach(d => m2.set(d.id, d));
      mergeMembers();
    }, () => {});

    return () => {
      unsubM1();
      unsubM2();
    };
  }, [familyId, currentUser]);

  // 6. Member Redemptions (for Member view)
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !familyId || isAdmin) return;

    const redemptionsRef = collection(db, 'pointRedemptions');
    const q = query(
      redemptionsRef,
      where('familyId', '==', familyId),
      where('userId', '==', user.uid)
    );

    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setMemberRedemptions(list);
    }, () => {});

    return () => unsub();
  }, [familyId, isAdmin]);

  // Quick Chore Status Advancement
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
        if (refreshProfile) refreshProfile();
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
  const monthlyCap = 25000;
  const budgetRatio = Math.min(100, Math.round((totalCoreExpenses / monthlyCap) * 100));

  // Member allowance points
  const memberPoints = Number(userProfile?.rewardPoints ?? userProfile?.points ?? currentUser?.rewardPoints ?? 0);
  const cashAllowanceVal = (memberPoints / 100) * 50;

  if (loading) {
    return (
      <div style={styles.pageContainer}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>
          <div className="skeleton-shimmer" style={{ width: '180px', height: '24px' }} />
          <div className="skeleton-shimmer" style={{ width: '320px', height: '36px' }} />
        </div>
        <div style={styles.dashboardGrid}>
          {[1, 2, 3, 4, 5, 6].map((i) => (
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
            Overview of pending chores, family budget, active members, health records, and live radar.
          </p>
        </div>

        <button onClick={() => navigate('/profile')} style={styles.profileBtn} className="touch-target">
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

      {/* 6-Container Responsive Grid Layout */}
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
            <button onClick={() => navigate('/chores')} style={styles.linkBtn} className="touch-target">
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
              chores.slice(0, 3).map((chore) => {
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

        {/* CONTAINER 2: BUDGET & ALLOWANCE CONTAINER (Role-Split) */}
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={DollarSign} color="var(--color-accent, #FB8C00)" bgColor="rgba(251, 140, 0, 0.12)" size={20} containerSize={38} />
              <div>
                <h2 style={styles.cardTitle}>{isAdmin ? 'Budget Breakdown' : 'My Pocket Allowance'}</h2>
                <span style={styles.cardSubtitle}>
                  {isAdmin
                    ? `R ${totalCoreExpenses.toLocaleString()} of R ${monthlyCap.toLocaleString()}`
                    : `${memberPoints} PTS Balance (~R ${cashAllowanceVal.toFixed(2)})`}
                </span>
              </div>
            </div>
            <button onClick={() => navigate('/budget')} style={styles.linkBtn} className="touch-target">
              Full Ledger <ChevronRight size={14} />
            </button>
          </div>

          {isAdmin ? (
            /* Admin Household Donut View */
            <div style={{ display: 'flex', alignItems: 'center', gap: '18px', marginTop: '12px' }}>
              <div style={{ position: 'relative', width: '90px', height: '90px', flexShrink: 0 }}>
                <svg width="90" height="90" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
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
                    transition={{ duration: 1.0, ease: 'easeOut' }}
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
                  <span style={{ color: 'var(--text-secondary, #757575)' }}>Total Spent</span>
                  <strong style={{ color: 'var(--text-primary, #212121)' }}>R {totalCoreExpenses.toFixed(0)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                  <span style={{ color: 'var(--text-secondary, #757575)' }}>Cap Limit</span>
                  <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>R {monthlyCap.toLocaleString()}</strong>
                </div>
              </div>
            </div>
          ) : (
            /* Member Personal Allowance View */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              <div
                style={{
                  padding: '12px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(46, 125, 50, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Coins size={18} color="var(--color-primary, #2E7D32)" />
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>Your Balance</div>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--color-primary, #2E7D32)' }}>
                      {memberPoints} PTS
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => navigate('/chores')}
                  style={{
                    backgroundColor: 'var(--color-primary, #2E7D32)',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Redeem
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', padding: '0 4px' }}>
                <span style={{ color: 'var(--text-secondary, #757575)' }}>Cash Value:</span>
                <strong style={{ color: 'var(--color-accent, #FB8C00)' }}>R {cashAllowanceVal.toFixed(2)}</strong>
              </div>
              {memberRedemptions.length > 0 && (
                <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', padding: '0 4px' }}>
                  {memberRedemptions.length} reward {memberRedemptions.length === 1 ? 'voucher' : 'vouchers'} redeemed
                </div>
              )}
            </div>
          )}
        </motion.div>

        {/* CONTAINER 3: FULL HOUSEHOLD MEMBERS DIRECTORY (Requirement 4) */}
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={Users} color="var(--color-secondary, #42A5F5)" bgColor="rgba(66, 165, 245, 0.12)" size={20} containerSize={38} />
              <div>
                <h2 style={styles.cardTitle}>Household Members</h2>
                <span style={styles.cardSubtitle}>
                  {familyMembers.length} active family accounts
                </span>
              </div>
            </div>
            <button onClick={() => navigate('/profile')} style={styles.linkBtn} className="touch-target">
              Settings <ChevronRight size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
            {familyMembers.slice(0, 4).map((member) => (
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
                    fontSize: '10px',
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
          </div>
        </motion.div>

        {/* CONTAINER 4: HEALTH TRACKING WIDGET (Requirement 4) */}
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={HeartPulse} color="#EF4444" bgColor="rgba(239, 68, 68, 0.12)" size={20} containerSize={38} pulse={true} />
              <div>
                <h2 style={styles.cardTitle}>Family Health Vault</h2>
                <span style={styles.cardSubtitle}>
                  {healthRecords.length} active prescriptions & checkups
                </span>
              </div>
            </div>
            <button onClick={() => navigate('/health')} style={styles.linkBtn} className="touch-target">
              View Health Vault <ChevronRight size={14} />
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
            {healthRecords.length === 0 ? (
              <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-secondary, #757575)' }}>
                <HeartPulse size={30} color="#EF4444" style={{ opacity: 0.5, marginBottom: '6px' }} />
                <p style={{ margin: 0, fontSize: '13px' }}>No active prescriptions or checkups logged.</p>
              </div>
            ) : (
              healthRecords.slice(0, 3).map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => navigate('/health')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {rec.category === 'Medication' ? (
                      <Pill size={16} color="#10B981" />
                    ) : rec.category === 'Allergy' ? (
                      <AlertTriangle size={16} color="#EF4444" />
                    ) : (
                      <HeartPulse size={16} color="#3B82F6" />
                    )}
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                        {rec.title}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                        {rec.member} • {rec.status || rec.category}
                      </div>
                    </div>
                  </div>

                  {rec.date && (
                    <span style={{ fontSize: '10.5px', color: 'var(--text-secondary, #757575)', fontWeight: 600 }}>
                      {rec.date}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </motion.div>

        {/* CONTAINER 5: CALENDAR MINI-CONTAINER */}
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={CalendarIcon} color="#EC4899" bgColor="rgba(236, 72, 153, 0.12)" size={20} containerSize={38} />
              <div>
                <h2 style={styles.cardTitle}>Upcoming Agenda</h2>
                <span style={styles.cardSubtitle}>Today & Tomorrow</span>
              </div>
            </div>
            <button onClick={() => navigate('/calendar')} style={styles.linkBtn} className="touch-target">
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
                  padding: '9px 12px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      width: '6px',
                      height: '26px',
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

        {/* CONTAINER 6: LOCATION RADAR MINI-CONTAINER */}
        <motion.div whileHover={{ y: -2 }} style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <AnimatedPageIcon icon={MapPin} color="#8B5CF6" bgColor="rgba(139, 92, 246, 0.12)" size={20} containerSize={38} pulse={true} />
              <div>
                <h2 style={styles.cardTitle}>Live Location Radar</h2>
                <span style={styles.cardSubtitle}>{familyMembers.length} members on perimeter</span>
              </div>
            </div>
            <button onClick={() => navigate('/location')} style={styles.linkBtn} className="touch-target">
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
                Tap for real-time family radar & Google Maps links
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
    padding: '0',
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
    padding: '6px 12px',
    borderRadius: '12px',
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
  },
  avatarCircle: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '13px',
    overflow: 'hidden',
  },
  dashboardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: '20px',
  },
  card: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '16px',
    padding: '18px 20px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '8px',
  },
  cardTitle: {
    fontSize: '16px',
    fontWeight: 700,
    color: 'var(--text-primary, #212121)',
    margin: 0,
  },
  cardSubtitle: {
    fontSize: '11.5px',
    color: 'var(--text-secondary, #757575)',
  },
  linkBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2px',
    background: 'none',
    border: 'none',
    color: 'var(--color-primary, #2E7D32)',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
    padding: '4px 6px',
  },
};
