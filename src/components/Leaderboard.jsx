import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Crown, 
  Medal, 
  Award, 
  Sparkles, 
  Gift, 
  Gamepad2, 
  Film, 
  Pizza 
} from 'lucide-react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';

const REWARD_TIERS = [
  {
    points: 100,
    title: '1 hr Extra Gaming',
    icon: Gamepad2,
    color: '#3B82F6',
    description: 'Extra gaming, tablet, or streaming screen time.',
  },
  {
    points: 200,
    title: 'Choose Movie Night',
    icon: Film,
    color: '#8B5CF6',
    description: 'Pick the film and snacks for family movie night.',
  },
  {
    points: 300,
    title: 'Pick Friday Dinner',
    icon: Pizza,
    color: '#F59E0B',
    description: 'Choose takeout or favorite home-cooked Friday dinner.',
  },
  {
    points: 500,
    title: 'Special Outing / Toy',
    icon: Gift,
    color: '#EC4899',
    description: 'Weekend trip to amusement park or special wishlist reward.',
  },
];

export default function Leaderboard({ familyId: propFamilyId }) {
  const { userProfile, currentUser } = useAuth();
  const familyId = propFamilyId || userProfile?.familyId || userProfile?.FamilyID;

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(Boolean(familyId));

  // Real-time listener for family members and their live points
  useEffect(() => {
    if (!familyId) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('familyId', '==', familyId));
    const q2 = query(usersRef, where('FamilyID', '==', familyId));

    const handleDocs = (docs) => {
      const memberMap = new Map();

      docs.forEach((docSnap) => {
        const data = docSnap.data();
        memberMap.set(docSnap.id, {
          id: docSnap.id,
          fullName: data.fullName || data.displayName || data.email?.split('@')[0] || 'Member',
          role: data.role || 'Member',
          points: Number(data.rewardPoints ?? data.points) || 0,
          rewardPoints: Number(data.rewardPoints ?? data.points) || 0,
          completedChoresCount: Number(data.completedChoresCount) || 0,
          avatarBadge: data.avatarBadge || '🌟 Star Explorer',
          photoURL: data.photoURL || null,
          isCurrentUser: docSnap.id === (currentUser?.uid || userProfile?.uid),
        });
      });

      const list = Array.from(memberMap.values());
      // Sort descending by points
      list.sort((a, b) => b.points - a.points);
      setMembers(list);
      setLoading(false);
    };

    const unsub1 = onSnapshot(q1, (snap) => handleDocs(snap.docs), (err) => {
      console.warn('Leaderboard fetch warning:', err);
      setLoading(false);
    });

    const unsub2 = onSnapshot(q2, (snap) => handleDocs(snap.docs), () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [familyId, currentUser, userProfile]);

  const currentUserPoints = userProfile?.points || (members.find((m) => m.isCurrentUser)?.points || 0);

  // Top 3 for Podium
  const first = members[0] || null;
  const second = members[1] || null;
  const third = members[2] || null;

  const getInitials = (name) => {
    if (!name) return 'FM';
    return name.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase();
  };

  if (loading) {
    return (
      <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-secondary, #757575)' }}>
        <div className="skeleton-shimmer" style={{ width: '100%', height: '180px', borderRadius: '16px' }} />
      </div>
    );
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '16px 20px',
          borderRadius: '16px',
          backgroundColor: 'var(--bg-surface, #FFFFFF)',
          border: '1px solid var(--border-color, #E2E8F0)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              backgroundColor: 'rgba(251, 140, 0, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FB8C00',
            }}
          >
            <Crown size={24} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: 'var(--text-primary, #1E1B4B)' }}>
              Household Leaderboard
            </h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
              Compete, finish chores, earn reward points, and unlock special family privileges!
            </p>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: 'rgba(46, 125, 50, 0.08)',
            padding: '8px 14px',
            borderRadius: '12px',
            border: '1px solid rgba(46, 125, 50, 0.2)',
          }}
        >
          <Sparkles size={16} color="var(--color-primary, #2E7D32)" />
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-primary, #2E7D32)' }}>
            Your Balance: {currentUserPoints} PTS
          </span>
        </div>
      </div>

      {/* Top 3 Podium Display */}
      {members.length > 0 && (
        <section
          aria-label="Podium rankings"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            alignItems: 'flex-end',
            gap: '12px',
            padding: '24px 16px 12px 16px',
            backgroundColor: 'var(--bg-surface, #FFFFFF)',
            borderRadius: '16px',
            border: '1px solid var(--border-color, #E2E8F0)',
            boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
            minHeight: '260px',
          }}
        >
          {/* 2nd Place Podium (Left) */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {second ? (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.1 }}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}
              >
                <div
                  style={{
                    width: '46px',
                    height: '46px',
                    borderRadius: '50%',
                    backgroundColor: '#94A3B8',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '15px',
                    boxShadow: '0 4px 12px rgba(148, 163, 184, 0.4)',
                    border: '3px solid #E2E8F0',
                    marginBottom: '8px',
                    overflow: 'hidden',
                  }}
                >
                  {second.photoURL ? (
                    <img src={second.photoURL} alt={second.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    getInitials(second.fullName)
                  )}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)', textAlign: 'center', maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {second.fullName} {second.isCurrentUser ? '(You)' : ''}
                </div>
                <div style={{ fontSize: '11px', color: '#64748B', marginBottom: '8px' }}>
                  {second.avatarBadge}
                </div>
                <div
                  style={{
                    width: '100%',
                    height: '90px',
                    backgroundColor: '#F1F5F9',
                    borderRadius: '12px 12px 4px 4px',
                    border: '2px solid #CBD5E1',
                    borderBottom: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '2px',
                  }}
                >
                  <Medal size={22} color="#64748B" />
                  <span style={{ fontSize: '15px', fontWeight: 800, color: '#334155' }}>
                    {second.points} PTS
                  </span>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#64748B' }}>
                    #2 SILVER
                  </span>
                </div>
              </motion.div>
            ) : (
              <div style={{ height: '90px', width: '100%', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px dashed #CBD5E1' }} />
            )}
          </div>

          {/* 1st Place Podium (Center - Tallest) */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {first ? (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}
              >
                <div
                  style={{
                    width: '56px',
                    height: '56px',
                    borderRadius: '50%',
                    backgroundColor: '#F59E0B',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '18px',
                    boxShadow: '0 6px 18px rgba(245, 158, 11, 0.45)',
                    border: '4px solid #FEF3C7',
                    marginBottom: '8px',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <Crown size={22} color="#FFFFFF" style={{ position: 'absolute', top: '-14px', zIndex: 2 }} />
                  {first.photoURL ? (
                    <img src={first.photoURL} alt={first.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    getInitials(first.fullName)
                  )}
                </div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary, #212121)', textAlign: 'center', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {first.fullName} {first.isCurrentUser ? '(You)' : ''}
                </div>
                <div style={{ fontSize: '11px', color: '#B45309', fontWeight: 600, marginBottom: '8px' }}>
                  {first.avatarBadge}
                </div>
                <div
                  style={{
                    width: '100%',
                    height: '125px',
                    backgroundColor: '#FEF3C7',
                    borderRadius: '14px 14px 4px 4px',
                    border: '2px solid #F59E0B',
                    borderBottom: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  <Crown size={26} color="#D97706" />
                  <span style={{ fontSize: '18px', fontWeight: 900, color: '#B45309' }}>
                    {first.points} PTS
                  </span>
                  <span style={{ fontSize: '11px', fontWeight: 800, color: '#D97706', letterSpacing: '0.5px' }}>
                    👑 #1 GOLD
                  </span>
                </div>
              </motion.div>
            ) : (
              <div style={{ height: '125px', width: '100%', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px dashed #CBD5E1' }} />
            )}
          </div>

          {/* 3rd Place Podium (Right) */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {third ? (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.2 }}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    backgroundColor: '#CD7F32',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '14px',
                    boxShadow: '0 4px 12px rgba(205, 127, 50, 0.35)',
                    border: '3px solid #FFEDD5',
                    marginBottom: '8px',
                    overflow: 'hidden',
                  }}
                >
                  {third.photoURL ? (
                    <img src={third.photoURL} alt={third.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    getInitials(third.fullName)
                  )}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)', textAlign: 'center', maxWidth: '100px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {third.fullName} {third.isCurrentUser ? '(You)' : ''}
                </div>
                <div style={{ fontSize: '11px', color: '#9A3412', marginBottom: '8px' }}>
                  {third.avatarBadge}
                </div>
                <div
                  style={{
                    width: '100%',
                    height: '75px',
                    backgroundColor: '#FFEDD5',
                    borderRadius: '12px 12px 4px 4px',
                    border: '2px solid #F97316',
                    borderBottom: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '2px',
                  }}
                >
                  <Award size={20} color="#C2410C" />
                  <span style={{ fontSize: '14px', fontWeight: 800, color: '#9A3412' }}>
                    {third.points} PTS
                  </span>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#C2410C' }}>
                    #3 BRONZE
                  </span>
                </div>
              </motion.div>
            ) : (
              <div style={{ height: '75px', width: '100%', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px dashed #CBD5E1' }} />
            )}
          </div>
        </section>
      )}

      {/* Household Leaderboard Full Roster */}
      <section
        aria-label="Member rankings roster"
        style={{
          backgroundColor: 'var(--bg-surface, #FFFFFF)',
          borderRadius: '16px',
          border: '1px solid var(--border-color, #E2E8F0)',
          padding: '16px 20px',
          boxShadow: '0 4px 16px rgba(0,0,0,0.03)',
        }}
      >
        <h3 style={{ margin: '0 0 14px 0', fontSize: '15px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
          Family Roster Rankings
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {members.map((member, index) => {
            const rank = index + 1;
            const isTop3 = rank <= 3;
            const rankColor = rank === 1 ? '#F59E0B' : rank === 2 ? '#64748B' : rank === 3 ? '#C2410C' : 'var(--text-secondary, #757575)';

            return (
              <motion.div
                key={member.id}
                whileHover={{ scale: 1.005 }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: member.isCurrentUser ? 'rgba(46, 125, 50, 0.08)' : 'var(--bg-surface-subtle, #FAFAFA)',
                  border: member.isCurrentUser ? '1.5px solid var(--color-primary, #2E7D32)' : '1px solid var(--border-color, #E2E8F0)',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '28px',
                      height: '28px',
                      borderRadius: '8px',
                      backgroundColor: isTop3 ? `${rankColor}20` : 'transparent',
                      color: rankColor,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: '13px',
                    }}
                  >
                    #{rank}
                  </div>

                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      backgroundColor: member.role === 'Admin' ? 'var(--color-primary, #2E7D32)' : '#0284C7',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 700,
                      fontSize: '12px',
                      flexShrink: 0,
                      overflow: 'hidden',
                    }}
                  >
                    {member.photoURL ? (
                      <img src={member.photoURL} alt={member.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      getInitials(member.fullName)
                    )}
                  </div>

                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                      {member.fullName} {member.isCurrentUser ? <span style={{ color: 'var(--color-primary, #2E7D32)' }}>(You)</span> : ''}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                      <span>{member.avatarBadge}</span>
                      <span>·</span>
                      <span>{member.completedChoresCount} chores completed</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '10px',
                      backgroundColor: member.role === 'Admin' ? 'rgba(46, 125, 50, 0.12)' : 'rgba(2, 132, 199, 0.12)',
                      color: member.role === 'Admin' ? 'var(--color-primary, #2E7D32)' : '#0284C7',
                    }}
                  >
                    {member.role}
                  </span>

                  <span
                    style={{
                      fontSize: '14px',
                      fontWeight: 800,
                      color: 'var(--color-primary, #2E7D32)',
                      backgroundColor: 'rgba(46, 125, 50, 0.1)',
                      padding: '4px 10px',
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
      </section>

      {/* Reward Showcase: What points can be redeemed for */}
      <section
        aria-label="Household reward showcase"
        style={{
          backgroundColor: 'var(--bg-surface, #FFFFFF)',
          borderRadius: '16px',
          border: '1px solid var(--border-color, #E2E8F0)',
          padding: '20px',
          boxShadow: '0 4px 16px rgba(0,0,0,0.03)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <Gift size={20} color="#FB8C00" />
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
            Family Reward Showcase
          </h3>
        </div>
        <p style={{ margin: '0 0 16px 0', fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
          Work together to complete chores! Redeem earned points with parents for these household rewards:
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          {REWARD_TIERS.map((tier) => {
            const Icon = tier.icon;
            const isUnlocked = currentUserPoints >= tier.points;
            const progress = Math.min(100, Math.round((currentUserPoints / tier.points) * 100));

            return (
              <div
                key={tier.points}
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: isUnlocked ? 'rgba(46, 125, 50, 0.04)' : 'var(--bg-surface-subtle, #FAFAFA)',
                  border: isUnlocked ? '1.5px solid var(--color-primary, #2E7D32)' : '1px solid var(--border-color, #E2E8F0)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '8px',
                      backgroundColor: `${tier.color}18`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: tier.color,
                    }}
                  >
                    <Icon size={18} />
                  </div>

                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: '8px',
                      backgroundColor: isUnlocked ? 'var(--color-primary, #2E7D32)' : 'rgba(0,0,0,0.06)',
                      color: isUnlocked ? '#FFFFFF' : 'var(--text-secondary, #757575)',
                    }}
                  >
                    {tier.points} PTS
                  </span>
                </div>

                <div>
                  <h4 style={{ margin: '0 0 2px 0', fontSize: '13px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                    {tier.title}
                  </h4>
                  <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-secondary, #757575)', lineHeight: 1.3 }}>
                    {tier.description}
                  </p>
                </div>

                {/* Progress bar towards this reward */}
                <div style={{ marginTop: 'auto', paddingTop: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', fontWeight: 600, marginBottom: '3px' }}>
                    <span style={{ color: isUnlocked ? 'var(--color-primary, #2E7D32)' : 'var(--text-secondary, #757575)' }}>
                      {isUnlocked ? '🎉 Reward Unlocked!' : `${currentUserPoints}/${tier.points} PTS`}
                    </span>
                    <span style={{ color: 'var(--text-secondary, #757575)' }}>{progress}%</span>
                  </div>
                  <div style={{ height: '5px', backgroundColor: 'var(--border-color, #E2E8F0)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${progress}%`,
                        backgroundColor: isUnlocked ? 'var(--color-primary, #2E7D32)' : tier.color,
                        borderRadius: '3px',
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
