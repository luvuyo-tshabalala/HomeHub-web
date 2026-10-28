import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Heart, 
  Pill, 
  Calendar as CalendarIcon, 
  AlertTriangle, 
  Phone, 
  Activity, 
  Plus, 
  User, 
  X, 
  Trash2, 
  Edit3, 
  Filter, 
  Clock, 
  ShieldAlert 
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
  serverTimestamp 
} from 'firebase/firestore';
import { db, auth } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const RECORD_CATEGORIES = [
  { value: 'Medication', label: 'Medication Schedule', icon: Pill, color: '#10B981' },
  { value: 'Appointment', label: 'Doctor Appointment', icon: CalendarIcon, color: '#3B82F6' },
  { value: 'Allergy', label: 'Allergy & Reaction', icon: AlertTriangle, color: '#EF4444' },
  { value: 'Emergency Contact', label: 'Emergency Contact', icon: Phone, color: '#8B5CF6' },
  { value: 'General', label: 'General Health Note', icon: Activity, color: '#F59E0B' },
];

const STATUS_OPTIONS = [
  'Active Medication',
  'Upcoming Checkup',
  'Allergy Alert',
  'Refill Due Soon',
  'Verified Routine',
  'Archived / Completed'
];

const PRIORITY_OPTIONS = ['Normal', 'Medium', 'High'];

export default function Health() {
  const { userProfile } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();

  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID;

  const [records, setRecords] = useState([]);
  const [familyMembers, setFamilyMembers] = useState([]);
  const [filterCategory, setFilterCategory] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Form State
  const [title, setTitle] = useState('');
  const [member, setMember] = useState('');
  const [category, setCategory] = useState('Medication');
  const [status, setStatus] = useState('Active Medication');
  const [priority, setPriority] = useState('Normal');
  const [dosageSchedule, setDosageSchedule] = useState('');
  const [date, setDate] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingRecordId(null);
  };

  // Keyboard accessibility
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isModalOpen) {
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen]);

  // Real-time synchronization of health records scoped to active familyId
  useEffect(() => {
    if (!activeFamilyId) return;

    const healthRef = collection(db, 'healthRecords');
    const q1 = query(healthRef, where('familyId', '==', activeFamilyId));
    const q2 = query(healthRef, where('FamilyID', '==', activeFamilyId));

    const handleSnapshot = (snap) => {
      const map = new Map();
      snap.docs.forEach((d) => {
        map.set(d.id, { id: d.id, ...d.data() });
      });
      return map;
    };

    let map1 = new Map();
    let map2 = new Map();

    const mergeAndSet = () => {
      const merged = new Map([...map1, ...map2]);
      const list = Array.from(merged.values());
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setRecords(list);
    };

    const unsub1 = onSnapshot(
      q1,
      (snap) => {
        map1 = handleSnapshot(snap);
        mergeAndSet();
      },
      (err) => console.warn('Health records listener error (familyId):', err)
    );

    const unsub2 = onSnapshot(
      q2,
      (snap) => {
        map2 = handleSnapshot(snap);
        mergeAndSet();
      },
      (err) => console.warn('Health records listener error (FamilyID):', err)
    );

    return () => {
      unsub1();
      unsub2();
    };
  }, [activeFamilyId]);

  // Real-time listener for household member names
  useEffect(() => {
    if (!activeFamilyId) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('familyId', '==', activeFamilyId));
    const q2 = query(usersRef, where('FamilyID', '==', activeFamilyId));

    const handleUsersSnap = (docs) => {
      const memberNames = new Set();
      docs.forEach((d) => {
        const data = d.data();
        const name = data.fullName || data.displayName || data.email?.split('@')[0];
        if (name) memberNames.add(name);
      });
      setFamilyMembers(Array.from(memberNames));
    };

    let usersMap1 = new Map();
    let usersMap2 = new Map();

    const mergeUsers = () => {
      const merged = Array.from(new Map([...usersMap1, ...usersMap2]).values());
      handleUsersSnap(merged);
    };

    const unsubU1 = onSnapshot(q1, (snap) => {
      snap.docs.forEach((d) => usersMap1.set(d.id, d));
      mergeUsers();
    }, () => {});

    const unsubU2 = onSnapshot(q2, (snap) => {
      snap.docs.forEach((d) => usersMap2.set(d.id, d));
      mergeUsers();
    }, () => {});

    return () => {
      unsubU1();
      unsubU2();
    };
  }, [activeFamilyId]);

  const handleOpenCreateModal = () => {
    setEditingRecordId(null);
    setTitle('');
    setMember(userProfile?.fullName || '');
    setCategory('Medication');
    setStatus('Active Medication');
    setPriority('Normal');
    setDosageSchedule('');
    setDate('');
    setPhone('');
    setNotes('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (rec) => {
    setEditingRecordId(rec.id);
    setTitle(rec.title || '');
    setMember(rec.member || '');
    setCategory(rec.category || 'Medication');
    setStatus(rec.status || 'Active Medication');
    setPriority(rec.priority || 'Normal');
    setDosageSchedule(rec.dosageSchedule || '');
    setDate(rec.date || '');
    setPhone(rec.phone || '');
    setNotes(rec.notes || '');
    setIsModalOpen(true);
  };

  // Shared Admin & Member input: saves or updates record
  const handleSaveRecord = async (e) => {
    e.preventDefault();

    if (!activeFamilyId) {
      showError('Please join or create a household before managing health records.');
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedMember = member.trim();

    if (!trimmedTitle || !trimmedMember) {
      showWarning('Record title and family member name are required.');
      return;
    }

    setSubmitting(true);
    const user = auth.currentUser;

    const payload = {
      familyId: activeFamilyId,
      FamilyID: activeFamilyId,
      title: trimmedTitle,
      member: trimmedMember,
      category,
      status,
      priority,
      dosageSchedule: dosageSchedule.trim() || null,
      date: date || null,
      phone: phone.trim() || null,
      notes: notes.trim() || null,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingRecordId) {
        // Update existing record
        await updateDoc(doc(db, 'healthRecords', editingRecordId), {
          ...payload,
          lastEditedBy: user?.uid || '',
          lastEditedByName: userProfile?.fullName || user?.displayName || 'Household Member',
        });
        showSuccess(`Health record "${trimmedTitle}" updated successfully!`);
      } else {
        // Create new record
        await addDoc(collection(db, 'healthRecords'), {
          ...payload,
          createdBy: user?.uid || '',
          createdByName: userProfile?.fullName || user?.displayName || 'Household Member',
          createdAt: serverTimestamp(),
        });
        showSuccess(`Health record "${trimmedTitle}" logged for ${trimmedMember}! 🎉`);
      }

      handleCloseModal();
    } catch (err) {
      console.error('Save health record error:', err);
      showError('Failed to save health record: ' + (err.message || 'Firestore error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async (recordId, recordTitle) => {
    if (!window.confirm(`Are you sure you want to delete the health entry "${recordTitle}"?`)) {
      return;
    }

    setDeletingId(recordId);
    try {
      await deleteDoc(doc(db, 'healthRecords', recordId));
      showSuccess(`Health record "${recordTitle}" deleted.`);
    } catch (err) {
      console.error('Delete health record error:', err);
      showError('Failed to delete record: ' + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredRecords = records.filter((r) => {
    if (filterCategory === 'All') return true;
    return r.category === filterCategory;
  });

  const getStatusChipStyle = (statusVal) => {
    switch (statusVal) {
      case 'Active Medication':
      case 'Verified Routine':
        return { bg: 'rgba(16, 185, 129, 0.12)', color: '#059669', border: '1px solid rgba(16, 185, 129, 0.3)' };
      case 'Upcoming Checkup':
        return { bg: 'rgba(59, 130, 246, 0.12)', color: '#2563EB', border: '1px solid rgba(59, 130, 246, 0.3)' };
      case 'Allergy Alert':
        return { bg: 'rgba(239, 68, 68, 0.12)', color: '#DC2626', border: '1px solid rgba(239, 68, 68, 0.3)' };
      case 'Refill Due Soon':
        return { bg: 'rgba(245, 158, 11, 0.12)', color: '#D97706', border: '1px solid rgba(245, 158, 11, 0.3)' };
      default:
        return { bg: 'var(--bg-surface-subtle, #FAFAFA)', color: 'var(--text-secondary, #757575)', border: '1px solid var(--border-color, #E2E8F0)' };
    }
  };

  const getPriorityStyle = (pVal) => {
    switch (pVal) {
      case 'High':
        return { bg: '#FEE2E2', color: '#B91C1C', border: '1px solid #FCA5A5' };
      case 'Medium':
        return { bg: '#FEF3C7', color: '#B45309', border: '1px solid #FCD34D' };
      default:
        return { bg: 'rgba(46, 125, 50, 0.08)', color: 'var(--color-primary, #2E7D32)', border: '1px solid rgba(46, 125, 50, 0.2)' };
    }
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={styles.badge}>Household Health Vault</span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Family: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{activeFamilyId || 'Not set'}</strong>
            </span>
          </div>
          <h1 style={styles.title}>Family Health & Medical Log</h1>
          <p style={styles.subtitle}>
            Shared record of medications, doctor appointments, allergy alerts, and emergency contacts.
          </p>
        </div>

        {/* Both Admin and Member accounts can log entries */}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleOpenCreateModal}
          style={styles.primaryButton}
          className="touch-target"
        >
          <Plus size={18} style={{ marginRight: '6px' }} />
          Log Health Record
        </motion.button>
      </div>

      {/* Category Filter Pills */}
      <div style={styles.filterBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary, #757575)' }}>
          <Filter size={16} />
          <span style={{ fontSize: '13px', fontWeight: 600 }}>Category:</span>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {['All', 'Medication', 'Appointment', 'Allergy', 'Emergency Contact', 'General'].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              className="touch-target"
              style={{
                ...styles.filterChip,
                ...(filterCategory === cat ? styles.filterChipActive : {}),
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Health Records Grid */}
      <div style={styles.recordsGrid}>
        {filteredRecords.length === 0 ? (
          <div style={styles.emptyState}>
            <Heart size={36} color="var(--color-primary, #2E7D32)" style={{ opacity: 0.5, marginBottom: '8px' }} />
            <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', color: 'var(--text-primary, #212121)' }}>
              No health records found
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary, #757575)' }}>
              {filterCategory === 'All'
                ? 'Click "Log Health Record" above to record prescriptions, appointments, or emergency contacts.'
                : `No records found in category "${filterCategory}".`}
            </p>
          </div>
        ) : (
          filteredRecords.map((record) => {
            const catObj = RECORD_CATEGORIES.find((c) => c.value === record.category) || RECORD_CATEGORIES[4];
            const Icon = catObj.icon;
            const chipStyle = getStatusChipStyle(record.status);
            const prioStyle = getPriorityStyle(record.priority);

            return (
              <motion.div
                key={record.id}
                whileHover={{ y: -2 }}
                style={styles.healthCard}
              >
                {/* Card Header */}
                <div style={styles.cardHeader}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '12px',
                        backgroundColor: `${catObj.color}15`,
                        color: catObj.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={20} />
                    </div>

                    <div>
                      <h3 style={styles.cardTitle}>{record.title}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                        <User size={13} color="var(--text-secondary, #757575)" />
                        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-primary, #2E7D32)' }}>
                          {record.member}
                        </span>
                        <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                          • {record.category}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions: Edit & Delete */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      onClick={() => handleOpenEditModal(record)}
                      title="Edit record"
                      aria-label="Edit record"
                      style={styles.iconBtn}
                    >
                      <Edit3 size={15} color="var(--text-secondary, #757575)" />
                    </button>
                    <button
                      onClick={() => handleDeleteRecord(record.id, record.title)}
                      disabled={deletingId === record.id}
                      title="Delete record"
                      aria-label="Delete record"
                      style={styles.iconBtn}
                    >
                      <Trash2 size={15} color="#EF4444" />
                    </button>
                  </div>
                </div>

                {/* Status Chips & Priority Badges */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', margin: '12px 0' }}>
                  {record.status && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: '20px',
                        backgroundColor: chipStyle.bg,
                        color: chipStyle.color,
                        border: chipStyle.border,
                      }}
                    >
                      {record.status}
                    </span>
                  )}

                  {record.priority && record.priority !== 'Normal' && (
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '6px',
                        backgroundColor: prioStyle.bg,
                        color: prioStyle.color,
                        border: prioStyle.border,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <ShieldAlert size={12} />
                      {record.priority} Priority
                    </span>
                  )}
                </div>

                {/* Specific Details */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
                  {record.dosageSchedule && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary, #212121)' }}>
                      <Clock size={14} color="var(--color-primary, #2E7D32)" />
                      <span><strong>Dosage/Schedule:</strong> {record.dosageSchedule}</span>
                    </div>
                  )}

                  {record.date && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary, #212121)' }}>
                      <CalendarIcon size={14} color="#3B82F6" />
                      <span><strong>Date/Time:</strong> {record.date}</span>
                    </div>
                  )}

                  {record.phone && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary, #212121)' }}>
                      <Phone size={14} color="#8B5CF6" />
                      <span>
                        <strong>Emergency Phone:</strong>{' '}
                        <a href={`tel:${record.phone}`} style={{ color: 'var(--color-secondary, #42A5F5)', textDecoration: 'none' }}>
                          {record.phone}
                        </a>
                      </span>
                    </div>
                  )}

                  {record.notes && (
                    <div style={{ marginTop: '4px', color: 'var(--text-secondary, #757575)', fontSize: '12.5px', lineHeight: 1.4 }}>
                      {record.notes}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Create / Edit Record Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div style={styles.modalOverlay} onClick={handleCloseModal}>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              style={styles.modalContent}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={styles.modalHeader}>
                <h3 style={styles.modalTitle}>
                  {editingRecordId ? 'Edit Health Record' : 'Log New Health Record'}
                </h3>
                <button onClick={handleCloseModal} style={styles.modalCloseBtn} aria-label="Close modal">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveRecord} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label style={styles.formLabel}>Title / Medication Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Amoxicillin 500mg, Pediatric Checkup, Peanut Allergy"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    style={styles.formInput}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={styles.formLabel}>Family Member *</label>
                    <input
                      type="text"
                      list="family-members-list"
                      required
                      placeholder="e.g. Sarah, Alex, Mom"
                      value={member}
                      onChange={(e) => setMember(e.target.value)}
                      style={styles.formInput}
                    />
                    <datalist id="family-members-list">
                      {familyMembers.map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label style={styles.formLabel}>Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      style={styles.formSelect}
                    >
                      {RECORD_CATEGORIES.map((cat) => (
                        <option key={cat.value} value={cat.value}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={styles.formLabel}>Status Badge</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      style={styles.formSelect}
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={styles.formLabel}>Priority Level</label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      style={styles.formSelect}
                    >
                      {PRIORITY_OPTIONS.map((pr) => (
                        <option key={pr} value={pr}>
                          {pr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label style={styles.formLabel}>Dosage & Schedule (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. 1 tablet twice daily with meals"
                    value={dosageSchedule}
                    onChange={(e) => setDosageSchedule(e.target.value)}
                    style={styles.formInput}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={styles.formLabel}>Date / Appointment Time</label>
                    <input
                      type="text"
                      placeholder="e.g. Tomorrow at 14:30 or 2026-11-04"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      style={styles.formInput}
                    />
                  </div>

                  <div>
                    <label style={styles.formLabel}>Emergency / Doctor Phone</label>
                    <input
                      type="tel"
                      placeholder="e.g. +27 82 123 4567"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      style={styles.formInput}
                    />
                  </div>
                </div>

                <div>
                  <label style={styles.formLabel}>Notes & Instructions (Optional)</label>
                  <textarea
                    rows={3}
                    placeholder="Additional clinical notes, warnings, or pharmacy address..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    style={{ ...styles.formInput, height: 'auto', padding: '10px 12px' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    style={styles.secondaryButton}
                    className="touch-target"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    style={styles.primaryButton}
                    className="touch-target"
                  >
                    {submitting ? 'Saving...' : editingRecordId ? 'Update Record' : 'Save Health Record'}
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
  recordsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
    gap: '16px',
  },
  healthCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '16px',
    padding: '16px 18px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: '10px',
  },
  cardTitle: {
    margin: 0,
    fontSize: '15px',
    fontWeight: 700,
    color: 'var(--text-primary, #212121)',
  },
  iconBtn: {
    width: '32px',
    height: '32px',
    borderRadius: '8px',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    border: '1px solid var(--border-color, #E2E8F0)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  },
  emptyState: {
    gridColumn: '1 / -1',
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
    boxSizing: 'border-box',
  },
  modalContent: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '18px',
    padding: '24px',
    maxWidth: '540px',
    width: '100%',
    maxHeight: '90vh',
    overflowY: 'auto',
    boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '18px',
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
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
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
