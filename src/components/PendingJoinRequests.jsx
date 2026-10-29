import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  writeBatch, 
  doc, 
  updateDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { 
  UserCheck, 
  UserX, 
  UserPlus, 
  Mail
} from 'lucide-react';

export default function PendingJoinRequests({ familyId: propFamilyId }) {
  const { userProfile, currentUser } = useAuth();
  const { showSuccess, showError } = useToast();

  const targetFamilyId = propFamilyId || userProfile?.familyId || userProfile?.FamilyID;
  const isAdmin = userProfile?.role === 'Admin' || userProfile?.role === 'Parent';

  const [requests, setRequests] = useState([]);
  const [processingId, setProcessingId] = useState(null);

  // Real-time listener for pending household join requests
  useEffect(() => {
    if (!targetFamilyId || !isAdmin) return;

    const q = query(
      collection(db, 'joinRequests'),
      where('familyId', '==', targetFamilyId),
      where('status', '==', 'pending')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetched = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setRequests(fetched);
      },
      (error) => {
        console.warn('Pending join requests query error:', error);
      }
    );

    return () => unsubscribe();
  }, [targetFamilyId, isAdmin]);

  if (!isAdmin || requests.length === 0) {
    return null;
  }

  // Handle Approve Member with atomic writeBatch
  const handleApprove = async (request) => {
    if (!targetFamilyId) {
      showError('Household ID is missing or invalid. Cannot approve request.');
      return;
    }

    const applicantUid = request.userId;
    if (!applicantUid) {
      showError('Applicant UID missing from join request.');
      return;
    }

    setProcessingId(request.id);
    try {
      const batch = writeBatch(db);

      // 1. joinRequests/{requestId} updates to { status: 'approved', approvedAt: serverTimestamp() }
      const requestRef = doc(db, 'joinRequests', request.id);
      batch.update(requestRef, {
        status: 'approved',
        approvedAt: serverTimestamp(),
      });

      // 2. users/{applicantUid} updates to { familyId: targetFamilyId, FamilyID: targetFamilyId, role: 'Member', updatedAt: serverTimestamp() }
      const userRef = doc(db, 'users', applicantUid);
      batch.update(userRef, {
        familyId: targetFamilyId,
        FamilyID: targetFamilyId,
        role: 'Member',
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showSuccess(`Approved ${request.fullName || 'Member'} into household ${targetFamilyId}! 🎉`);
    } catch (err) {
      console.error('Approval batch failed:', err);
      showError('Failed to approve member: ' + (err.message || 'Permission denied'));
    } finally {
      setProcessingId(null);
    }
  };

  // Handle Decline Request
  const handleDecline = async (request) => {
    setProcessingId(request.id);
    try {
      const requestRef = doc(db, 'joinRequests', request.id);
      await updateDoc(requestRef, {
        status: 'rejected',
        reviewedBy: currentUser?.uid || 'admin',
        updatedAt: serverTimestamp(),
      });

      showSuccess(`Declined request from ${request.fullName || 'Applicant'}.`);
    } catch (err) {
      console.error('Decline failed:', err);
      showError('Failed to decline request: ' + (err.message || 'Firestore error'));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <section
      role="region"
      aria-label="Pending household join requests"
      style={{
        backgroundColor: 'var(--bg-surface, #FFFFFF)',
        borderRadius: '16px',
        border: '2px solid rgba(251, 140, 0, 0.4)',
        boxShadow: '0 8px 24px -4px rgba(251, 140, 0, 0.12)',
        padding: '18px 20px',
        marginBottom: '24px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '10px',
              backgroundColor: 'rgba(251, 140, 0, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FB8C00',
            }}
          >
            <UserPlus size={20} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
              Pending Household Join Requests
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Review and approve prospective family members requesting access to household <strong>{targetFamilyId}</strong>.
            </p>
          </div>
        </div>

        <span
          style={{
            fontSize: '12px',
            fontWeight: 700,
            backgroundColor: '#FB8C00',
            color: '#FFFFFF',
            padding: '3px 10px',
            borderRadius: '20px',
          }}
        >
          {requests.length} Pending
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <AnimatePresence>
          {requests.map((req) => {
            const isProcessing = processingId === req.id;
            const initials = (req.fullName || 'FM')
              .split(' ')
              .map((n) => n[0])
              .join('')
              .substring(0, 2)
              .toUpperCase();

            return (
              <motion.div
                key={req.id}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                  border: '1px solid var(--border-color, #E2E8F0)',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '50%',
                      backgroundColor: 'var(--color-primary, #2E7D32)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '13px',
                      flexShrink: 0,
                    }}
                  >
                    {initials}
                  </div>

                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                      {req.fullName}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                      <Mail size={12} />
                      <span>{req.email}</span>
                      <span>·</span>
                      <span style={{ color: '#FB8C00', fontWeight: 600 }}>Role: {req.requestedRole || 'Member'}</span>
                    </div>
                  </div>
                </div>

                {/* Actions: Approve / Decline */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => handleApprove(req)}
                    disabled={isProcessing}
                    aria-label={`Approve ${req.fullName}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 14px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--color-primary, #2E7D32)',
                      color: '#FFFFFF',
                      border: 'none',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: isProcessing ? 'wait' : 'pointer',
                      opacity: isProcessing ? 0.7 : 1,
                      boxShadow: '0 2px 8px rgba(46, 125, 50, 0.25)',
                    }}
                  >
                    <UserCheck size={16} />
                    <span>{isProcessing ? 'Approving...' : 'Approve Member'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDecline(req)}
                    disabled={isProcessing}
                    aria-label={`Decline ${req.fullName}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      backgroundColor: 'transparent',
                      color: '#EF4444',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: isProcessing ? 'wait' : 'pointer',
                      opacity: isProcessing ? 0.7 : 1,
                    }}
                  >
                    <UserX size={16} />
                    <span>Decline</span>
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </section>
  );
}
