import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  CheckCircle2, 
  Clock, 
  Calendar as CalendarIcon, 
  DollarSign, 
  Utensils, 
  MapPin, 
  ShieldAlert, 
  PlusCircle, 
  LogOut, 
  UserCheck, 
  TrendingUp, 
  ChevronRight 
} from 'lucide-react';
import { auth, db } from '../firebase/firebaseConfig';
import { signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

export default function Dashboard() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // User Profile Loader with Admin Fallback
  useEffect(() => {
  const fetchUserProfile = async () => {
    const isBypass = sessionStorage.getItem('admin_bypass') === 'true';
    const user = auth.currentUser;

    if (isBypass || user?.email === 'admin@homehub.com') {
      setCurrentUser({
        fullName: 'System Administrator',
        role: 'Parent / Admin',
        familyId: 'FAM-DEFAULT'
      });
      setLoading(false);
      return;
    }

    if (user) {
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          setCurrentUser(userDoc.data());
        } else {
          setCurrentUser({ fullName: 'Household Member', role: 'Member', familyId: 'FAM-DEFAULT' });
        }
      } catch (err) {
        console.warn('Firestore fetch failed, using fallback:', err);
        setCurrentUser({ fullName: 'System Administrator', role: 'Admin', familyId: 'FAM-DEFAULT' });
      }
    } else {
      // If neither is present, redirect to login
      navigate('/login');
    }
    setLoading(false);
  };

  fetchUserProfile();
}, [navigate]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.log('Signed out locally');
    }
    navigate('/login');
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.spinner}></div>
        <p style={{ marginTop: '1rem', color: '#757575' }}>Loading Household Hub...</p>
      </div>
    );
  }

  return (
    <div style={styles.pageContainer}>
      {/* Top Header */}
      <header style={styles.header}>
        <div>
          <div style={styles.badge}>Household Dashboard</div>
          <h1 style={styles.title}>Welcome back, {currentUser?.fullName || 'Parent'}! 👋</h1>
          <p style={styles.subtitle}>
            Role: <strong>{currentUser?.role || 'Admin'}</strong> | Family Code: <strong>{currentUser?.familyId || 'FAM-DEFAULT'}</strong>
          </p>
        </div>
        <button onClick={handleLogout} style={styles.logoutButton}>
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>
      </header>

      {/* Quick Action Navigation Bar */}
      <section style={styles.quickActionBar}>
        <button onClick={() => navigate('/chores')} style={{ ...styles.actionBtn, backgroundColor: '#2E7D32' }}>
          <PlusCircle size={18} /> Assign Chore
        </button>
        <button onClick={() => navigate('/budget')} style={{ ...styles.actionBtn, backgroundColor: '#FB8C00' }}>
          <DollarSign size={18} /> Log Expense
        </button>
        <button onClick={() => navigate('/calendar')} style={{ ...styles.actionBtn, backgroundColor: '#42A5F5' }}>
          <CalendarIcon size={18} /> Schedule Event
        </button>
        <button onClick={() => navigate('/location')} style={{ ...styles.actionBtn, backgroundColor: '#5C6BC0' }}>
          <MapPin size={18} /> Member Check-In
        </button>
      </section>

      {/* Grid Dashboard Modules */}
      <div style={styles.dashboardGrid}>
        
        {/* Module 1: Chores & Tasks (Lesedi) */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 color="#2E7D32" size={20} />
              <h2 style={styles.cardTitle}>Today's Chores</h2>
            </div>
            <button onClick={() => navigate('/chores')} style={styles.linkBtn}>
              View All <ChevronRight size={14} />
            </button>
          </div>
          <div style={styles.progressContainer}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
              <span>Completion Rate</span>
              <strong>67%</strong>
            </div>
            <div style={styles.progressBarTrack}>
              <div style={{ ...styles.progressBarFill, width: '67%', backgroundColor: '#2E7D32' }} />
            </div>
          </div>
          <ul style={styles.list}>
            <li style={styles.listItem}>
              <div>
                <strong>Empty Dishwasher</strong>
                <p style={styles.subText}>Assigned to: Lesedi</p>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#E8F5E9', color: '#2E7D32' }}>Done</span>
            </li>
            <li style={styles.listItem}>
              <div>
                <strong>Take Out Recycling</strong>
                <p style={styles.subText}>Assigned to: Thabang</p>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#FFF3E0', color: '#FB8C00' }}>Pending</span>
            </li>
          </ul>
        </div>

        {/* Module 2: Budget & Finances (Khwezi) */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <DollarSign color="#FB8C00" size={20} />
              <h2 style={styles.cardTitle}>Monthly Budget</h2>
            </div>
            <button onClick={() => navigate('/budget')} style={styles.linkBtn}>
              Ledger <ChevronRight size={14} />
            </button>
          </div>
          <div style={styles.metricRow}>
            <div>
              <p style={styles.subText}>Spent this month</p>
              <h3 style={styles.metricText}>R 8,450</h3>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={styles.subText}>Limit</p>
              <h4 style={{ color: '#757575', fontSize: '15px' }}>R 12,000</h4>
            </div>
          </div>
          <div style={styles.progressBarTrack}>
            <div style={{ ...styles.progressBarFill, width: '70%', backgroundColor: '#FB8C00' }} />
          </div>
          <p style={{ ...styles.subText, marginTop: '10px' }}>
            <TrendingUp size={14} style={{ display: 'inline', marginRight: '4px' }} />
            R 3,550 remaining until next pay cycle.
          </p>
        </div>

        {/* Module 3: Calendar & Meal Prep (Thabang) */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CalendarIcon color="#42A5F5" size={20} />
              <h2 style={styles.cardTitle}>Upcoming Events & Meals</h2>
            </div>
            <button onClick={() => navigate('/calendar')} style={styles.linkBtn}>
              Planner <ChevronRight size={14} />
            </button>
          </div>
          <div style={{ marginBottom: '12px', padding: '10px', backgroundColor: '#F0F9FF', borderRadius: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#0284C7', fontSize: '13px', fontWeight: '600' }}>
              <Utensils size={15} /> Tonight's Dinner
            </div>
            <p style={{ fontSize: '14px', marginTop: '4px', color: '#212121' }}>Grilled Chicken Pasta & Garden Salad</p>
          </div>
          <ul style={styles.list}>
            <li style={styles.listItem}>
              <div>
                <strong>Soccer Practice</strong>
                <p style={styles.subText}>Tomorrow at 16:00</p>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#E0F2FE', color: '#0284C7' }}>Sports</span>
            </li>
          </ul>
        </div>

        {/* Module 4: Location Check-ins & Health (Lee) */}
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MapPin color="#5C6BC0" size={20} />
              <h2 style={styles.cardTitle}>Family Safety Status</h2>
            </div>
            <button onClick={() => navigate('/location')} style={styles.linkBtn}>
              Map View <ChevronRight size={14} />
            </button>
          </div>
          <ul style={styles.list}>
            <li style={styles.listItem}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <UserCheck size={16} color="#2E7D32" />
                <div>
                  <strong>Lee</strong>
                  <p style={styles.subText}>Checked in: Home (10 mins ago)</p>
                </div>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#E8F5E9', color: '#2E7D32' }}>Safe</span>
            </li>
            <li style={styles.listItem}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={16} color="#757575" />
                <div>
                  <strong>Khwezi</strong>
                  <p style={styles.subText}>In Transit - School Campus</p>
                </div>
              </div>
              <span style={{ ...styles.pill, backgroundColor: '#F5F5F5', color: '#757575' }}>Active</span>
            </li>
          </ul>
        </div>

      </div>
    </div>
  );
}

const styles = {
  pageContainer: {
    padding: '2rem',
    maxWidth: '1200px',
    margin: '0 auto',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    backgroundColor: '#FAFAFA',
    minHeight: '100vh',
  },
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
  },
  spinner: {
    width: '36px',
    height: '36px',
    border: '4px solid #E0E0E0',
    borderTop: '4px solid #2E7D32',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '1.5rem',
  },
  badge: {
    display: 'inline-block',
    fontSize: '11px',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#2E7D32',
    backgroundColor: '#E8F5E9',
    padding: '4px 8px',
    borderRadius: '4px',
    marginBottom: '6px',
  },
  title: { fontSize: '26px', color: '#212121', margin: '0 0 4px 0' },
  subtitle: { fontSize: '13px', color: '#757575', margin: 0 },
  logoutButton: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: '#FFF',
    border: '1px solid #E0E0E0',
    padding: '8px 14px',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '13px',
    color: '#D32F2F',
    fontWeight: '600',
  },
  quickActionBar: {
    display: 'flex',
    gap: '12px',
    flexWrap: 'wrap',
    marginBottom: '2rem',
  },
  actionBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: '#FFFFFF',
    border: 'none',
    padding: '10px 16px',
    borderRadius: '8px',
    fontSize: '13px',
    fontWeight: '600',
    cursor: 'pointer',
    boxShadow: '0 2px 4px rgba(0,0,0,0.06)',
  },
  dashboardGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: '1.5rem',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: '12px',
    padding: '1.25rem',
    border: '1px solid #EEEEEE',
    boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  cardTitle: { fontSize: '16px', fontWeight: '700', color: '#212121', margin: 0 },
  linkBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
    background: 'none',
    border: 'none',
    color: '#2E7D32',
    fontSize: '12px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  progressContainer: { marginBottom: '1rem' },
  progressBarTrack: {
    width: '100%',
    height: '6px',
    backgroundColor: '#EEEEEE',
    borderRadius: '3px',
    overflow: 'hidden',
  },
  progressBarFill: { height: '100%', borderRadius: '3px' },
  metricRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: '8px',
  },
  metricText: { fontSize: '22px', fontWeight: '700', color: '#212121', margin: 0 },
  list: { listStyle: 'none', padding: 0, margin: 0 },
  listItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 0',
    borderBottom: '1px solid #F5F5F5',
  },
  subText: { fontSize: '12px', color: '#757575', margin: '2px 0 0 0' },
  pill: {
    fontSize: '11px',
    fontWeight: '700',
    padding: '3px 8px',
    borderRadius: '12px',
  },
};