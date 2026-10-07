import React, { useState } from 'react';
import './Calendar.css';

export default function Calendar() {
  const [currentDate, setCurrentDate] = useState(new Date(2026, 9, 1)); // Oct 2026 default
  const [selectedDateKey, setSelectedDateKey] = useState('2026-10-06');
  const [activeTab, setActiveTab] = useState('month');
  
  // Modals state
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isMealModalOpen, setIsMealModalOpen] = useState(false);

  // New Event State
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('2026-10-15');
  const [newEventType, setNewEventType] = useState('info');

  // Dynamic Saved Events Store Keyed by YYYY-MM-DD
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

  // Generate Calendar Matrix
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const monthName = currentDate.toLocaleString('default', { month: 'long' });

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const gridCells = [];

  // Fill in previous month's trailing days
  for (let i = firstDayOfMonth - 1; i >= 0; i--) {
    gridCells.push({
      dayNumber: prevMonthDays - i,
      isCurrentMonth: false,
      dateKey: null
    });
  }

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

  // Fill in next month's leading days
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

    setEvents((prev) => ({
      ...prev,
      [newEventDate]: [...(prev[newEventDate] || []), { title: newEventTitle, type: newEventType }]
    }));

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
              ))}
            </div>

            <button
              className="secondary-button"
              style={{ width: '100%', marginTop: '16px' }}
              onClick={() => openMealEditModal(0)}
            >
              Edit Meal Schedule
            </button>
          </section>

        </div>

      </div>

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