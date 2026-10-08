import React, { useState } from 'react';
import './Location.css';

export default function Location() {
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkInStatus, setCheckInStatus] = useState(null);

  const healthVaultRecords = [
    {
      id: 1,
      title: "Immunization Records",
      category: "Pediatric & Adult",
      lastUpdated: "Oct 12, 2025",
      badgeText: "Up to date",
      badgeType: "info"
    },
    {
      id: 2,
      title: "Prescription Care Plan",
      category: "Pharmacy & Refills",
      lastUpdated: "2 days ago",
      badgeText: "Refill Due Soon",
      badgeType: "warning"
    },
    {
      id: 3,
      title: "Emergency Medical Contacts",
      category: "Family Records",
      lastUpdated: "Jan 15, 2026",
      badgeText: "Verified",
      badgeType: "success"
    }
  ];

  const handleBrowserCheckIn = () => {
    setCheckingIn(true);
    setCheckInStatus(null);

    if (!navigator.geolocation) {
      setCheckInStatus({
        type: 'warning',
        message: 'Geolocation is not supported by your browser.'
      });
      setCheckingIn(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCheckingIn(false);
        setCheckInStatus({
          type: 'success',
          message: `Checked in successfully! (Lat: ${position.coords.latitude.toFixed(2)}, Lon: ${position.coords.longitude.toFixed(2)})`
        });
      },
      (error) => {
        setCheckingIn(false);
        setCheckInStatus({
          type: 'warning',
          message: 'Unable to retrieve location. Please check browser permissions.'
        });
      }
    );
  };

  return (
    <div className="location-canvas">
      <div className="location-container">
        
        {/* Header Section */}
        <header className="location-header">
          <h1 className="location-heading">Location & Health Vault</h1>
          <p className="location-subheading">
            Manage home check-ins and access secure family health documentation.
          </p>
        </header>

        {/* Check-In Card */}
        <section className="location-card">
          <h2 className="card-title">Location Check-In</h2>
          <p className="card-description">
            Confirm your current location using your browser's native location services.
          </p>
          
          <div className="action-row">
            <button
              onClick={handleBrowserCheckIn}
              disabled={checkingIn}
              className="primary-button"
            >
              {checkingIn ? 'Checking in...' : 'Check In via Browser'}
            </button>
          </div>

          {/* Alert Status Banner */}
          {checkInStatus && (
            <div className={`status-banner ${checkInStatus.type}`}>
              {checkInStatus.message}
            </div>
          )}
        </section>

        {/* Health Vault Section */}
        <section className="section-margin">
          <div className="section-header">
            <h2 className="card-title">Health Vault</h2>
            <span className="info-badge">Shared Directory</span>
          </div>

          {/* Grid Layout for Tablet and Web */}
          <div className="grid-container">
            {healthVaultRecords.map((record) => (
              <div key={record.id} className="location-card">
                <div className="vault-header">
                  <h3 className="vault-title">{record.title}</h3>
                  <span className={`badge ${record.badgeType}`}>
                    {record.badgeText}
                  </span>
                </div>
                <p className="card-description">{record.category}</p>
                <div className="vault-footer">
                  <span className="meta-text">Updated {record.lastUpdated}</span>
                  <button className="secondary-button">View Record</button>
                </div>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
}