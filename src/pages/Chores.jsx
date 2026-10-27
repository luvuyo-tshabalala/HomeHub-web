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
  AlertCircle, 
  Filter, 
  X, 
  Trash2, 
  CheckCheck 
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

export default function Chores() {
  const { currentUser, userProfile } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();

  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID;
  const isAdmin = userProfile?.role === 'Admin' || userProfile?.role === 'Parent' || currentUser?.role === 'Admin' || currentUser?.role === 'Parent';

  const [chores, setChores] = useState([]);
  const [filterStatus, setFilterStatus] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // New Chore Form State (Admin Only)
  const [title, setTitle] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [points, setPoints] = useState(10);
  const [dueDate, setDueDate] = useState('');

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
      // Sort by creation time or status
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

  // Handle status transitions: Pending -> In Progress -> Completed -> Pending
  const handleStatusToggle = async (chore) => {
    const statusFlow = {
      Pending: 'In Progress',
      'In Progress': 'Completed',
      Completed: 'Pending',
    };

    const nextStatus = statusFlow[chore.status] || 'Pending';
    const choreRef = doc(db, 'chores', chore.id);
    const user = auth.currentUser;

    try {
      if (nextStatus === 'Completed') {
        const pointsToAdd = Number(chore.points) || 10;

        // 1. Mark Chore completed
        await updateDoc(choreRef, {
          status: 'Completed',
          completedBy: user?.uid || '',
          completedByName: userProfile?.fullName || user?.displayName || 'Household Member',
          completedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // 2. Automatically credit Member user document with atomic increment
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

  // Direct status select for full control
  const handleSelectStatus = async (chore, newStatus) => {
    if (chore.status === newStatus) return;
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
        createdBy: currentUser?.uid || auth.currentUser?.uid || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      showSuccess(`Chore "${title.trim()}" assigned to ${assignedTo.trim()}!`);

      // Reset form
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
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                color: 'var(--color-primary, #2E7D32)',
                backgroundColor: 'rgba(46, 125, 50, 0.12)',
                padding: '3px 8px',
                borderRadius: '6px',
              }}
            >
              Household Tasks
            </span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Family Code: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{activeFamilyId || 'None'}</strong>
            </span>
          </div>
          <h1 style={styles.title}>Chore Delegation & Rewards</h1>
          <p style={styles.subtitle}>
            Members and parents can view and update task progress. Earn reward points on completion!
          </p>
        </div>

        {/* Create Chore Button strictly for Admins */}
        {isAdmin && (
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            style={styles.primaryButton} 
            onClick={() => setIsModalOpen(true)}
          >
            <Plus size={18} style={{ marginRight: 6 }} /> Assign New Chore
          </motion.button>
        )}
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
                {userProfile?.rewardPoints ?? userProfile?.points ?? 0} PTS
              </strong>{' '}
              earned balance.
            </p>
          </div>
        </div>
        <div style={styles.rewardStatsGrid}>
          <div style={styles.statBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Star size={18} color="var(--color-accent, #FB8C00)" />
              <span style={styles.statLabel}>Total Completed Household Points</span>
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
            const isDeleting = deletingId === chore.id;

            return (
              <motion.div 
                key={chore.id} 
                style={styles.choreCard}
                whileHover={{ y: -1 }}
                transition={{ duration: 0.15 }}
              >
                <div style={styles.choreLeft}>
                  {/* Status Toggle Icon (Available to both Members and Admins) */}
                  <motion.button 
                    whileTap={{ scale: 0.88 }}
                    onClick={() => handleStatusToggle(chore)}
                    style={styles.iconToggleButton}
                    title="Click to cycle status: Pending -> In Progress -> Completed"
                    aria-label={`Update status for ${chore.title}`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 size={24} color="var(--color-primary, #2E7D32)" />
                    ) : isInProgress ? (
                      <Clock size={24} color="var(--color-accent, #FB8C00)" />
                    ) : (
                      <Circle size={24} color="var(--text-secondary, #94A3B8)" />
                    )}
                  </motion.button>

                  <div>
                    <h3 style={{
                      ...styles.choreTaskTitle,
                      textDecoration: isCompleted ? 'line-through' : 'none',
                      color: isCompleted ? 'var(--text-secondary, #757575)' : 'var(--text-primary, #212121)'
                    }}>
                      {chore.title}
                    </h3>
                    <div style={styles.choreMeta}>
                      <span style={styles.metaItem}>
                        <User size={13} style={{ marginRight: 4 }} />
                        Assigned to: <strong style={{ marginLeft: 3 }}>{chore.assignedTo || 'Unassigned'}</strong>
                      </span>
                      {chore.dueDate && (
                        <span style={styles.metaItem}>
                          <AlertCircle size={13} style={{ marginRight: 4, color: 'var(--color-accent, #FB8C00)' }} />
                          Due: {chore.dueDate}
                        </span>
                      )}
                      {isCompleted && chore.completedByName && (
                        <span style={{ ...styles.metaItem, color: 'var(--color-primary, #2E7D32)' }}>
                          ✓ Done by {chore.completedByName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={styles.choreRight}>
                  {/* Interactive Status Selector Dropdown for quick state switching */}
                  <select
                    value={chore.status || 'Pending'}
                    onChange={(e) => handleSelectStatus(chore, e.target.value)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 600,
                      border: '1px solid var(--border-color, #E2E8F0)',
                      backgroundColor: isCompleted 
                        ? 'rgba(46, 125, 50, 0.1)' 
                        : isInProgress 
                        ? 'rgba(251, 140, 0, 0.1)' 
                        : 'var(--bg-surface-subtle, #FAFAFA)',
                      color: isCompleted 
                        ? 'var(--color-primary, #2E7D32)' 
                        : isInProgress 
                        ? 'var(--color-accent, #FB8C00)' 
                        : 'var(--text-secondary, #757575)',
                      cursor: 'pointer',
                      outline: 'none',
                    }}
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>

                  {/* Points Badge */}
                  <div style={styles.pointsBadge}>
                    <Star size={13} fill="currentColor" />
                    <span>+{chore.points} PTS</span>
                  </div>

                  {/* Admin Only: Delete Chore Button */}
                  {isAdmin && (
                    <motion.button
                      whileTap={{ scale: 0.9 }}
                      whileHover={{ scale: 1.1 }}
                      onClick={() => handleDeleteChore(chore.id, chore.title)}
                      disabled={isDeleting}
                      title="Delete chore (Admin only)"
                      aria-label={`Delete ${chore.title}`}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#EF4444',
                        cursor: isDeleting ? 'wait' : 'pointer',
                        padding: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '6px',
                        opacity: isDeleting ? 0.4 : 0.85,
                      }}
                    >
                      <Trash2 size={16} />
                    </motion.button>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Assign New Chore Modal (Admin Only) */}
      <AnimatePresence>
        {isModalOpen && isAdmin && (
          <div style={styles.modalOverlay} onClick={() => setIsModalOpen(false)}>
            <motion.div 
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              style={styles.modalContent} 
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div>
                  <h2 style={styles.modalTitle}>Assign New Chore Task</h2>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                    Household Administrator Privilege
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary, #757575)', padding: 4 }}
                  aria-label="Close modal"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreateChore}>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Chore Title</label>
                  <input
                    type="text"
                    placeholder="e.g., Wash dishes, Vacuum living room, Water plants"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    style={styles.input}
                    required
                    autoFocus
                  />
                </div>

                <div style={styles.formRow}>
                  <div style={{ ...styles.formGroup, flex: 1 }}>
                    <label style={styles.label}>Assign To (Family Member Name)</label>
                    <input
                      type="text"
                      placeholder="e.g. Sarah, Alex, Everyone"
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      style={styles.input}
                      required
                    />
                  </div>
                  <div style={{ ...styles.formGroup, width: '120px' }}>
                    <label style={styles.label}>Points Value</label>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={points}
                      onChange={(e) => setPoints(e.target.value)}
                      style={styles.input}
                      required
                    />
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Due Date (Optional)</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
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
                  <motion.button 
                    whileTap={{ scale: 0.95 }}
                    type="submit" 
                    style={styles.primaryButton}
                  >
                    Save & Assign Chore
                  </motion.button>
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
    padding: '24px 16px',
    maxWidth: '1200px',
    margin: '0 auto',
    width: '100%',
    boxSizing: 'border-box',
    backgroundColor: 'transparent',
    minHeight: '100%',
    fontFamily: 'Inter, system-ui, sans-serif'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '12px'
  },
  title: {
    fontSize: '24px',
    fontWeight: '800',
    color: 'var(--text-primary, #212121)',
    margin: 0
  },
  subtitle: {
    fontSize: '13px',
    color: 'var(--text-secondary, #757575)',
    marginTop: '4px',
    margin: 0
  },
  primaryButton: {
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '10px 16px',
    fontWeight: '700',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '13px',
    boxShadow: '0 2px 8px rgba(46, 125, 50, 0.25)',
  },
  secondaryButton: {
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    border: '1px solid var(--border-color, #E0E0E0)',
    borderRadius: '10px',
    padding: '10px 16px',
    fontWeight: '600',
    cursor: 'pointer',
    fontSize: '13px'
  },
  rewardCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '16px',
    padding: '20px',
    border: '1px solid var(--border-color, #E2E8F0)',
    marginBottom: '24px',
    boxShadow: '0 4px 16px rgba(0,0,0,0.03)'
  },
  rewardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px'
  },
  rewardIconBadge: {
    backgroundColor: 'rgba(46, 125, 50, 0.12)',
    padding: '10px',
    borderRadius: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardTitle: {
    fontSize: '17px',
    fontWeight: '700',
    color: 'var(--text-primary, #212121)',
    margin: 0
  },
  rewardSubtitle: {
    fontSize: '13px',
    color: 'var(--text-secondary, #757575)',
    margin: 0
  },
  rewardStatsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '14px'
  },
  statBox: {
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '12px',
    padding: '12px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  statLabel: {
    fontSize: '12px',
    color: 'var(--text-secondary, #757575)',
    fontWeight: '600'
  },
  statValueText: {
    fontSize: '20px',
    fontWeight: '800',
    color: 'var(--color-primary, #2E7D32)'
  },
  filterBar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '16px',
    flexWrap: 'wrap',
    gap: '12px'
  },
  filterChip: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    color: 'var(--text-secondary, #757575)',
    borderRadius: '20px',
    padding: '6px 14px',
    fontSize: '12px',
    cursor: 'pointer',
    fontWeight: '600'
  },
  filterChipActive: {
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    borderColor: 'var(--color-primary, #2E7D32)'
  },
  choreList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  choreCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '14px',
    border: '1px solid var(--border-color, #E2E8F0)',
    padding: '14px 16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
    flexWrap: 'wrap',
    gap: '12px'
  },
  choreLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px'
  },
  iconToggleButton: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: 0,
    display: 'flex',
    alignItems: 'center'
  },
  choreTaskTitle: {
    fontSize: '14px',
    fontWeight: '700',
    margin: 0
  },
  choreMeta: {
    display: 'flex',
    gap: '14px',
    marginTop: '4px',
    flexWrap: 'wrap'
  },
  metaItem: {
    fontSize: '12px',
    color: 'var(--text-secondary, #757575)',
    display: 'flex',
    alignItems: 'center'
  },
  choreRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px'
  },
  pointsBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: 'rgba(251, 140, 0, 0.12)',
    color: 'var(--color-accent, #FB8C00)',
    padding: '4px 8px',
    borderRadius: '10px',
    fontSize: '12px',
    fontWeight: '700',
    border: '1px solid rgba(251, 140, 0, 0.25)'
  },
  emptyState: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    padding: '40px 20px',
    textAlign: 'center',
    borderRadius: '16px',
    border: '1px dashed var(--border-color, #CBD5E1)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10000,
    backdropFilter: 'blur(3px)',
    padding: '16px'
  },
  modalContent: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '16px',
    width: '100%',
    maxWidth: '480px',
    padding: '24px',
    boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
    border: '1px solid var(--border-color, #E2E8F0)',
    boxSizing: 'border-box'
  },
  modalTitle: {
    fontSize: '18px',
    fontWeight: '800',
    color: 'var(--text-primary, #212121)',
    margin: 0
  },
  formGroup: {
    marginBottom: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  formRow: {
    display: 'flex',
    gap: '12px'
  },
  label: {
    fontSize: '12px',
    fontWeight: '700',
    color: 'var(--text-primary, #212121)'
  },
  input: {
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%'
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '20px'
  }
};
