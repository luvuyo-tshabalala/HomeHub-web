import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  Crown, 
  Medal, 
  Award, 
  Sparkles, 
  ChevronRight, 
  CheckCircle2, 
  Flame 
} from 'lucide-react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';

/**
 * ChoreLeaderboard Component & Dashboard Widget
 * Queries all family members sharing active familyId, sorted descending by rewardPoints / points.
 * Highlights Gold, Silver, Bronze badges, completed tasks, points, and interactive empty state.
 */
export default function ChoreLeaderboard({ familyId: propFamilyId }) {
  const navigate = useNavigate();
  const { userProfile, currentUser } = useAuth();
  const familyId = propFamilyId || userProfile?.familyId || userProfile?.FamilyID;

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(() => Boolean(familyId));

  useEffect(() => {
    if (!familyId) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('familyId', '==', familyId));
    const q2 = query(usersRef, where('FamilyID', '==', familyId));

    const handleDocs = (snap) => {
      const map = new Map();
      snap.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const pts = Number(data.rewardPoints ?? data.points ?? 0);
        const choresDone = Number(data.completedChoresCount ?? 0);
        const streakCount = Number(data.streak ?? 0);

        map.set(docSnap.id, {
          id: docSnap.id,
          fullName: data.fullName || data.displayName || data.email?.split('@')[0] || 'Member',
          role: data.role || 'Member',
          points: pts,
          rewardPoints: pts,
          completedChoresCount: choresDone,
          streak: streakCount,
          photoURL: data.photoURL || null,
          isCurrentUser: docSnap.id === (currentUser?.uid || userProfile?.uid),
        });
      });
      return map;
    };

    let map1 = new Map();
    let map2 = new Map();

    const merge = () => {
      const merged = new Map([...map1, ...map2]);
      const list = Array.from(merged.values());
      // Sort in descending order by rewardPoints / points
      list.sort((a, b) => b.points - a.points);
      setMembers(list);
      setLoading(false);
    };

    const unsub1 = onSnapshot(q1, (snap) => {
      map1 = handleDocs(snap);
      merge();
    }, (err) => {
      console.warn('Leaderboard familyId query warning:', err);
      setLoading(false);
    });

    const unsub2 = onSnapshot(q2, (snap) => {
      map2 = handleDocs(snap);
      merge();
    }, () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [familyId, currentUser, userProfile]);

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase();
  };

  const hasRecordedTasks = members.some((m) => m.points > 0 || m.completedChoresCount > 0);

  if (loading) {
    return (
      <div style={{ padding: '20px', backgroundColor: 'var(--bg-surface, #FFFFFF)', borderRadius: '16px', border: '1px solid var(--border-color, #E2E8F0)' }}>
        <div className="skeleton-shimmer" style={{ width: '40%', height: '20px', marginBottom: '12px' }} />
        <div className="skeleton-shimmer" style={{ width: '100%', height: '80px', borderRadius: '12px' }} />
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface, #FFFFFF)',
        borderRadius: '16px',
        border: '1px solid var(--border-color, #E2E8F0)',
        padding: '20px',
        boxShadow: '0 4px 18px rgba(0,0,0,0.03)',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      {/* Widget Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              backgroundColor: 'rgba(245, 158, 11, 0.14)',
              color: '#F59E0B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Crown size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: 'var(--text-primary, #212121)' }}>
              Chore Leaderboard
            </h2>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Top contributors & earned rewards
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/chores')}
          style={{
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
          }}
        >
          <span>View Chores</span>
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Interactive Empty State */}
      {!hasRecordedTasks ? (
        <div
          style={{
            padding: '24px 16px',
            borderRadius: '12px',
            backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
            border: '1px dashed var(--border-color, #CBD5E1)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Sparkles size={28} color="#F59E0B" style={{ opacity: 0.8 }} />
          <div>
            <h3 style={{ margin: '0 0 2px 0', fontSize: '14px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
              No tasks completed yet!
            </h3>
            <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Complete assigned household chores to earn reward points and climb the family podium.
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={() => navigate('/chores')}
            style={{
              marginTop: '6px',
              padding: '8px 16px',
              borderRadius: '8px',
              backgroundColor: 'var(--color-primary, #2E7D32)',
              color: '#FFFFFF',
              border: 'none',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <CheckCircle2 size={14} />
            <span>Check Off a Chore</span>
          </motion.button>
        </div>
      ) : (
        /* Ranked Members List */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {members.slice(0, 5).map((member, index) => {
            const rank = index + 1;
            const isGold = rank === 1;
            const isSilver = rank === 2;
            const isBronze = rank === 3;

            const badgeBg = isGold
              ? '#FEF3C7'
              : isSilver
              ? '#F1F5F9'
              : isBronze
              ? '#FFEDD5'
              : 'transparent';

            const badgeColor = isGold
              ? '#B45309'
              : isSilver
              ? '#475569'
              : isBronze
              ? '#C2410C'
              : 'var(--text-secondary, #757575)';

            return (
              <motion.div
                key={member.id}
                whileHover={{ scale: 1.005 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  backgroundColor: member.isCurrentUser
                    ? 'rgba(46, 125, 50, 0.07)'
                    : 'var(--bg-surface-subtle, #FAFAFA)',
                  border: member.isCurrentUser
                    ? '1.5px solid var(--color-primary, #2E7D32)'
                    : '1px solid var(--border-color, #E2E8F0)',
                  transition: 'background-color 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {/* Rank Badge */}
                  <div
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '8px',
                      backgroundColor: badgeBg,
                      color: badgeColor,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: '12px',
                      flexShrink: 0,
                    }}
                  >
                    {isGold ? (
                      <Crown size={15} color="#D97706" />
                    ) : isSilver ? (
                      <Medal size={15} color="#64748B" />
                    ) : isBronze ? (
                      <Award size={15} color="#C2410C" />
                    ) : (
                      `#${rank}`
                    )}
                  </div>

                  {/* Avatar / Photo with Initials Fallback */}
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '50%',
                      backgroundColor: isGold ? '#F59E0B' : 'var(--color-primary, #2E7D32)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '11px',
                      overflow: 'hidden',
                      flexShrink: 0,
                    }}
                  >
                    {member.photoURL ? (
                      <img
                        src={member.photoURL}
                        alt={member.fullName}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      getInitials(member.fullName)
                    )}
                  </div>

                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                      {member.fullName} {member.isCurrentUser ? <span style={{ color: 'var(--color-primary, #2E7D32)' }}>(You)</span> : ''}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                      <span>{member.completedChoresCount} completed</span>
                      {member.streak > 0 && (
                        <>
                          <span>·</span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', color: '#EA580C', fontWeight: 600 }}>
                            <Flame size={11} fill="#EA580C" /> {member.streak}d streak
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Points Total */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: '13px',
                      fontWeight: 800,
                      color: 'var(--color-primary, #2E7D32)',
                      backgroundColor: 'rgba(46, 125, 50, 0.1)',
                      padding: '3px 8px',
                      borderRadius: '8px',
                    }}
                  >
                    {member.points} PTS
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { ChoreLeaderboard };
