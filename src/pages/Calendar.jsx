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
  Sparkles
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import AnimatedPageIcon from '../components/AnimatedPageIcon';
import './Calendar.css';

export default function Calendar() {
  const { showSuccess } = useToast();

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

  const [currentDate, setCurrentDate] = useState(new Date(2026, 9, 1)); // Oct 2026 default
  const [selectedDateKey, setSelectedDateKey] = useState('2026-10-06');
  const [activeTab, setActiveTab] = useState('month');
  
  // Modals state
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isMealModalOpen, setIsMealModalOpen] = useState(false);

  // New Event State
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState(todayKey);
  const [newEventTime, setNewEventTime] = useState('10:00');
  const [newEventType, setNewEventType] = useState('info');

  // Dynamic Saved Events Store Keyed by YYYY-MM-DD
  const [events, setEvents] = useState(() => ({
    [todayKey]: [
      { id: 101, title: 'Morning Family Standup', type: 'info', time: '09:00' },
      { id: 102, title: 'Grocery Run & Pantry Restock', type: 'urgent', time: '14:30' },
      { id: 103, title: 'Kids Soccer Practice', type: 'success', time: '17:00' }
    ],
    '2026-10-04': [{ id: 1, title: 'Pediatric Visit', type: 'urgent', time: '09:30' }],
    '2026-10-12': [{ id: 2, title: 'Soccer Practice', type: 'info', time: '16:00' }],
    '2026-10-15': [{ id: 3, title: 'Family Dinner Out', type: 'success', time: '19:00' }],
    '2026-10-22': [{ id: 4, title: 'Chore Deadline', type: 'urgent', time: '18:00' }],
    '2026-11-05': [{ id: 5, title: 'Parent Teacher Conference', type: 'info', time: '13:00' }],
    '2026-11-26': [{ id: 6, title: 'Thanksgiving Meal', type: 'success', time: '14:00' }]
  }));

  // Dynamic Weekly Meals State
  const [weeklyMeals, setWeeklyMeals] = useState([
    { id: 0, day: 'Monday', meal: 'Grilled Chicken Salad', chef: 'Thabang', status: 'Planned', type: 'info' },
    { id: 1, day: 'Tuesday', meal: 'Spaghetti Bolognese', chef: 'Lee', status: 'Prep Ready', type: 'success' },
    { id: 2, day: 'Wednesday', meal: 'Vegetable Stir-fry', chef: 'Sarah', status: 'Missing Ingredients', type: 'warning' },
    { id: 3, day: 'Thursday', meal: 'Taco Night', chef: 'Thabang', status: 'Planned', type: 'info' },
    { id: 4, day: 'Friday', meal: 'Homemade Pizza', chef: 'Family', status: 'Planned', type: 'info' },
    { id: 5, day: 'Saturday', meal: 'BBQ Ribs & Sides', chef: 'Lee', status: 'Planned', type: 'info' },
    { id: 6, day: 'Sunday', meal: 'Roast Dinner', chef: 'Sarah', status: 'Planned', type: 'info' }
  ]);

  const [events, setEvents] = useState({
    '2026-10-04': [{ title: 'Pediatric Visit', type: 'urgent' }],
    '2026-10-12': [{ title: 'Soccer Practice', type: 'info' }],
    '2026-10-15': [{ title: 'Family Dinner Out', type: 'success' }],
    '2026-10-22': [{ title: 'Chore Deadline', type: 'urgent' }],
    '2026-11-05': [{ title: 'Parent Teacher Conference', type: 'info' }],
    '2026-11-26': [{ title: 'Thanksgiving Meal', type: 'success' }]
  });

  // Dynamic Weekly Meals State
  const [weeklyMeals, setWeeklyMeals] = useState([
    { id: 0, day: 'Monday', meal: 'Grilled Chicken Salad', chef: 'Thabang', status: 'Planned', type: 'info' },
    { id: 1, day: 'Tuesday', meal: 'Spaghetti Bolognese', chef: 'Lee', status: 'Prep Ready', type: 'success' },
    { id: 2, day: 'Wednesday', meal: 'Vegetable Stir-fry', chef: 'Sarah', status: 'Missing Ingredients', type: 'warning' },
    { id: 3, day: 'Thursday', meal: 'Taco Night', chef: 'Thabang', status: 'Planned', type: 'info' },
    { id: 4, day: 'Friday', meal: 'Homemade Pizza', chef: 'Family', status: 'Planned', type: 'info' },
    { id: 5, day: 'Saturday', meal: 'BBQ Ribs & Sides', chef: 'Lee', status: 'Planned', type: 'info' },
    { id: 6, day: 'Sunday', meal: 'Roast Dinner', chef: 'Sarah', status: 'Planned', type: 'info' }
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

  const gridCells = [];

  // Trailing days from previous month
  // Fill in previous month's trailing days
  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    gridCells.push({
      dayNumber: prevMonthDays - i,
      isCurrentMonth: false,
      dateKey: null
    });
  }

  // Days of current month
  // Fill in current month days
  for (let day = 1; day <= totalDaysInMonth; day++) {
    const formattedMonth = String(month + 1).padStart(2, '0');
    const formattedDay = String(day).padStart(2, '0');
    const dateKey = `${year}-${formattedMonth}-${formattedDay}`;

    gridCells.push({
      dayNumber: day,
      isCurrentMonth: true,
      dateKey: dateKey
    });
  }

  // Leading days of next month
  const remainingCells = 35 - gridCells.length;
  for (let day = 1; day <= (remainingCells < 0 ? remainingCells + 7 : remainingCells); day++) {
    gridCells.push({
      dayNumber: day,
      isCurrentMonth: false,
      dateKey: null
    });
  }

  // Add Event Handler
  const handleAddEventSubmit = (e) => {
    e.preventDefault();
    if (!newEventTitle || !newEventDate) return;

    const newEvt = {
      id: Date.now(),
      title: newEventTitle,
      type: newEventType,
      time: newEventTime || '12:00'
    };

    setEvents((prev) => ({
      ...prev,
      [newEventDate]: [...(prev[newEventDate] || []), newEvt]
    }));

    showSuccess(`Added event "${newEventTitle}" for ${newEventDate}! 📅`);
    setNewEventTitle('');
    setIsEventModalOpen(false);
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
    setIsMealModalOpen(false);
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

  // Calculate live timeline indicator position (in pixels or percentage)
  const currentHour = currentTime.getHours();
  const currentMinute = currentTime.getMinutes();
  const isViewingTodayOnTimeline = selectedDateKey === todayKey;

  // Timeline range is 6:00 to 24:00 (18 hours = 1080 minutes)
  const totalTimelineMinutes = 18 * 60;
  const currentMinutesFromStart = (currentHour - 6) * 60 + currentMinute;
  const clampedMinuteRatio = Math.max(0, Math.min(1, currentMinutesFromStart / totalTimelineMinutes));
  // Total container height is 18 * 60px = 1080px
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
              <h1 className="calendar-heading">Family Calendar & Schedule</h1>
              <p className="calendar-subheading">
                Coordinate family events, deadlines, dinners, and real-time agenda.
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
              <button className="primary-button" onClick={() => setIsEventModalOpen(true)}>
                + Add Event
              </button>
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
                  const dayEvents = cell.dateKey ? events[cell.dateKey] || [] : [];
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
                        <div key={evt.id || evt.title} className={`event-pill ${evt.type}`}>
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
                {(events[selectedDateKey] || []).length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '36px 12px', color: 'var(--text-secondary, #757575)' }}>
                    <CalendarIcon size={32} style={{ opacity: 0.4, marginBottom: '8px' }} />
                    <p style={{ margin: 0, fontSize: '14px' }}>No events planned for this date.</p>
                    <button
                      className="secondary-button"
                      style={{ marginTop: '14px' }}
                      onClick={() => {
                        setNewEventDate(selectedDateKey);
                        setIsEventModalOpen(true);
                      }}
                    >
                      <Plus size={14} /> Schedule an Event
                    </button>
                  </div>
                ) : (
                  (events[selectedDateKey] || []).map((item) => (
                    <div key={item.id || item.title} className="meal-row">
                      <div className="meal-info">
                        <span className="meal-day" style={{ color: 'var(--color-primary, #2E7D32)' }}>
                          {item.time || 'All Day'}
                        </span>
                        <span className="meal-title">{item.title}</span>
                      </div>
                      <span className={`badge ${item.type}`}>{item.type}</span>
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
                const dayEvts = events[selectedDateKey] || [];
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
                        <div key={evt.id || evt.title} className={`timeline-event-card ${evt.type}`}>
                          <span>🕒 {evt.time}</span>
                          <span>{evt.title}</span>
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
                Assign chores or meal prep tasks to children or partners on the Chores page to earn completion badges!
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
              <h2 className="modal-title">Schedule Family Event</h2>
              <form onSubmit={handleAddEventSubmit}>
                <div className="form-group">
                  <label className="form-label">Event Title</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., Doctor Appointment, Soccer Finals"
                    value={newEventTitle}
                    onChange={(e) => setNewEventTitle(e.target.value)}
                    required
                  />
          {/* Weekly Meal Planner Sidebar Card */}
          <section className="surface-card">
            <div className="card-title">
              <span>Weekly Meals</span>
              <span className="badge info">{weeklyMeals.length} Days Set</span>
            </div>

            <div className="meal-list">
              {weeklyMeals.map((item, index) => (
                <div key={item.id} className="meal-row">
                  <div className="meal-info">
                    <span className="meal-day">{item.day}</span>
                    <span className="meal-title">{item.meal}</span>
                    <span className="meal-chef">Assigned: {item.chef}</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                    <span className={`badge ${item.type}`}>{item.status}</span>
                    <button className="edit-btn" onClick={() => openMealEditModal(index)}>
                      Edit
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Date</label>
                    <input
                      type="date"
                      className="form-input"
                      value={newEventDate}
                      onChange={(e) => setNewEventDate(e.target.value)}
                      required
                    />
                  </div>
            <button
              className="secondary-button"
              style={{ width: '100%', marginTop: '16px' }}
              onClick={() => openMealEditModal(0)}
            >
              Edit Meal Schedule
            </button>
          </section>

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
                  <motion.button whileTap={{ scale: 0.95 }} type="submit" className="primary-button">
                    Save Event
                  </motion.button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Add Event Modal */}
      {isEventModalOpen && (
        <div className="modal-overlay">
          <div className="modal-container">
            <h2 className="modal-title">Add Family Event</h2>
            <form onSubmit={handleAddEventSubmit}>
              <div className="form-group">
                <label className="form-label">Event Title</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., Doctor Appointment"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  required
                />
              </div>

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
              <h2 className="modal-title">Edit Dinner: {weeklyMeals[selectedMealIndex].day}</h2>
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
              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setIsEventModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  Save Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Meal Modal */}
      {isMealModalOpen && (
        <div className="modal-overlay">
          <div className="modal-container">
            <h2 className="modal-title">Edit Meal - {weeklyMeals[selectedMealIndex].day}</h2>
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
                <label className="form-label">Meal Name / Dish</label>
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
                <label className="form-label">Assigned Chef / Family Member</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g., Thabang"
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
                <button type="submit" className="primary-button">
                  Update Meal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}