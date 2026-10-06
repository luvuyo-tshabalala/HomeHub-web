import React, { useState } from 'react';
import './Calendar.css';

export default function Calendar() {
  const [activeTab, setActiveTab] = useState('month'); // 'month' or 'meals'

  // Sample Days for 7x5 Calendar Grid
  const daysInGrid = Array.from({ length: 35 }, (_, i) => i + 1);

  // Shared Family Events
  const events = {
    4: [{ title: 'Pediatric Visit', type: 'urgent' }],
    12: [{ title: 'Soccer Practice', type: 'info' }],
    15: [{ title: 'Family Dinner Out', type: 'success' }],
    22: [{ title: 'Chore Deadline', type: 'urgent' }],
    28: [{ title: 'School Holiday', type: 'info' }]
  };

  // Weekly Meal Planner Data
  const weeklyMeals = [
    { day: 'Monday', meal: 'Grilled Chicken Salad', chef: 'Thabang', status: 'Planned', type: 'info' },
    { day: 'Tuesday', meal: 'Spaghetti Bolognese', chef: 'Lee', status: 'Prep Ready', type: 'success' },
    { day: 'Wednesday', meal: 'Vegetable Stir-fry', chef: 'Sarah', status: 'Missing Ingredients', type: 'warning' },
    { day: 'Thursday', meal: 'Taco Night', chef: 'Thabang', status: 'Planned', type: 'info' },
    { day: 'Friday', meal: 'Homemade Pizza', chef: 'Family', status: 'Planned', type: 'info' },
    { day: 'Saturday', meal: 'BBQ Ribs & Sides', chef: 'Lee', status: 'Planned', type: 'info' },
    { day: 'Sunday', meal: 'Roast Dinner', chef: 'Sarah', status: 'Planned', type: 'info' }
  ];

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

          {/* View Toggle */}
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
          
          {/* Calendar Grid View */}
          <section className="surface-card">
            <div className="card-title">
              <span>October 2026</span>
              <button className="primary-button">+ Add Event</button>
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
              {daysInGrid.map((day) => {
                const dayNumber = day <= 31 ? day : day - 31;
                const isToday = day === 6; // Demonstrating active highlight
                const dayEvents = day <= 31 ? events[day] : null;

                return (
                  <div key={day} className="calendar-day">
                    <span className={`day-number ${isToday ? 'today' : ''}`}>
                      {dayNumber} {isToday && '(Today)'}
                    </span>
                    {dayEvents &&
                      dayEvents.map((evt, idx) => (
                        <div key={idx} className={`event-pill ${evt.type}`}>
                          {evt.title}
                        </div>
                      ))}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Sidebar Meal Planner Overview */}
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
    </div>
  );
}