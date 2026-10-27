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
  Filter 
} from 'lucide-react';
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

export default function Health() {
  const { userProfile, currentUser } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();

  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID;
  const isAdmin = userProfile?.role === 'Admin' || userProfile?.role === 'Parent' || currentUser?.role === 'Admin' || currentUser?.role === 'Parent';

  const [records, setRecords] = useState([]);
  const [filterCategory, setFilterCategory] = useState('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // Form State
  const [title, setTitle] = useState('');
  const [member, setMember] = useState('');
  const [category, setCategory] = useState('Medication');
  const [status, setStatus] = useState('Active Medication');
  const [dosageSchedule, setDosageSchedule] = useState('');
  const [date, setDate] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Keyboard accessibility
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isModalOpen) {
        setIsModalOpen(false);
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
      // Sort by creation time descending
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

  const handleCreateRecord = async (e) => {
    e.preventDefault();

    if (!activeFamilyId) {
      showError('Please join or create a household before logging health records.');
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

    try {
      await addDoc(collection(db, 'healthRecords'), {
        familyId: activeFamilyId,
        FamilyID: activeFamilyId,
        title: trimmedTitle,
        member: trimmedMember,
        category,
        status,
        dosageSchedule: dosageSchedule.trim() || null,
        date: date || null,
        phone: phone.trim() || null,
        notes: notes.trim() || null,
        createdBy: user?.uid || '',
        createdByName: userProfile?.fullName || user?.displayName || 'Family Member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      showSuccess(`Health record "${trimmedTitle}" logged for ${trimmedMember}! 🎉`);

      // Reset form
      setTitle('');
      setMember('');
      setCategory('Medication');
      setStatus('Active Medication');
      setDosageSchedule('');
      setDate('');
      setPhone('');
      setNotes('');
      setIsModalOpen(false);
    } catch (err) {
      console.error('Add health record error:', err);
      showError('Failed to save health record: ' + (err.message || 'Firestore error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async (recordId, recordTitle) => {
    if (!window.confirm(`Are you sure you want to remove the health entry "${recordTitle}"?`)) {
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
      case 'Verified':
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

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                color: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                padding: '3px 8px',
                borderRadius: '6px',
              }}
            >
              Medical & Wellness
            </span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Household Hub: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{activeFamilyId || 'None'}</strong>
            </span>
          </div>
          <h1 style={styles.title}>Family Health Vault</h1>
          <p style={styles.subtitle}>
            Shared medical records, prescription care plans, allergies, appointments, and emergency contacts.
          </p>
        </div>

        {/* Both Admins and Members can log records */}
        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.95 }}
          style={styles.primaryButton} 
          onClick={() => setIsModalOpen(true)}
        >
          <Plus size={18} style={{ marginRight: 6 }} /> Log Health Record
        </motion.button>
      </div>

      {/* Summary Cards */}
      <div style={styles.overviewGrid}>
        <div style={styles.summaryCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ padding: '8px', borderRadius: '10px', backgroundColor: 'rgba(16, 185, 129, 0.12)', color: '#10B981' }}>
              <Pill size={20} />
            </div>
            <div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', fontWeight: 600 }}>Active Medications</span>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
                {records.filter(r => r.category === 'Medication').length}
              </h3>
            </div>
          </div>
        </div>

        <div style={styles.summaryCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ padding: '8px', borderRadius: '10px', backgroundColor: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6' }}>
              <CalendarIcon size={20} />
            </div>
            <div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', fontWeight: 600 }}>Appointments</span>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
                {records.filter(r => r.category === 'Appointment').length}
              </h3>
            </div>
          </div>
        </div>

        <div style={styles.summaryCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ padding: '8px', borderRadius: '10px', backgroundColor: 'rgba(239, 68, 68, 0.12)', color: '#EF4444' }}>
              <AlertTriangle size={20} />
            </div>
            <div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', fontWeight: 600 }}>Allergy Alerts</span>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
                {records.filter(r => r.category === 'Allergy').length}
              </h3>
            </div>
          </div>
        </div>

        <div style={styles.summaryCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ padding: '8px', borderRadius: '10px', backgroundColor: 'rgba(139, 92, 246, 0.12)', color: '#8B5CF6' }}>
              <Phone size={20} />
            </div>
            <div>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)', fontWeight: 600 }}>Emergency Contacts</span>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
                {records.filter(r => r.category === 'Emergency Contact').length}
              </h3>
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter Toolbar */}
      <div style={styles.filterBar}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary, #757575)' }}>
          <Filter size={16} />
          <span style={{ fontSize: 13, fontWeight: 600 }}>Filter Category:</span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {['All', 'Medication', 'Appointment', 'Allergy', 'Emergency Contact', 'General'].map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCategory(cat)}
              style={{
                ...styles.filterChip,
                ...(filterCategory === cat ? styles.filterChipActive : {})
              }}
            >
              {cat === 'All' ? 'All Records' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Records Grid */}
      <div style={styles.grid}>
        {filteredRecords.length === 0 ? (
          <div style={styles.emptyState}>
            <Heart size={40} color="#10B981" style={{ opacity: 0.6, marginBottom: '8px' }} />
            <h3 style={{ margin: '0 0 4px 0', fontSize: '16px', color: 'var(--text-primary, #212121)' }}>
              No health records found
            </h3>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary, #757575)', maxWidth: '400px' }}>
              Keep everyone in the household safe and informed. Tap "+ Log Health Record" above to record prescriptions, doctor visits, or allergies.
            </p>
          </div>
        ) : (
          filteredRecords.map((item) => {
            const catConfig = RECORD_CATEGORIES.find(c => c.value === item.category) || RECORD_CATEGORIES[4];
            const IconComponent = catConfig.icon;
            const chipStyle = getStatusChipStyle(item.status);
            const isDeleting = deletingId === item.id;
            const canDelete = isAdmin || item.createdBy === currentUser?.uid || item.createdBy === auth.currentUser?.uid;

            return (
              <motion.div
                key={item.id}
                whileHover={{ y: -2 }}
                style={styles.card}
              >
                <div style={styles.cardHeader}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '10px',
                        backgroundColor: `${catConfig.color}18`,
                        color: catConfig.color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <IconComponent size={20} />
                    </div>
                    <div>
                      <h3 style={styles.cardTitle}>{item.title}</h3>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                        <User size={12} />
                        <span>Member: <strong>{item.member}</strong></span>
                      </div>
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: '12px',
                      backgroundColor: chipStyle.bg,
                      color: chipStyle.color,
                      border: chipStyle.border,
                    }}
                  >
                    {item.status}
                  </span>
                </div>

                {/* Body Details */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '12px' }}>
                  {item.dosageSchedule && (
                    <div style={styles.detailRow}>
                      <span style={styles.detailLabel}>Dosage & Schedule:</span>
                      <strong style={styles.detailValue}>{item.dosageSchedule}</strong>
                    </div>
                  )}

                  {item.date && (
                    <div style={styles.detailRow}>
                      <span style={styles.detailLabel}>Date / Scheduled:</span>
                      <strong style={styles.detailValue}>{item.date}</strong>
                    </div>
                  )}

                  {item.phone && (
                    <div style={styles.detailRow}>
                      <span style={styles.detailLabel}>Phone / Contact:</span>
                      <a href={`tel:${item.phone}`} style={{ ...styles.detailValue, color: '#3B82F6', textDecoration: 'none' }}>
                        {item.phone}
                      </a>
                    </div>
                  )}

                  {item.notes && (
                    <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: 'var(--text-secondary, #757575)', lineHeight: 1.4, backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)', padding: '8px 10px', borderRadius: '8px' }}>
                      {item.notes}
                    </p>
                  )}
                </div>

                {/* Footer Meta & Delete */}
                <div style={styles.cardFooter}>
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                    Logged by {item.createdByName || 'Family Member'}
                  </span>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(item.id, item.title)}
                      disabled={isDeleting}
                      title="Delete record"
                      aria-label={`Delete ${item.title}`}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#EF4444',
                        cursor: isDeleting ? 'wait' : 'pointer',
                        padding: '4px',
                        display: 'flex',
                        alignItems: 'center',
                        opacity: isDeleting ? 0.4 : 0.8,
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Add Health Record Modal */}
      <AnimatePresence>
        {isModalOpen && (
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
                  <h2 style={styles.modalTitle}>Log Family Health Detail</h2>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                    Available to all household members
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

              <form onSubmit={handleCreateRecord}>
                <div style={styles.formRow}>
                  <div style={{ ...styles.formGroup, flex: 1 }}>
                    <label style={styles.label}>Family Member Name *</label>
                    <input
                      type="text"
                      placeholder="e.g., Sarah, Alex, Mom"
                      value={member}
                      onChange={(e) => setMember(e.target.value)}
                      style={styles.input}
                      required
                      autoFocus
                    />
                  </div>

                  <div style={{ ...styles.formGroup, flex: 1 }}>
                    <label style={styles.label}>Category</label>
                    <select
                      value={category}
                      onChange={(e) => {
                        const newCat = e.target.value;
                        setCategory(newCat);
                        if (newCat === 'Medication') setStatus('Active Medication');
                        else if (newCat === 'Appointment') setStatus('Upcoming Checkup');
                        else if (newCat === 'Allergy') setStatus('Allergy Alert');
                        else if (newCat === 'Emergency Contact') setStatus('Emergency Contact');
                        else setStatus('Routine Care');
                      }}
                      style={styles.select}
                    >
                      {RECORD_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Record Title / Description *</label>
                  <input
                    type="text"
                    placeholder="e.g., Amoxicillin 250mg, Pediatric Annual Exam, Peanut Allergy"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    style={styles.input}
                    required
                  />
                </div>

                <div style={styles.formRow}>
                  <div style={{ ...styles.formGroup, flex: 1 }}>
                    <label style={styles.label}>Status Tag</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      style={styles.select}
                    >
                      <option value="Active Medication">Active Medication (Green)</option>
                      <option value="Upcoming Checkup">Upcoming Checkup (Blue)</option>
                      <option value="Allergy Alert">Allergy Alert (Red)</option>
                      <option value="Refill Due Soon">Refill Due Soon (Orange)</option>
                      <option value="Verified">Verified / Up to Date</option>
                      <option value="Routine Care">Routine Care</option>
                    </select>
                  </div>

                  {category === 'Medication' && (
                    <div style={{ ...styles.formGroup, flex: 1 }}>
                      <label style={styles.label}>Dosage Schedule</label>
                      <input
                        type="text"
                        placeholder="e.g. 1 tablet twice daily"
                        value={dosageSchedule}
                        onChange={(e) => setDosageSchedule(e.target.value)}
                        style={styles.input}
                      />
                    </div>
                  )}

                  {category === 'Appointment' && (
                    <div style={{ ...styles.formGroup, flex: 1 }}>
                      <label style={styles.label}>Appointment Date</label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        style={styles.input}
                      />
                    </div>
                  )}

                  {category === 'Emergency Contact' && (
                    <div style={{ ...styles.formGroup, flex: 1 }}>
                      <label style={styles.label}>Phone Number</label>
                      <input
                        type="tel"
                        placeholder="e.g. +1 (555) 019-2834"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        style={styles.input}
                      />
                    </div>
                  )}
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Additional Notes & Details (Optional)</label>
                  <textarea
                    rows={3}
                    placeholder="e.g., Dr. Peterson office, clinic room 204, take with food, triggers hives..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    style={{ ...styles.input, resize: 'vertical' }}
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
                    disabled={submitting}
                    style={styles.primaryButton}
                  >
                    {submitting ? 'Saving...' : 'Save Health Record'}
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
    backgroundColor: '#10B981',
    color: '#FFFFFF',
    border: 'none',
    borderRadius: '10px',
    padding: '10px 16px',
    fontWeight: '700',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '13px',
    boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)',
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
  overviewGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '14px',
    marginBottom: '24px',
  },
  summaryCard: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    border: '1px solid var(--border-color, #E2E8F0)',
    borderRadius: '14px',
    padding: '14px 16px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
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
    backgroundColor: '#10B981',
    color: '#FFFFFF',
    borderColor: '#10B981'
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
    gap: '16px',
  },
  card: {
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    borderRadius: '16px',
    border: '1px solid var(--border-color, #E2E8F0)',
    padding: '18px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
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
    fontSize: '15px',
    fontWeight: '700',
    color: 'var(--text-primary, #212121)',
    margin: '0 0 2px 0',
  },
  detailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '12px',
    gap: '8px',
  },
  detailLabel: {
    color: 'var(--text-secondary, #757575)',
  },
  detailValue: {
    color: 'var(--text-primary, #212121)',
    fontWeight: 600,
    textAlign: 'right',
  },
  cardFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: '14px',
    paddingTop: '10px',
    borderTop: '1px solid var(--border-color, #F1F5F9)',
  },
  emptyState: {
    gridColumn: '1 / -1',
    backgroundColor: 'var(--bg-surface, #FFFFFF)',
    padding: '48px 20px',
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
    maxWidth: '520px',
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
    marginBottom: '14px',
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
    fontSize: '13px',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%'
  },
  select: {
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid var(--border-color, #E2E8F0)',
    backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
    color: 'var(--text-primary, #212121)',
    fontSize: '13px',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
    cursor: 'pointer',
  },
  modalActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '10px',
    marginTop: '20px'
  }
};
