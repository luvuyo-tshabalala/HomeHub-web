// src/pages/Chores.jsx
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  CheckCircle2, 
  Circle, 
  Clock, 
  Award, 
  Plus, 
  User, 
  Star, 
  AlertCircle,
  Filter
} from 'lucide-react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { triggerChoreCelebration } from '../utils/celebration';

export default function Chores() {
  const { currentUser, userProfile } = useAuth();
  const { showSuccess, showError } = useToast();

export default function Chores() {
  const { currentUser, userProfile } = useAuth();
  const familyId = userProfile?.FamilyID;
  const isParent = userProfile?.role === 'Parent' || userProfile?.role === 'Admin';

  const [chores, setChores] = useState([]);
  const [filterStatus, setFilterStatus] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New Chore Form State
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

  // Calculate totals for Reward Points Card
  const totalEarnedPoints = chores
    .filter((c) => c.status === 'Completed')
    .reduce((sum, c) => sum + (Number(c.points) || 0), 0);

  const pendingPoints = chores
    .filter((c) => c.status !== 'Completed')
    .reduce((sum, c) => sum + (Number(c.points) || 0), 0);

  // Real-time Firestore sync with mandatory FamilyID isolation
  useEffect(() => {
    if (!familyId) return;

    const choresRef = collection(db, 'chores');
    const q = query(choresRef, where('FamilyID', '==', familyId));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedChores = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data()
      }));
      setChores(fetchedChores);
    }, (error) => {
      console.error("Error fetching chores:", error);
    });

    return () => unsubscribe();
  }, [familyId]);

  // Handle status transitions
  const handleStatusToggle = async (chore) => {
    const statusFlow = {
      Pending: 'In Progress',
      'In Progress': 'Completed',
      Completed: 'Pending'
    };

    const nextStatus = statusFlow[chore.status] || 'Pending';
    const choreRef = doc(db, 'chores', chore.id);

    try {
      await updateDoc(choreRef, {
        status: nextStatus,
        updatedAt: serverTimestamp()
      });

      // Chore Completion Celebration visualizer with canvas-confetti
      if (nextStatus === 'Completed') {
        triggerChoreCelebration();
        showSuccess(`Chore "${chore.title}" completed! +${chore.points || 10} points awarded 🎉`);
      } else {
        showSuccess(`Chore status updated to: ${nextStatus}`);
      }
    } catch (error) {
      console.error("Error updating chore status:", error);
      showError("Failed to update chore status.");
    } catch (error) {
      console.error("Error updating chore status:", error);
    }
  };

  // Add new chore task
  const handleCreateChore = async (e) => {
    e.preventDefault();
    if (!title || !assignedTo || !familyId) return;

    try {
      await addDoc(collection(db, 'chores'), {
        FamilyID: familyId,
        title,
        assignedTo,
        points: Number(points),
        dueDate,
        status: 'Pending',
        createdBy: currentUser?.uid || '',
        createdAt: serverTimestamp()
      });

      showSuccess(`Chore "${title}" assigned to ${assignedTo}!`);

      // Reset form
      setTitle('');
      setAssignedTo('');
      setPoints(10);
      setDueDate('');
      setIsModalOpen(false);
    } catch (error) {
      console.error("Error adding chore:", error);
      showError("Could not save chore. Please try again.");
    }
  };

  const filteredChores = chores.filter((chore) => {
    if (filterStatus === 'All') return true;
    return chore.status === filterStatus;
  });

  return (
    <div style={styles.container}>
      {/* Header Banner */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Chore Delegation & Rewards</h1>
          <p style={styles.subtitle}>Track household tasks, assign chores, and view earned points.</p>
        </div>
        {isParent && (
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.95 }}
            style={styles.primaryButton} 
            onClick={() => setIsModalOpen(true)}
          >
            <Plus size={18} style={{ marginRight: 6 }} /> Assign New Chore
          </motion.button>
          <button style={styles.primaryButton} onClick={() => setIsModalOpen(true)}>
            <Plus size={18} style={{ marginRight: 6 }} /> Assign New Chore
          </button>
        )}
      </div>

      {/* Reward Points Overview Card */}
      <div style={styles.rewardCard}>
        <div style={styles.rewardHeader}>
          <div style={styles.rewardIconBadge}>
            <Award size={28} color="var(--color-primary, #2E7D32)" />
            <Award size={28} color="#2E7D32" />
          </div>
          <div>
            <h2 style={styles.rewardTitle}>Family Rewards Dashboard</h2>
            <p style={styles.rewardSubtitle}>Earn points by completing assigned household chores</p>
          </div>
        </div>
        <div style={styles.rewardStatsGrid}>
          <div style={styles.statBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Star size={18} color="var(--color-accent, #FB8C00)" />
              <Star size={18} color="#FB8C00" />
              <span style={styles.statLabel}>Total Completed Points</span>
            </div>
            <span style={styles.statValueText}>{totalEarnedPoints} PTS</span>
          </div>
          <div style={styles.statBox}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Clock size={18} color="var(--color-secondary, #42A5F5)" />
              <span style={styles.statLabel}>Available Pending Points</span>
            </div>
            <span style={{ ...styles.statValueText, color: 'var(--color-secondary, #42A5F5)' }}>{pendingPoints} PTS</span>
              <Clock size={18} color="#42A5F5" />
              <span style={styles.statLabel}>Available Pending Points</span>
            </div>
            <span style={{ ...styles.statValueText, color: '#42A5F5' }}>{pendingPoints} PTS</span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div style={styles.filterBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary, #757575)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#757575' }}>
          <Filter size={16} />
          <span style={{ fontSize: 14, fontWeight: 500 }}>Filter Status:</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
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

      {/* Chores List Checklist */}
      <div style={styles.choreList}>
        {filteredChores.length === 0 ? (
          <div style={styles.emptyState}>
            <p style={{ margin: 0, color: 'var(--text-secondary, #757575)' }}>No chores found for this status.</p>
            <p style={{ margin: 0, color: '#757575' }}>No chores found for this status.</p>
          </div>
        ) : (
          filteredChores.map((chore) => {
            const isCompleted = chore.status === 'Completed';
            const isInProgress = chore.status === 'In Progress';

            return (
              <motion.div 
                key={chore.id} 
                style={styles.choreCard}
                whileHover={{ y: -1 }}
                transition={{ duration: 0.15 }}
              >
                <div style={styles.choreLeft}>
                  <motion.button 
                    whileTap={{ scale: 0.85 }}
                    onClick={() => handleStatusToggle(chore)}
                    style={styles.iconToggleButton}
                    title="Click to advance status"
                    aria-label={`Mark status for ${chore.title}`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 size={24} color="var(--color-primary, #2E7D32)" />
                    ) : isInProgress ? (
                      <Clock size={24} color="var(--color-accent, #FB8C00)" />
                    ) : (
                      <Circle size={24} color="var(--text-secondary, #757575)" />
                    )}
                  </motion.button>
              <div key={chore.id} style={styles.choreCard}>
                <div style={styles.choreLeft}>
                  <button 
                    onClick={() => handleStatusToggle(chore)}
                    style={styles.iconToggleButton}
                    title="Click to advance status"
                  >
                    {isCompleted ? (
                      <CheckCircle2 size={24} color="#2E7D32" />
                    ) : isInProgress ? (
                      <Clock size={24} color="#FB8C00" />
                    ) : (
                      <Circle size={24} color="#757575" />
                    )}
                  </button>
                  <div>
                    <h3 style={{
                      ...styles.choreTaskTitle,
                      textDecoration: isCompleted ? 'line-through' : 'none',
                      color: isCompleted ? 'var(--text-secondary, #757575)' : 'var(--text-primary, #212121)'
                      color: isCompleted ? '#757575' : '#212121'
                    }}>
                      {chore.title}
                    </h3>
                    <div style={styles.choreMeta}>
                      <span style={styles.metaItem}>
                        <User size={14} style={{ marginRight: 4 }} />
                        {chore.assignedTo || 'Unassigned'}
                      </span>
                      {chore.dueDate && (
                        <span style={styles.metaItem}>
                          <Clock size={14} style={{ marginRight: 4, color: 'var(--color-accent, #FB8C00)' }} />
                        {chore.assignedTo}
                      </span>
                      {chore.dueDate && (
                        <span style={styles.metaItem}>
                          <AlertCircle size={14} style={{ marginRight: 4, color: '#FB8C00' }} />
                          Due: {chore.dueDate}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={styles.choreRight}>
                  {/* Status Indicator */}
                  <span style={{
                    ...styles.statusBadge,
                    backgroundColor: isCompleted ? 'rgba(46, 125, 50, 0.12)' : isInProgress ? 'rgba(251, 140, 0, 0.12)' : 'var(--bg-surface-subtle, #FAFAFA)',
                    color: isCompleted ? 'var(--color-primary, #2E7D32)' : isInProgress ? 'var(--color-accent, #FB8C00)' : 'var(--text-secondary, #757575)',
                    borderColor: isCompleted ? 'var(--color-primary, #A5D6A7)' : isInProgress ? 'var(--color-accent, #FFE0B2)' : 'var(--border-color, #E0E0E0)'
                  }}>
                    {chore.status}
                  </span>

                  {/* Points Badge */}
                  <div style={styles.pointsBadge}>
                    <Star size={14} fill="currentColor" />
                    <span>+{chore.points} PTS</span>
                  </div>
                </div>
              </motion.div>
                  <span style={{
                    ...styles.statusBadge,
                    backgroundColor: isCompleted ? '#E8F5E9' : isInProgress ? '#FFF3E0' : '#FAFAFA',
                    color: isCompleted ? '#2E7D32' : isInProgress ? '#FB8C00' : '#757575',
                    borderColor: isCompleted ? '#A5D6A7' : isInProgress ? '#FFE0B2' : '#E0E0E0'
                  }}>
                    {chore.status}
                  </span>
                  <div style={styles.pointsBadge}>
                    <Star size={14} color="#FB8C00" fill="#FB8C00" />
                    <span>+{chore.points} PTS</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Assign New Chore Modal */}
      {isModalOpen && (
        <div style={styles.modalOverlay} onClick={() => setIsModalOpen(false)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2 style={styles.modalTitle}>Assign New Chore</h2>
      {/* Modal: Create Chore */}
      {isModalOpen && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalContent}>
            <h2 style={styles.modalTitle}>Assign New Chore Task</h2>
            <form onSubmit={handleCreateChore}>
              <div style={styles.formGroup}>
                <label style={styles.label}>Chore Title</label>
                <input
                  type="text"
                  placeholder="e.g. Clean Kitchen, Walk the Dog"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={styles.input}
                  required
                  autoFocus
                  required
                  placeholder="e.g., Clean Kitchen & Load Dishwasher"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Assign To (Member Name)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Alex"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  style={styles.input}
                />
              </div>

              <div style={styles.formRow}>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.label}>Assign To (Family Member)</label>
                  <input
                    type="text"
                    placeholder="e.g. Sarah, Alex"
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
                    max="100"
                    value={points}
                    onChange={(e) => setPoints(e.target.value)}
                    style={styles.input}
                    required
                  />
                </div>
              </div>

              <div style={styles.formRow}>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.label}>Household FamilyID</label>
                  <input
                    type="text"
                    value={familyId || 'FAM-DEFAULT'}
                    disabled
                    style={styles.input}
                  <label style={styles.label}>Reward Points</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={points}
                    onChange={(e) => setPoints(e.target.value)}
                    style={styles.input}
                  />
                </div>
                <div style={{ ...styles.formGroup, flex: 1 }}>
                  <label style={styles.label}>Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    style={styles.input}
                  />
                </div>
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
                  Save Chore
                </motion.button>
                <button type="submit" style={styles.primaryButton}>
                  Save Chore
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// Inline Style Object adhering strictly to Design System Tokens
const styles = {
  container: {
    padding: '24px',
    backgroundColor: 'transparent',
    minHeight: '100%',
    backgroundColor: '#F5F5F5',
    minHeight: '100vh',
    fontFamily: 'Inter, system-ui, sans-serif'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '12px'
    marginBottom: '24px'
  },
  title: {
    fontSize: '24px',
    fontWeight: '700',
    color: 'var(--text-primary, #212121)',
    color: '#212121',
    margin: 0
  },
  subtitle: {
    fontSize: '14px',
    color: 'var(--text-secondary, #757575)',
    color: '#757575',
    marginTop: '4px',
    margin: 0
  },
  primaryButton: {
    backgroundColor: 'var(--color-primary, #2E7D32)',
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 16px',
    fontWeight: '600',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    fontSize: '14px'
  },
  secondaryButton: {
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    border: '1px solid var(--border-color, #E0E0E0)',
    backgroundColor: '#FAFAFA',
    color: '#212121',
    border: '1px solid #E0E0E0',
    borderRadius: '8px',
    padding: '10px 16px',
    fontWeight: '600',
    cursor: 'pointer',
    fontSize: '14px'
  },
  rewardCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '12px',
    padding: '20px',
    border: '1px solid var(--border-color, #E0E0E0)',
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    padding: '20px',
    border: '1px solid #E0E0E0',
    marginBottom: '24px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
  },
  rewardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px'
  },
  rewardIconBadge: {
    backgroundColor: 'rgba(46, 125, 50, 0.12)',
    backgroundColor: '#E8F5E9',
    padding: '10px',
    borderRadius: '10px'
  },
  rewardTitle: {
    fontSize: '18px',
    fontWeight: '600',
    color: 'var(--text-primary, #212121)',
    color: '#212121',
    margin: 0
  },
  rewardSubtitle: {
    fontSize: '13px',
    color: 'var(--text-secondary, #757575)',
    color: '#757575',
    margin: 0
  },
  rewardStatsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '16px'
  },
  statBox: {
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E0E0E0)',
    backgroundColor: '#FAFAFA',
    border: '1px solid #E0E0E0',
    borderRadius: '8px',
    padding: '12px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px'
  },
  statLabel: {
    fontSize: '13px',
    color: 'var(--text-secondary, #757575)',
    color: '#757575',
    fontWeight: '500'
  },
  statValueText: {
    fontSize: '20px',
    fontWeight: '700',
    color: 'var(--color-primary, #2E7D32)'
    color: '#2E7D32'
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
    border: '1px solid var(--border-color, #E0E0E0)',
    color: 'var(--text-secondary, #757575)',
    backgroundColor: '#FFFFFF',
    border: '1px solid #E0E0E0',
    color: '#757575',
    borderRadius: '20px',
    padding: '6px 14px',
    fontSize: '13px',
    cursor: 'pointer',
    fontWeight: '500'
  },
  filterChipActive: {
    backgroundColor: 'var(--color-primary, #2E7D32)',
    color: '#FFFFFF',
    borderColor: 'var(--color-primary, #2E7D32)'
    backgroundColor: '#2E7D32',
    color: '#FFFFFF',
    borderColor: '#2E7D32'
  },
  choreList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px'
  },
  choreCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '10px',
    border: '1px solid var(--border-color, #E0E0E0)',
    backgroundColor: '#FFFFFF',
    borderRadius: '10px',
    border: '1px solid #E0E0E0',
    padding: '16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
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
    fontSize: '15px',
    fontWeight: '600',
    margin: 0
  },
  choreMeta: {
    display: 'flex',
    gap: '16px',
    marginTop: '4px'
  },
  metaItem: {
    fontSize: '12px',
    color: 'var(--text-secondary, #757575)',
    color: '#757575',
    display: 'flex',
    alignItems: 'center'
  },
  choreRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  statusBadge: {
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '600',
    border: '1px solid'
  },
  pointsBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: 'rgba(251, 140, 0, 0.12)',
    color: 'var(--color-accent, #FB8C00)',
    backgroundColor: '#FFF8E1',
    color: '#FB8C00',
    padding: '4px 10px',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '700',
    border: '1px solid var(--color-accent, #FFE0B2)'
  },
  emptyState: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    padding: '32px',
    textAlign: 'center',
    borderRadius: '10px',
    border: '1px dashed var(--border-color, #E0E0E0)'
    border: '1px solid #FFE0B2'
  },
  emptyState: {
    backgroundColor: '#FFFFFF',
    padding: '32px',
    textAlign: 'center',
    borderRadius: '10px',
    border: '1px dashed #E0E0E0'
  },
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10000,
    backdropFilter: 'blur(3px)'
  },
  modalContent: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '16px',
    width: '100%',
    maxWidth: '480px',
    padding: '24px',
    boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
    border: '1px solid var(--border-color, #E0E0E0)'
    backgroundColor: 'rgba(0,0,0,0.4)',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    width: '100%',
    maxWidth: '480px',
    padding: '24px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
  },
  modalTitle: {
    fontSize: '18px',
    fontWeight: '700',
    color: 'var(--text-primary, #212121)',
    color: '#212121',
    marginBottom: '16px',
    marginTop: 0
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
    fontSize: '13px',
    fontWeight: '600',
    color: 'var(--text-primary, #212121)'
    color: '#212121'
  },
  input: {
    padding: '10px 12px',
    borderRadius: '6px',
    border: '1px solid var(--border-color, #E0E0E0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%'
    border: '1px solid #E0E0E0',
    backgroundColor: '#FAFAFA',
    fontSize: '14px',
    outline: 'none'
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '20px'
  }
};