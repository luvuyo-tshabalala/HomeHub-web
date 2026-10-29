import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircle2, 
  Circle, 
  Clock, 
  Award, 
  Plus, 
  User, 
  Star, 
  Filter, 
  X, 
  Trash2, 
  CheckCheck,
  Gift,
  Coins,
  CalendarCheck,
  Lock as LockIcon
} from 'lucide-react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  increment, 
  serverTimestamp 
} from 'firebase/firestore';
import { db, auth } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { triggerChoreCelebration } from '../utils/celebration';
import './Chores.css';

export default function Chores() {
  const { currentUser, userProfile, refreshProfile } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();

  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID;
  const isAdmin = userProfile?.role === 'Admin' || userProfile?.role === 'Parent' || currentUser?.role === 'Admin' || currentUser?.role === 'Parent';

  const [chores, setChores] = useState([]);
  const [filterStatus, setFilterStatus] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isRedeemModalOpen, setIsRedeemModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [recentRedemptions, setRecentRedemptions] = useState([]);
  const [lockedTooltipChoreId, setLockedTooltipChoreId] = useState(null);

  // New Chore Form State (Admin Only)
  const [title, setTitle] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [points, setPoints] = useState(10);
  const [dueDate, setDueDate] = useState('');

  // Redemption Form State
  const [redemptionType, setRedemptionType] = useState('cash_allowance'); // 'cash_allowance' | 'chore_pass'
  const [pointsToRedeem, setPointsToRedeem] = useState(100);
  const [redeeming, setRedeeming] = useState(false);

  // Available points
  const userRewardPoints = Number(userProfile?.rewardPoints ?? userProfile?.points ?? 0);

  // Keyboard accessibility: Escape key closes modals
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isModalOpen) setIsModalOpen(false);
        if (isRedeemModalOpen) setIsRedeemModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, isRedeemModalOpen]);

  // Real-time Firestore sync with multi-tenant FamilyID/familyId isolation
  useEffect(() => {
    if (!activeFamilyId) return;

    const choresRef = collection(db, 'chores');
    const q1 = query(choresRef, where('familyId', '==', activeFamilyId));
    const q2 = query(choresRef, where('FamilyID', '==', activeFamilyId));

    const handleSnapshot = (snapshot) => {
      const choreMap = new Map();
      snapshot.docs.forEach((docSnap) => {
        choreMap.set(docSnap.id, {
          id: docSnap.id,
          ...docSnap.data(),
        });
      });
      return choreMap;
    };

    let map1 = new Map();
    let map2 = new Map();

    const mergeAndSet = () => {
      const merged = new Map([...map1, ...map2]);
      const list = Array.from(merged.values());
      list.sort((a, b) => {
        if (a.status === 'Completed' && b.status !== 'Completed') return 1;
        if (a.status !== 'Completed' && b.status === 'Completed') return -1;
        return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      });
      setChores(list);
    };

    const unsub1 = onSnapshot(
      q1,
      (snap) => {
        map1 = handleSnapshot(snap);
        mergeAndSet();
      },
      (error) => {
        console.error('Error fetching chores (familyId):', error);
      }
    );

    const unsub2 = onSnapshot(
      q2,
      (snap) => {
        map2 = handleSnapshot(snap);
        mergeAndSet();
      },
      (error) => {
        console.warn('Error fetching chores (FamilyID):', error);
      }
    );

    return () => {
      unsub1();
      unsub2();
    };
  }, [activeFamilyId]);

  // Real-time listener for current user's recent reward redemptions
  useEffect(() => {
    const user = auth.currentUser;
    if (!user || !activeFamilyId) return;

    const redemptionsRef = collection(db, 'pointRedemptions');
    const q = query(
      redemptionsRef,
      where('userId', '==', user.uid),
      where('familyId', '==', activeFamilyId)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setRecentRedemptions(list);
      },
      (err) => console.warn('Redemptions listener error:', err)
    );

    return () => unsubscribe();
  }, [activeFamilyId]);

  // Anti-Duplication Chore Completion Handler
  const handleStatusToggle = async (chore) => {
    // 1. Anti-Duplication Lock: if already Completed, permanently prevent unticking or re-ticking
    if (chore.status === 'Completed') {
      setLockedTooltipChoreId(chore.id);
      showWarning('Task already verified and completed.');
      setTimeout(() => setLockedTooltipChoreId(null), 3000);
      return;
    }

    const nextStatus = chore.status === 'Pending' ? 'In Progress' : 'Completed';
    const choreRef = doc(db, 'chores', chore.id);
    const user = auth.currentUser;

    try {
      if (nextStatus === 'Completed') {
        const pointsToAdd = Number(chore.points) || 10;

        // Atomically set chore to Completed with timestamp
        await updateDoc(choreRef, {
          status: 'Completed',
          completedBy: user?.uid || '',
          completedByName: userProfile?.fullName || user?.displayName || 'Household Member',
          completedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          isLocked: true,
        });

        // Atomically credit points to user document exactly once
        if (user) {
          const userDocRef = doc(db, 'users', user.uid);
          await updateDoc(userDocRef, {
            points: increment(pointsToAdd),
            rewardPoints: increment(pointsToAdd),
            completedChoresCount: increment(1),
            streak: increment(1),
            updatedAt: serverTimestamp(),
          });
        }

        triggerChoreCelebration();
        showSuccess(`Chore "${chore.title}" completed! +${pointsToAdd} PTS awarded 🎉`);
      } else {
        await updateDoc(choreRef, {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        showSuccess(`Chore status updated to: ${nextStatus}`);
      }
    } catch (error) {
      console.error('Error updating chore status:', error);
      showError('Failed to update chore status: ' + (error.message || 'Firestore error'));
    }
  };

  // Direct status select with anti-duplication lock
  const handleSelectStatus = async (chore, newStatus) => {
    if (chore.status === newStatus) return;

    // Disallow altering already completed chore
    if (chore.status === 'Completed') {
      showWarning('Task already verified and completed.');
      return;
    }

    const choreRef = doc(db, 'chores', chore.id);
    const user = auth.currentUser;

    try {
      if (newStatus === 'Completed') {
        const pointsToAdd = Number(chore.points) || 10;

        await updateDoc(choreRef, {
          status: 'Completed',
          completedBy: user?.uid || '',
          completedByName: userProfile?.fullName || user?.displayName || 'Household Member',
          completedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          isLocked: true,
        });

        if (user) {
          const userDocRef = doc(db, 'users', user.uid);
          await updateDoc(userDocRef, {
            points: increment(pointsToAdd),
            rewardPoints: increment(pointsToAdd),
            completedChoresCount: increment(1),
            streak: increment(1),
            updatedAt: serverTimestamp(),
          });
        }

        triggerChoreCelebration();
        showSuccess(`Chore marked as completed! +${pointsToAdd} PTS 🎉`);
      } else {
        await updateDoc(choreRef, {
          status: newStatus,
          updatedAt: serverTimestamp(),
        });
        showSuccess(`Chore status set to: ${newStatus}`);
      }
    } catch (err) {
      console.error('Chore status select error:', err);
      showError('Failed to update status.');
    }
  };

  // Admin Only: Add new chore task
  const handleCreateChore = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      showError('Only household Admins can create new chores.');
      return;
    }
    if (!title.trim() || !assignedTo.trim() || !activeFamilyId) {
      showWarning('Please enter a chore title, assignee, and verify household code.');
      return;
    }

    try {
      await addDoc(collection(db, 'chores'), {
        familyId: activeFamilyId,
        FamilyID: activeFamilyId,
        title: title.trim(),
        assignedTo: assignedTo.trim(),
        points: Number(points) || 10,
        dueDate: dueDate || '',
        status: 'Pending',
        isLocked: false,
        createdBy: currentUser?.uid || auth.currentUser?.uid || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      showSuccess(`Chore "${title.trim()}" assigned to ${assignedTo.trim()}!`);

      setTitle('');
      setAssignedTo('');
      setPoints(10);
      setDueDate('');
      setIsModalOpen(false);
    } catch (error) {
      console.error('Error adding chore:', error);
      showError('Could not save chore. Please try again.');
    }
  };

  // Admin Only: Delete chore task
  const handleDeleteChore = async (choreId, choreTitle) => {
    if (!isAdmin) {
      showError('Only household Admins can delete chores.');
      return;
    }

    if (!window.confirm(`Are you sure you want to delete "${choreTitle}"?`)) {
      return;
    }

    setDeletingId(choreId);
    try {
      await deleteDoc(doc(db, 'chores', choreId));
      showSuccess(`Chore "${choreTitle}" deleted.`);
    } catch (err) {
      console.error('Error deleting chore:', err);
      showError('Failed to delete chore: ' + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  // Gamified Reward Points Redemption Handler
  const handleRedeemPoints = async (e) => {
    e.preventDefault();

    const user = auth.currentUser;
    if (!user || !activeFamilyId) {
      showError('Active session not found.');
      return;
    }

    let requiredPoints = 0;
    let redemptionTitle = '';
    let cashValue = 0;

    if (redemptionType === 'cash_allowance') {
      requiredPoints = Number(pointsToRedeem);
      if (requiredPoints <= 0 || requiredPoints % 50 !== 0) {
        showWarning('Please enter a multiple of 50 PTS (e.g. 50, 100, 200).');
        return;
      }
      cashValue = (requiredPoints / 100) * 50; // 100 PTS = R 50
      redemptionTitle = `Cash Allowance (R ${cashValue.toFixed(2)})`;
    } else {
      requiredPoints = 150; // 1-Day Chore Pass
      redemptionTitle = 'Chore Pass / "Day Off"';
    }

    // Atomic balance validation: cannot redeem more points than available
    if (requiredPoints > userRewardPoints) {
      showError(`Insufficient points! You need ${requiredPoints} PTS, but have ${userRewardPoints} PTS.`);
      return;
    }

    setRedeeming(true);
    try {
      // 1. Atomic balance deduction from Firestore users doc
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        rewardPoints: increment(-requiredPoints),
        points: increment(-requiredPoints),
        updatedAt: serverTimestamp(),
      });

      // 2. Audit record in pointRedemptions collection
      await addDoc(collection(db, 'pointRedemptions'), {
        userId: user.uid,
        userName: userProfile?.fullName || user.displayName || 'Household Member',
        familyId: activeFamilyId,
        FamilyID: activeFamilyId,
        type: redemptionType,
        title: redemptionTitle,
        pointsDeducted: requiredPoints,
        cashValue: cashValue || null,
        status: 'approved',
        timestamp: serverTimestamp(),
        createdAt: serverTimestamp(),
      });

      triggerChoreCelebration();
      showSuccess(`Redeemed ${requiredPoints} PTS for ${redemptionTitle}! 🎉`);
      setIsRedeemModalOpen(false);

      if (refreshProfile) {
        await refreshProfile();
      }
    } catch (err) {
      console.error('Point redemption error:', err);
      showError('Failed to redeem points: ' + (err.message || 'Firestore error'));
    } finally {
      setRedeeming(false);
    }
  };

  // Filter chores
  const filteredChores = chores.filter((chore) => {
    if (filterStatus === 'All') return true;
    return chore.status === filterStatus;
  });

  // Calculate totals
  const totalEarnedPoints = chores
    .filter((c) => c.status === 'Completed')
    .reduce((sum, c) => sum + (Number(c.points) || 0), 0);

  const pendingPoints = chores
    .filter((c) => c.status !== 'Completed')
    .reduce((sum, c) => sum + (Number(c.points) || 0), 0);

  return (
    <div style={styles.container}>
      {/* Header Banner */}
      <div style={styles.header}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={styles.badge}>Household Tasks</span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Family Code: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{activeFamilyId || 'None'}</strong>
            </span>
          </div>
          <h1 style={styles.title}>Chore Delegation & Rewards</h1>
          <p style={styles.subtitle}>
            Members and parents can view and update task progress. Earn reward points upon verified completion!
          </p>
        </div>

        {/* Action Buttons: Assign (Admin) & Redeem Points (Members) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsRedeemModalOpen(true)}
            style={styles.redeemButton}
            className="touch-target"
          >
            <Gift size={18} style={{ marginRight: '6px' }} />
            Redeem Points ({userRewardPoints} PTS)
          </motion.button>

          {isAdmin && (
            <motion.button 
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.95 }}
              style={styles.primaryButton} 
              onClick={() => setIsModalOpen(true)}
              className="touch-target"
            >
              <Plus size={18} style={{ marginRight: 6 }} /> Assign New Chore
            </motion.button>
          )}
        </div>
      </div>

      {/* Reward Points Overview Card */}
      <div style={styles.rewardCard}>
        <div style={styles.rewardHeader}>
          <div style={styles.rewardIconBadge}>
            <Award size={26} color="var(--color-primary, #2E7D32)" />
          </div>
          <div>
            <h2 style={styles.rewardTitle}>Family Rewards Overview</h2>
            <p style={styles.rewardSubtitle}>
              {userProfile?.fullName || 'You'} currently have{' '}
              <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>
                {userRewardPoints} PTS
              </strong>{' '}
              earned balance ready for conversion.
            </p>
          </div>
        </div>

        <div style={styles.rewardStatsGrid}>
          <div style={styles.statBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Star size={18} color="var(--color-accent, #FB8C00)" />
              <span style={styles.statLabel}>Completed Household Points</span>
            </div>
            <span style={styles.statValueText}>{totalEarnedPoints} PTS</span>
          </div>

          <div style={styles.statBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Clock size={18} color="var(--color-secondary, #42A5F5)" />
              <span style={styles.statLabel}>Available Pending Points</span>
            </div>
            <span style={{ ...styles.statValueText, color: 'var(--color-secondary, #42A5F5)' }}>
              {pendingPoints} PTS
            </span>
          </div>
        </div>

        {/* Recent Redemptions Preview */}
        {recentRedemptions.length > 0 && (
          <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--border-color, #E2E8F0)' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary, #757575)' }}>
              Recent Redemptions:
            </span>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
              {recentRedemptions.slice(0, 3).map((r) => (
                <span
                  key={r.id}
                  style={{
                    fontSize: '11px',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(251, 140, 0, 0.1)',
                    color: 'var(--color-accent, #FB8C00)',
                    fontWeight: 600,
                  }}
                >
                  {r.title} (-{r.pointsDeducted} PTS)
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filter Toolbar */}
      <div style={styles.filterBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary, #757575)' }}>
          <Filter size={16} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Filter Status:</span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {['All', 'Pending', 'In Progress', 'Completed'].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className="touch-target"
              style={{
                ...styles.filterChip,
                ...(filterStatus === status ? styles.filterChipActive : {})
              }}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Chores List */}
      <div style={styles.choreList}>
        {filteredChores.length === 0 ? (
          <div style={styles.emptyState}>
            <CheckCheck size={36} color="var(--color-primary, #2E7D32)" style={{ opacity: 0.6, marginBottom: '8px' }} />
            <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', color: 'var(--text-primary, #212121)' }}>
              No chores found
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
              {filterStatus === 'All'
                ? isAdmin
                  ? 'Click "Assign New Chore" above to delegate household tasks.'
                  : 'No chores currently assigned for this household. Great job!'
                : `No tasks found matching "${filterStatus}" status.`}
            </p>
          </div>
        ) : (
          filteredChores.map((chore) => {
            const isCompleted = chore.status === 'Completed';
            const isInProgress = chore.status === 'In Progress';
            const isTooltipActive = lockedTooltipChoreId === chore.id;

            return (
              <motion.div 
                key={chore.id} 
                style={styles.choreCard}
                whileHover={{ y: -1 }}
                transition={{ duration: 0.15 }}
              >
                <div style={styles.choreLeft}>
                  {/* Status Toggle Button / Anti-Duplication Locked Checkbox */}
                  <div style={{ position: 'relative' }}>
                    <motion.button 
                      whileTap={{ scale: isCompleted ? 1 : 0.88 }}
                      onClick={() => handleStatusToggle(chore)}
                      style={{
                        ...styles.iconToggleButton,
                        cursor: isCompleted ? 'not-allowed' : 'pointer',
                        opacity: isCompleted ? 0.9 : 1,
                      }}
                      title={isCompleted ? 'Task already verified and completed.' : 'Click to cycle task status'}
                      aria-label={isCompleted ? 'Task already verified and completed.' : `Update status for ${chore.title}`}
                      className="touch-target"
                    >
                      {isCompleted ? (
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <CheckCircle2 size={24} color="var(--color-primary, #2E7D32)" />
                        </div>
                      ) : isInProgress ? (
                        <Clock size={24} color="var(--color-accent, #FB8C00)" />
                      ) : (
                        <Circle size={24} color="var(--text-secondary, #94A3B8)" />
                      )}
                    </motion.button>

                    {/* Interactive Tooltip Banner on completed task click */}
                    <AnimatePresence>
                      {isTooltipActive && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 5 }}
                          style={{
                            position: 'absolute',
                            top: '-36px',
                            left: '0',
                            backgroundColor: '#212121',
                            color: '#FFFFFF',
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            zIndex: 100,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <LockIcon size={11} color="#FB8C00" />
                          <span>Task already verified and completed.</span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <h3 style={{
                        ...styles.choreTaskTitle,
                        textDecoration: isCompleted ? 'line-through' : 'none',
                        color: isCompleted ? 'var(--text-secondary, #757575)' : 'var(--text-primary, #212121)'
                      }}>
                        {chore.title}
                      </h3>
                      {isCompleted && (
                        <span
                          title="Task already verified and completed."
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            fontSize: '10.5px',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: '6px',
                            backgroundColor: 'rgba(46, 125, 50, 0.12)',
                            color: 'var(--color-primary, #2E7D32)',
                          }}
                        >
                          <LockIcon size={10} />
                          Verified
                        </span>
                      )}
                    </div>

                    <div style={styles.choreMetaRow}>
                      <span style={styles.metaItem}>
                        <User size={13} style={{ marginRight: 4 }} />
                        {chore.assignedTo || 'Unassigned'}
                      </span>
                      {chore.dueDate && (
                        <span style={styles.metaItem}>
                          <Clock size={13} style={{ marginRight: 4 }} />
                          Due: {chore.dueDate}
                        </span>
                      )}
                      {chore.completedByName && isCompleted && (
                        <span style={{ ...styles.metaItem, color: 'var(--color-primary, #2E7D32)', fontWeight: 600 }}>
                          • Finished by {chore.completedByName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={styles.choreRight}>
                  {/* Status Selection Dropdown (Disabled if completed to prevent point duplication) */}
                  <select
                    value={chore.status || 'Pending'}
                    disabled={isCompleted}
                    onChange={(e) => handleSelectStatus(chore, e.target.value)}
                    style={{
                      ...styles.statusSelect,
                      backgroundColor: isCompleted ? 'rgba(46, 125, 50, 0.12)' : isInProgress ? 'rgba(251, 140, 0, 0.12)' : 'var(--bg-surface-subtle, #FAFAFA)',
                      color: isCompleted ? 'var(--color-primary, #2E7D32)' : isInProgress ? 'var(--color-accent, #FB8C00)' : 'var(--text-secondary, #757575)',
                      borderColor: isCompleted ? 'rgba(46, 125, 50, 0.3)' : isInProgress ? 'rgba(251, 140, 0, 0.3)' : 'var(--border-color, #E2E8F0)',
                      cursor: isCompleted ? 'not-allowed' : 'pointer',
                      opacity: isCompleted ? 0.85 : 1,
                    }}
                    title={isCompleted ? 'Task already verified and completed.' : 'Change status'}
                    aria-label="Change status"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>

                  <span style={styles.pointsBadge}>
                    <Star size={12} style={{ marginRight: 4 }} />
                    +{chore.points || 10} PTS
                  </span>

                  {isAdmin && (
                    <button
                      onClick={() => handleDeleteChore(chore.id, chore.title)}
                      disabled={deletingId === chore.id}
                      style={styles.deleteButton}
                      title="Delete chore"
                      aria-label="Delete chore"
                      className="touch-target"
                    >
                      <Trash2 size={16} color="#EF4444" />
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Gamified Reward Points Redemption Modal */}
      <AnimatePresence>
        {isRedeemModalOpen && (
          <div style={styles.modalOverlay} onClick={() => setIsRedeemModalOpen(false)}>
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
                  <Gift size={22} color="var(--color-primary, #2E7D32)" />
                  <h3 style={styles.modalTitle}>Redeem Reward Points</h3>
                </div>
                <button onClick={() => setIsRedeemModalOpen(false)} style={styles.modalCloseBtn} aria-label="Close modal">
                  <X size={20} />
                </button>
              </div>

              {/* Balance Box */}
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(46, 125, 50, 0.08)',
                  border: '1px solid rgba(46, 125, 50, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '16px',
                }}
              >
                <div>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary, #757575)' }}>
                    Your Available Balance
                  </span>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--color-primary, #2E7D32)' }}>
                    {userRewardPoints} PTS
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                  Conversion: <strong>100 PTS = R 50</strong>
                </div>
              </div>

              <form onSubmit={handleRedeemPoints} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={styles.formLabel}>Select Redemption Reward *</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    {/* Option 1: Cash/Allowance */}
                    <div
                      onClick={() => setRedemptionType('cash_allowance')}
                      style={{
                        padding: '14px',
                        borderRadius: '12px',
                        cursor: 'pointer',
                        border: redemptionType === 'cash_allowance'
                          ? '2px solid var(--color-primary, #2E7D32)'
                          : '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: redemptionType === 'cash_allowance'
                          ? 'rgba(46, 125, 50, 0.08)'
                          : 'var(--bg-surface-subtle, #FAFAFA)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <Coins size={22} color="var(--color-primary, #2E7D32)" style={{ marginBottom: '6px' }} />
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                        Cash / Pocket Money
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', marginTop: '2px' }}>
                        100 PTS = R 50 cash value
                      </div>
                    </div>

                    {/* Option 2: Chore Pass / "Day Off" */}
                    <div
                      onClick={() => setRedemptionType('chore_pass')}
                      style={{
                        padding: '14px',
                        borderRadius: '12px',
                        cursor: 'pointer',
                        border: redemptionType === 'chore_pass'
                          ? '2px solid var(--color-accent, #FB8C00)'
                          : '1px solid var(--border-color, #E2E8F0)',
                        backgroundColor: redemptionType === 'chore_pass'
                          ? 'rgba(251, 140, 0, 0.08)'
                          : 'var(--bg-surface-subtle, #FAFAFA)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <CalendarCheck size={22} color="var(--color-accent, #FB8C00)" style={{ marginBottom: '6px' }} />
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                        Chore Pass ("Day Off")
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', marginTop: '2px' }}>
                        150 PTS = 1-Day Full Pass
                      </div>
                    </div>
                  </div>
                </div>

                {redemptionType === 'cash_allowance' ? (
                  <div>
                    <label style={styles.formLabel}>Points to Convert</label>
                    <select
                      value={pointsToRedeem}
                      onChange={(e) => setPointsToRedeem(Number(e.target.value))}
                      style={styles.formSelect}
                    >
                      <option value={50}>50 PTS → R 25.00</option>
                      <option value={100}>100 PTS → R 50.00</option>
                      <option value={200}>200 PTS → R 100.00</option>
                      <option value={300}>300 PTS → R 150.00</option>
                      <option value={500}>500 PTS → R 250.00</option>
                    </select>
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: '10px',
                      backgroundColor: 'rgba(251, 140, 0, 0.08)',
                      fontSize: '12px',
                      color: 'var(--text-primary, #212121)',
                    }}
                  >
                    🎉 <strong>Chore Pass:</strong> Grants full exemption from domestic chores for one calendar day. Costs <strong>150 PTS</strong>.
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setIsRedeemModalOpen(false)}
                    style={styles.secondaryButton}
                    className="touch-target"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={redeeming || (redemptionType === 'cash_allowance' ? pointsToRedeem > userRewardPoints : 150 > userRewardPoints)}
                    style={styles.primaryButton}
                    className="touch-target"
                  >
                    {redeeming ? 'Redeeming...' : 'Confirm Redemption'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Assign New Chore Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div style={styles.modalOverlay} onClick={() => setIsModalOpen(false)}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              style={styles.modalContent}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={styles.modalHeader}>
                <h3 style={styles.modalTitle}>Assign New Chore</h3>
                <button onClick={() => setIsModalOpen(false)} style={styles.modalCloseBtn} aria-label="Close modal">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreateChore} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={styles.formLabel}>Chore Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Wash Dinner Dishes, Vacuum Lounge"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    style={styles.formInput}
                  />
                </div>

                <div>
                  <label style={styles.formLabel}>Assigned Member *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Alex, Sarah, or Anyone"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    style={styles.formInput}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={styles.formLabel}>Points Awarded</label>
                    <input
                      type="number"
                      min="5"
                      max="100"
                      value={points}
                      onChange={(e) => setPoints(e.target.value)}
                      style={styles.formInput}
                    />
                  </div>

                  <div>
                    <label style={styles.formLabel}>Due Date</label>
                    <input
                      type="text"
                      placeholder="e.g. Today, 18:00"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      style={styles.formInput}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    style={styles.secondaryButton}
                    className="touch-target"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    style={styles.primaryButton}
                    className="touch-target"
                  >
                    Assign Task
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
  redeemButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FB8C00',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '12px',
    padding: '10px 18px',
    fontWeight: 700,
    fontSize: '13px',
    cursor: 'pointer',
    boxShadow: '0 4px 12px rgba(251, 140, 0, 0.25)',
  },
  secondaryButton: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '12px',
    padding: '10px 16px',
    fontWeight: 600,
    fontSize: '13px',
    cursor: 'pointer',
  },
  rewardCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '16px',
    padding: '20px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
  },
  rewardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    marginBottom: '16px',
  },
  rewardIconBadge: {
    width: '46px',
    height: '46px',
    borderRadius: '12px',
    backgroundColor: 'rgba(46, 125, 50, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rewardTitle: {
    margin: 0,
    fontSize: '16px',
    fontWeight: 700,
    color: 'var(--text-primary, #212121)',
  },
  rewardSubtitle: {
    margin: '2px 0 0 0',
    fontSize: '13px',
    color: 'var(--text-secondary, #757575)',
  },
  rewardStatsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '12px',
  },
  statBox: {
    padding: '12px 14px',
    borderRadius: '12px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E2E8F0)',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  statLabel: {
    fontSize: '12px',
    color: 'var(--text-secondary, #757575)',
    fontWeight: 600,
  },
  statValueText: {
    fontSize: '18px',
    fontWeight: 800,
    color: 'var(--color-primary, #2E7D32)',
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
  choreList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  choreCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '14px',
    padding: '14px 16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    flexWrap: 'wrap',
  },
  choreLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flex: '1 1 240px',
  },
  iconToggleButton: {
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  choreTaskTitle: {
    margin: 0,
    fontSize: '14px',
    fontWeight: 700,
  },
  choreMetaRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginTop: '3px',
  },
  metaItem: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '12px',
    color: 'var(--text-secondary, #757575)',
  },
  choreRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  statusSelect: {
    padding: '6px 10px',
    borderRadius: '8px',
    fontSize: '12px',
    fontWeight: 600,
    border: '1px solid',
  },
  pointsBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '12px',
    fontWeight: 700,
    color: 'var(--color-accent, #FB8C00)',
    backgroundColor: 'rgba(251, 140, 0, 0.12)',
    padding: '4px 8px',
    borderRadius: '8px',
  },
  deleteButton: {
    background: 'none',
    border: 'none',
    padding: '4px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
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
