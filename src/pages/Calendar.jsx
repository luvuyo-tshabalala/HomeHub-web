import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  Clock,
  Plus,
  ChevronLeft,
  ChevronRight,
  Utensils,
  CalendarDays,
  Sparkles,
  Trash2,
  CalendarX,
  X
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
import AnimatedPageIcon from '../components/AnimatedPageIcon';
import './Calendar.css';

export default function Calendar() {
  const { userProfile, currentUser } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();

  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID || 'FAM-DEFAULT';

  // 1. Live Clock Ticker Hook (Updates every second)
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format today's dynamic date key (YYYY-MM-DD)
  const todayKey = useMemo(() => {
    const y = currentTime.getFullYear();
    const m = String(currentTime.getMonth() + 1).padStart(2, '0');
    const d = String(currentTime.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, [currentTime]);

  // Current view month & selected day
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [activeTab, setActiveTab] = useState('month'); // 'month' | 'day' | 'meals'

  // Modals state
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isMealModalOpen, setIsMealModalOpen] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);
  const [deletingEventId, setDeletingEventId] = useState(null);

  // New Event Form State
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState(todayKey);
  const [newEventTime, setNewEventTime] = useState('10:00');
  const [newEventType, setNewEventType] = useState('info');

  // Live Firestore Events Store (Keyed by YYYY-MM-DD)
  const [eventsByDate, setEventsByDate] = useState({});
  const [allEventsList, setAllEventsList] = useState([]);

  // Close modals on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (isEventModalOpen) setIsEventModalOpen(false);
        if (isMealModalOpen) setIsMealModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEventModalOpen, isMealModalOpen]);

  // 2. Real-time Firestore Listener for Collection `calendarEvents` (Filtered by familyId)
  useEffect(() => {
    if (!activeFamilyId) return;

    const eventsRef = collection(db, 'calendarEvents');
    const q1 = query(eventsRef, where('familyId', '==', activeFamilyId));
    const q2 = query(eventsRef, where('FamilyID', '==', activeFamilyId));

    let evMap1 = new Map();
    let evMap2 = new Map();

    const processEvents = () => {
      const mergedMap = new Map([...evMap1, ...evMap2]);
      const list = Array.from(mergedMap.values());

      // Group events by date key (YYYY-MM-DD)
      const grouped = {};
      list.forEach((evt) => {
        const key = evt.date || todayKey;
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(evt);
      });

      // Sort items within each day by time
      Object.keys(grouped).forEach((k) => {
        grouped[k].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      });

      setAllEventsList(list);
      setEventsByDate(grouped);
    };

    const unsub1 = onSnapshot(
      q1,
      (snap) => {
        evMap1 = new Map(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]));
        processEvents();
      },
      (err) => console.warn('calendarEvents query error (familyId):', err)
    );

    const unsub2 = onSnapshot(
      q2,
      (snap) => {
        evMap2 = new Map(snap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]));
        processEvents();
      },
      () => {}
    );

    return () => {
      unsub1();
      unsub2();
    };
  }, [activeFamilyId, todayKey]);

  // Weekly Meals State
  const [weeklyMeals, setWeeklyMeals] = useState([
    { id: 0, day: 'Monday', meal: 'Grilled Chicken Salad', chef: 'Family', status: 'Planned', type: 'info' },
    { id: 1, day: 'Tuesday', meal: 'Spaghetti Bolognese', chef: 'Family', status: 'Prep Ready', type: 'success' },
    { id: 2, day: 'Wednesday', meal: 'Vegetable Stir-fry', chef: 'Family', status: 'Missing Ingredients', type: 'warning' },
    { id: 3, day: 'Thursday', meal: 'Taco Night', chef: 'Family', status: 'Planned', type: 'info' },
    { id: 4, day: 'Friday', meal: 'Homemade Pizza', chef: 'Family', status: 'Planned', type: 'info' },
    { id: 5, day: 'Saturday', meal: 'BBQ Ribs & Sides', chef: 'Family', status: 'Planned', type: 'info' },
    { id: 6, day: 'Sunday', meal: 'Sunday Roast', chef: 'Family', status: 'Planned', type: 'info' }
  ]);

  // Selected Meal for Editing State
  const [selectedMealIndex, setSelectedMealIndex] = useState(0);
  const [editMealTitle, setEditMealTitle] = useState('');
  const [editMealChef, setEditMealChef] = useState('');
  const [editMealStatus, setEditMealStatus] = useState('Planned');

  // Month Navigation Handlers
  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const handleJumpToToday = () => {
    const now = new Date();
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDateKey(todayKey);
  };

  // Generate Calendar Matrix for Month View
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthName = currentDate.toLocaleString('default', { month: 'long' });

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const gridCells = useMemo(() => {
    const cells = [];

    // Trailing days from previous month
    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      cells.push({
        dayNumber: prevMonthDays - i,
        isCurrentMonth: false,
        dateKey: null
      });
    }

    // Days of current month
    for (let day = 1; day <= totalDaysInMonth; day++) {
      const formattedMonth = String(month + 1).padStart(2, '0');
      const formattedDay = String(day).padStart(2, '0');
      const dateKey = `${year}-${formattedMonth}-${formattedDay}`;

      cells.push({
        dayNumber: day,
        isCurrentMonth: true,
        dateKey: dateKey
      });
    }

    // Leading days of next month to complete rows of 7
    const remainingCells = 35 - cells.length;
    const nextDaysCount = remainingCells < 0 ? remainingCells + 7 : remainingCells;
    for (let day = 1; day <= nextDaysCount; day++) {
      cells.push({
        dayNumber: day,
        isCurrentMonth: false,
        dateKey: null
      });
    }

    return cells;
  }, [firstDayOfMonth, prevMonthDays, totalDaysInMonth, month, year]);

  // Add Real Event to Firestore Collection `calendarEvents`
  const handleAddEventSubmit = async (e) => {
    e.preventDefault();
    if (!newEventTitle.trim() || !newEventDate || !activeFamilyId) {
      showWarning('Please enter an event title and scheduled date.');
      return;
    }

    setSavingEvent(true);
    const user = auth.currentUser;

    try {
      await addDoc(collection(db, 'calendarEvents'), {
        title: newEventTitle.trim(),
        date: newEventDate, // YYYY-MM-DD
        time: newEventTime || '10:00',
        type: newEventType,
        familyId: activeFamilyId,
        FamilyID: activeFamilyId,
        createdBy: currentUser?.uid || user?.uid || '',
        createdByName: userProfile?.fullName || user?.displayName || 'Family Member',
        createdAt: serverTimestamp(),
      });

      showSuccess(`Event "${newEventTitle.trim()}" scheduled for ${newEventDate}! 📅`);
      setNewEventTitle('');
      setIsEventModalOpen(false);
    } catch (err) {
      console.error('Error scheduling event:', err);
      showError('Failed to save event: ' + err.message);
    } finally {
      setSavingEvent(false);
    }
  };

  // Delete Event from Firestore
  const handleDeleteEvent = async (eventId, title) => {
    if (!window.confirm(`Delete event "${title}"?`)) return;

    setDeletingEventId(eventId);
    try {
      await deleteDoc(doc(db, 'calendarEvents', eventId));
      showSuccess(`Event "${title}" deleted.`);
    } catch (err) {
      console.error('Error deleting event:', err);
      showError('Failed to delete event: ' + err.message);
    } finally {
      setDeletingEventId(null);
    }
  };

  // Open Edit Meal Modal
  const openMealEditModal = (index) => {
    setSelectedMealIndex(index);
    setEditMealTitle(weeklyMeals[index].meal);
    setEditMealChef(weeklyMeals[index].chef);
    setEditMealStatus(weeklyMeals[index].status);
    setIsMealModalOpen(true);
  };

  // Save Edited Meal Handler
  const handleSaveMealSubmit = (e) => {
    e.preventDefault();

    let badgeType = 'info';
    if (editMealStatus === 'Prep Ready') badgeType = 'success';
    if (editMealStatus === 'Missing Ingredients') badgeType = 'warning';

    const updated = [...weeklyMeals];
    updated[selectedMealIndex] = {
      ...updated[selectedMealIndex],
      meal: editMealTitle,
      chef: editMealChef,
      status: editMealStatus,
      type: badgeType
    };

    setWeeklyMeals(updated);
    showSuccess(`Updated ${weeklyMeals[selectedMealIndex].day} dinner to "${editMealTitle}"! 🍲`);
    setIsMealModalOpen(false);
  };

  // Timeline View Hours (06:00 to 23:00)
  const timelineHours = useMemo(() => {
    const hours = [];
    for (let h = 6; h <= 23; h++) {
      const formatted = `${String(h).padStart(2, '0')}:00`;
      const displayLabel = new Date(2026, 0, 1, h, 0).toLocaleTimeString([], {
        hour: 'numeric',
        hour12: true
      });
      hours.push({ hourNumber: h, formatted, displayLabel });
    }
    return hours;
  }, []);

  // Calculate live timeline indicator position
  const currentHour = currentTime.getHours();
  const currentMinute = currentTime.getMinutes();
  const isViewingTodayOnTimeline = selectedDateKey === todayKey;

  const totalTimelineMinutes = 18 * 60;
  const currentMinutesFromStart = (currentHour - 6) * 60 + currentMinute;
  const clampedMinuteRatio = Math.max(0, Math.min(1, currentMinutesFromStart / totalTimelineMinutes));
  const timelineIndicatorTopPx = clampedMinuteRatio * 1080;

  const liveClockFormatted = currentTime.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const liveDateFormatted = currentTime.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });

  const selectedDateEvents = eventsByDate[selectedDateKey] || [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="calendar-canvas"
    >
      <div className="calendar-container">
        
        {/* Dynamic Header Section */}
        <header className="calendar-header">
          <div className="calendar-header-left">
            <AnimatedPageIcon
              icon={CalendarIcon}
              color="var(--color-primary, #2E7D32)"
              bgColor="rgba(46, 125, 50, 0.14)"
              size={24}
              pulse
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span className="badge success">Live Household Calendar</span>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                  Family: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{activeFamilyId}</strong>
                </span>
              </div>
              <h1 className="calendar-heading">Family Calendar & Schedule</h1>
              <p className="calendar-subheading">
                Coordinate domestic events, appointments, dinners, and real-time family agenda.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {/* Live Clock Ticker */}
            <div className="calendar-live-clock">
              <span className="live-pulse-dot" />
              <span>{liveDateFormatted} • {liveClockFormatted}</span>
            </div>

            {/* View Switcher Toggle */}
            <div className="view-toggle">
              <button
                className={`toggle-button ${activeTab === 'month' ? 'active' : ''}`}
                onClick={() => setActiveTab('month')}
              >
                <CalendarDays size={16} />
                Month Grid
              </button>
              <button
                className={`toggle-button ${activeTab === 'day' ? 'active' : ''}`}
                onClick={() => setActiveTab('day')}
              >
                <Clock size={16} />
                Day Timeline
              </button>
              <button
                className={`toggle-button ${activeTab === 'meals' ? 'active' : ''}`}
                onClick={() => setActiveTab('meals')}
              >
                <Utensils size={16} />
                Meal Planner
              </button>
            </div>
          </div>
        </header>

        {/* Global Empty State Banner if NO family events exist anywhere in the calendar */}
        {allEventsList.length === 0 && (
          <div
            style={{
              padding: '24px 20px',
              borderRadius: '16px',
              backgroundColor: 'var(--bg-surface, #FFFFFF)',
              border: '1px dashed var(--border-color, #E2E8F0)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
              marginBottom: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(46, 125, 50, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-primary, #2E7D32)',
                }}
              >
                <CalendarX size={22} />
              </div>
              <div>
                <h3 style={{ margin: '0 0 2px 0', fontSize: '15px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                  No upcoming family events. Click 'Add Event' to schedule.
                </h3>
                <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary, #757575)' }}>
                  All mock appointments have been cleared. Schedule genuine family dinners, medical visits, and school practices.
                </p>
              </div>
            </div>

            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                setNewEventDate(selectedDateKey || todayKey);
                setIsEventModalOpen(true);
              }}
              className="primary-button"
            >
              <Plus size={16} /> Add Event
            </motion.button>
          </div>
        )}

        {/* =========================================================================
            VIEW 1: MONTH GRID VIEW
           ========================================================================= */}
        {activeTab === 'month' && (
          <div className="main-layout">
            {/* Calendar Grid Card */}
            <section className="surface-card">
              <div className="card-title">
                <div className="month-navigation">
                  <button className="nav-button" onClick={handlePrevMonth} title="Previous Month">
                    <ChevronLeft size={16} /> Prev
                  </button>
                  <span className="month-display-text">{monthName} {year}</span>
                  <button className="nav-button" onClick={handleNextMonth} title="Next Month">
                    Next <ChevronRight size={16} />
                  </button>
                  <button className="today-jump-btn" onClick={handleJumpToToday}>
                    Today
                  </button>
                </div>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  className="primary-button"
                  onClick={() => {
                    setNewEventDate(selectedDateKey);
                    setIsEventModalOpen(true);
                  }}
                >
                  <Plus size={16} /> Add Event
                </motion.button>
              </div>

              <div className="calendar-grid-header">
                <span>Sun</span>
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
              </div>

              <div className="calendar-grid">
                {gridCells.map((cell, idx) => {
                  const dayEvents = cell.dateKey ? eventsByDate[cell.dateKey] || [] : [];
                  const isSelected = cell.dateKey === selectedDateKey;
                  const isToday = cell.dateKey === todayKey;

                  return (
                    <div
                      key={idx}
                      className={`calendar-day ${!cell.isCurrentMonth ? 'other-month' : ''} ${isSelected ? 'selected' : ''} ${isToday ? 'is-today-cell' : ''}`}
                      onClick={() => {
                        if (cell.dateKey) {
                          setSelectedDateKey(cell.dateKey);
                        }
                      }}
                    >
                      <div className="day-header-row">
                        <span className="day-number">
                          {cell.dayNumber}
                        </span>
                        {isToday && (
                          <span className="today-pill-badge">Today</span>
                        )}
                      </div>

                      {dayEvents.map((evt) => (
                        <div key={evt.id} className={`event-pill ${evt.type || 'info'}`}>
                          <span>{evt.time ? `${evt.time}` : '•'}</span>
                          <span>{evt.title}</span>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Selected Date Summary & Agenda Sidebar */}
            <section className="surface-card">
              <div className="card-title">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Clock size={18} color="var(--color-primary, #2E7D32)" />
                  <span>Agenda for {selectedDateKey === todayKey ? 'Today' : selectedDateKey}</span>
                </div>
                {selectedDateKey === todayKey && (
                  <span className="badge success">Live</span>
                )}
              </div>

              <div style={{ minHeight: '180px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {selectedDateEvents.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '36px 12px', color: 'var(--text-secondary, #757575)' }}>
                    <CalendarX size={32} style={{ opacity: 0.4, marginBottom: '8px' }} />
                    <p style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 600, color: 'var(--text-primary, #212121)' }}>
                      No events scheduled for this day
                    </p>
                    <p style={{ margin: 0, fontSize: '12px' }}>
                      Click 'Add Event' below to schedule an appointment.
                    </p>
                    <button
                      className="secondary-button"
                      style={{ marginTop: '14px' }}
                      onClick={() => {
                        setNewEventDate(selectedDateKey);
                        setIsEventModalOpen(true);
                      }}
                    >
                      <Plus size={14} /> Add Event
                    </button>
                  </div>
                ) : (
                  selectedDateEvents.map((item) => (
                    <div key={item.id} className="meal-row">
                      <div className="meal-info">
                        <span className="meal-day" style={{ color: 'var(--color-primary, #2E7D32)' }}>
                          {item.time || 'All Day'}
                        </span>
                        <span className="meal-title">{item.title}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className={`badge ${item.type || 'info'}`}>{item.type || 'Info'}</span>
                        <button
                          onClick={() => handleDeleteEvent(item.id, item.title)}
                          disabled={deletingEventId === item.id}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: '#EF4444',
                            padding: '4px',
                            display: 'flex',
                          }}
                          title="Delete event"
                          aria-label={`Delete event ${item.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div style={{ marginTop: '20px', borderTop: '1px solid var(--border-color, #E2E8F0)', paddingTop: '16px' }}>
                <button
                  className="secondary-button"
                  style={{ width: '100%' }}
                  onClick={() => setActiveTab('day')}
                >
                  <Clock size={16} /> Switch to Day Timeline View
                </button>
              </div>
            </section>
          </div>
        )}

        {/* =========================================================================
            VIEW 2: DAY TIMELINE VIEW WITH ACTIVE TIMELINE INDICATOR LINE
           ========================================================================= */}
        {activeTab === 'day' && (
          <section className="surface-card timeline-card">
            <div className="timeline-header-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '18px', fontWeight: '700' }}>
                  {selectedDateKey === todayKey ? 'Today’s Timeline' : `Timeline for ${selectedDateKey}`}
                </span>
                {isViewingTodayOnTimeline && (
                  <div className="timeline-current-tag">
                    <span className="live-pulse-dot" />
                    <span>Live Clock: {liveClockFormatted}</span>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  className="secondary-button"
                  onClick={() => setSelectedDateKey(todayKey)}
                >
                  Go to Today
                </button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  className="primary-button"
                  onClick={() => {
                    setNewEventDate(selectedDateKey);
                    setIsEventModalOpen(true);
                  }}
                >
                  <Plus size={16} /> Add Event
                </motion.button>
              </div>
            </div>

            {/* Dynamic Timeline Grid */}
            <div className="day-timeline-container">
              {/* REAL-TIME DYNAMIC TIMELINE INDICATOR LINE */}
              {isViewingTodayOnTimeline && currentHour >= 6 && currentHour <= 23 && (
                <div
                  className="active-timeline-indicator"
                  style={{ top: `${timelineIndicatorTopPx}px` }}
                >
                  <span className="timeline-indicator-node" />
                  <span className="timeline-indicator-badge">
                    <Clock size={12} /> {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              )}

              {/* 18 Hour Rows (06:00 to 23:00) */}
              {timelineHours.map((slot) => {
                const dayEvts = eventsByDate[selectedDateKey] || [];
                const matchingEvents = dayEvts.filter((evt) => {
                  if (!evt.time) return false;
                  const evtHour = parseInt(evt.time.split(':')[0], 10);
                  return evtHour === slot.hourNumber;
                });

                return (
                  <div key={slot.hourNumber} className="hour-slot-row">
                    <span className="hour-slot-label">{slot.displayLabel}</span>
                    <div className="hour-slot-events">
                      {matchingEvents.map((evt) => (
                        <div key={evt.id} className={`timeline-event-card ${evt.type || 'info'}`}>
                          <span>🕒 {evt.time}</span>
                          <span>{evt.title}</span>
                          <button
                            onClick={() => handleDeleteEvent(evt.id, evt.title)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#EF4444',
                              cursor: 'pointer',
                              padding: '2px',
                              marginLeft: 'auto',
                            }}
                            title="Delete event"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* =========================================================================
            VIEW 3: MEAL PLANNER VIEW
           ========================================================================= */}
        {activeTab === 'meals' && (
          <div className="main-layout">
            <section className="surface-card">
              <div className="card-title">
                <span>Weekly Family Dinner Schedule</span>
                <span className="badge info">{weeklyMeals.length} Days Configured</span>
              </div>

              <div className="meal-list">
                {weeklyMeals.map((item, index) => (
                  <div key={item.id} className="meal-row">
                    <div className="meal-info">
                      <span className="meal-day">{item.day}</span>
                      <span className="meal-title">{item.meal}</span>
                      <span className="meal-chef">Assigned Chef: {item.chef}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                      <span className={`badge ${item.type}`}>{item.status}</span>
                      <button className="edit-btn" onClick={() => openMealEditModal(index)}>
                        Edit Dish
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="surface-card">
              <div className="card-title">
                <span>Dinner Prep Tips</span>
                <Sparkles size={18} color="var(--color-primary, #2E7D32)" />
              </div>
              <p style={{ fontSize: '14px', color: 'var(--text-secondary, #757575)', lineHeight: 1.6 }}>
                Assign chores or meal prep tasks to children or partners on the Chores page to earn completion reward points!
              </p>
              <button
                className="primary-button"
                style={{ width: '100%', marginTop: '16px' }}
                onClick={() => openMealEditModal(0)}
              >
                Quick Edit Schedule
              </button>
            </section>
          </div>
        )}

      </div>

      {/* =========================================================================
          ADD EVENT MODAL
         ========================================================================= */}
      <AnimatePresence>
        {isEventModalOpen && (
          <div className="modal-overlay" onClick={() => setIsEventModalOpen(false)}>
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 15 }}
              className="modal-container"
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <h2 className="modal-title" style={{ margin: 0 }}>Schedule Family Event</h2>
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-secondary, #757575)', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleAddEventSubmit}>
                <div className="form-group">
                  <label className="form-label">Event Title *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Pediatric Dentist Appointment, Soccer Championship"
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Date *</label>
                    <input
                      type="date"
                      className="form-input"
                      value={newEventDate}
                      onChange={(e) => setNewEventDate(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Time</label>
                    <input
                      type="time"
                      className="form-input"
                      value={newEventTime}
                      onChange={(e) => setNewEventTime(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Priority / Category</label>
                  <select
                    className="form-select"
                    value={newEventType}
                    onChange={(e) => setNewEventType(e.target.value)}
                  >
                    <option value="info">Info / Routine (Sky Blue)</option>
                    <option value="urgent">Urgent / Important (Warm Orange)</option>
                    <option value="success">Celebration / Confirmed (Emerald Green)</option>
                  </select>
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setIsEventModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <motion.button whileTap={{ scale: 0.95 }} type="submit" disabled={savingEvent} className="primary-button">
                    {savingEvent ? 'Saving...' : 'Save Event'}
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* =========================================================================
          EDIT MEAL MODAL
         ========================================================================= */}
      <AnimatePresence>
        {isMealModalOpen && (
          <div className="modal-overlay" onClick={() => setIsMealModalOpen(false)}>
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 15 }}
              className="modal-container"
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                <h2 className="modal-title" style={{ margin: 0 }}>Edit Dinner: {weeklyMeals[selectedMealIndex]?.day}</h2>
                <button
                  type="button"
                  onClick={() => setIsMealModalOpen(false)}
                  style={{ background: 'none', border: 'none', color: 'var(--text-secondary, #757575)', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveMealSubmit}>
                <div className="form-group">
                  <label className="form-label">Day</label>
                  <select
                    className="form-select"
                    value={selectedMealIndex}
                    onChange={(e) => openMealEditModal(Number(e.target.value))}
                  >
                    {weeklyMeals.map((m, idx) => (
                      <option key={m.id} value={idx}>{m.day}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Meal Dish / Recipe</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Spaghetti Bolognese"
                    value={editMealTitle}
                    onChange={(e) => setEditMealTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Assigned Chef</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Thabang, Lee"
                    value={editMealChef}
                    onChange={(e) => setEditMealChef(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={editMealStatus}
                    onChange={(e) => setEditMealStatus(e.target.value)}
                  >
                    <option value="Planned">Planned (Sky Blue)</option>
                    <option value="Prep Ready">Prep Ready (Emerald Green)</option>
                    <option value="Missing Ingredients">Missing Ingredients (Warm Orange)</option>
                  </select>
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setIsMealModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <motion.button whileTap={{ scale: 0.95 }} type="submit" className="primary-button">
                    Update Meal
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}
