import React, { useState } from 'react';
import './Calendar.css';

export default function Calendar() {
  const [currentDate, setCurrentDate] = useState(new Date(2026, 9, 1)); // Oct 2026 default
  const [selectedDateKey, setSelectedDateKey] = useState('2026-10-06');
  const [activeTab, setActiveTab] = useState('month');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // New Event Form State
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('2026-10-15');
  const [newEventType, setNewEventType] = useState('info');

  // Dynamic Store for Events Keyed by 'YYYY-MM-DD'
  const [events, setEvents] = useState({
    '2026-10-04': [{ title: 'Pediatric Visit', type: 'urgent' }],
    '2026-10-12': [{ title: 'Soccer Practice', type: 'info' }],
    '2026-10-15': [{ title: 'Family Dinner Out', type: 'success' }],
    '2026-10-22': [{ title: 'Chore Deadline', type: 'urgent' }],
    '2026-11-05': [{ title: 'Parent Teacher Conference', type: 'info' }],
    '2026-11-26': [{ title: 'Thanksgiving Meal', type: 'success' }]
  });

  // Weekly Meal Schedule Data
  const weeklyMeals = [
    { day: 'Monday', meal: 'Grilled Chicken Salad', chef: 'Thabang', status: 'Planned', type: 'info' },
    { day: 'Tuesday', meal: 'Spaghetti Bolognese', chef: 'Lee', status: 'Prep Ready', type: 'success' },
    { day: 'Wednesday', meal: 'Vegetable Stir-fry', chef: 'Sarah', status: 'Missing Ingredients', type: 'warning' },
    { day: 'Thursday', meal: 'Taco Night', chef: 'Thabang', status: 'Planned', type: 'info' },
    { day: 'Friday', meal: 'Homemade Pizza', chef: 'Family', status: 'Planned', type: 'info' },
    { day: 'Saturday', meal: 'BBQ Ribs & Sides', chef: 'Lee', status: 'Planned', type: 'info' },
    { day: 'Sunday', meal: 'Roast Dinner', chef: 'Sarah', status: 'Planned', type: 'info' }
  ];

  // Month Navigation Handlers
  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  // Generate Calendar Matrix
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthName = currentDate.toLocaleString('default', { month: 'long' });

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const gridCells = [];

  // Previous month filler days
  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    gridCells.push({
      dayNumber: prevMonthDays - i,
      isCurrentMonth: false,
      dateKey: null
    });
  }

  // Current month days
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

  // Next month filler days (fill to 35 cells)
  const remainingCells = 35 - gridCells.length;
  for (let day = 1; day <= (remainingCells < 0 ? remainingCells + 7 : remainingCells); day++) {
    gridCells.push({
      dayNumber: day,
      isCurrentMonth: false,
      dateKey: null
    });
  }

  // Handle Event Creation
  const handleAddEventSubmit = (e) => {
    e.preventDefault();
    if (!newEventTitle || !newEventDate) return;

    setEvents((prev) => ({
      ...prev,
      [newEventDate]: [...(prev[newEventDate] || []), { title: newEventTitle, type: newEventType }]
    }));

    setNewEventTitle('');
    setIsModalOpen(false);
  };

  return (
    <div className="calendar-canvas">
      <div className="calendar-container">
        
        {/* Header Section */}
        <header className="calendar-header">
          <div>
            <h1 className="calendar-heading">Family Calendar & Meal Planner</h1>
            <p className="calendar-subheading">
              Coordinate shared events, keep track of deadlines, and manage weekly dinners.
            </p>
          </div>

          <div className="view-toggle">
            <button
              className={`toggle-button ${activeTab === 'month' ? 'active' : ''}`}
              onClick={() => setActiveTab('month')}
            >
              Calendar Grid
            </button>
            <button
              className={`toggle-button ${activeTab === 'meals' ? 'active' : ''}`}
              onClick={() => setActiveTab('meals')}
            >
              Meal Planner
            </button>
          </div>
        </header>

        {/* Main Interface Layout */}
        <div className="main-layout">
          
          {/* Shared Calendar Grid Card */}
          <section className="surface-card">
            <div className="card-title">
              <div className="month-navigation">
                <button className="nav-button" onClick={handlePrevMonth}>&larr; Prev</button>
                <span>{monthName} {year}</span>
                <button className="nav-button" onClick={handleNextMonth}>Next &rarr;</button>
              </div>
              <button className="primary-button" onClick={() => setIsModalOpen(true)}>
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
                const isToday = cell.dateKey === '2026-10-06';

                return (
                  <div
                    key={idx}
                    className={`calendar-day ${!cell.isCurrentMonth ? 'other-month' : ''} ${isSelected ? 'selected' : ''}`}
                    onClick={() => cell.dateKey && setSelectedDateKey(cell.dateKey)}
                  >
                    <span className={`day-number ${isToday ? 'today' : ''}`}>
                      {cell.dayNumber} {isToday && '(Today)'}
                    </span>
                    {dayEvents.map((evt, eIdx) => (
                      <div key={eIdx} className={`event-pill ${evt.type}`}>
                        {evt.title}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Weekly Meal Planner Sidebar Card */}
          <section className="surface-card">
            <div className="card-title">
              <span>Weekly Meals</span>
              <span className="badge info">7 Days Set</span>
            </div>

            <div className="meal-list">
              {weeklyMeals.map((item, index) => (
                <div key={index} className="meal-row">
                  <div>
                    <div className="meal-day">{item.day}</div>
                    <div className="meal-title">{item.meal}</div>
                  </div>
                  <span className={`badge ${item.type}`}>{item.status}</span>
                </div>
              ))}
            </div>

            <button className="secondary-button" style={{ width: '100%', marginTop: '16px' }}>
              Edit Meal Schedule
            </button>
          </section>

        </div>

      </div>

      {/* Add Event Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-container">
            <div className="modal-header">
              <h2 className="modal-title">Add Family Event</h2>
            </div>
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

              <div className="form-group">
                <label className="form-label">Event Tag / Priority</label>
                <select
                  className="form-select"
                  value={newEventType}
                  onChange={(e) => setNewEventType(e.target.value)}
                >
                  <option value="info">Info (Sky Blue)</option>
                  <option value="urgent">Urgent Alert (Warm Orange)</option>
                  <option value="success">Success / Completed (Emerald Green)</option>
                </select>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setIsModalOpen(false)}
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
    </div>
  );
}