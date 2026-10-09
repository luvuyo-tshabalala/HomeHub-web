import React, { useState } from 'react';
import './Location.css';

export default function Location() {
  const [checkingIn, setCheckingIn] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [checkInStatus, setCheckInStatus] = useState(null);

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
      async (position) => {
        const { latitude, longitude } = position.coords;
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        let addressText = `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`;

        try {
          // Reverse geocoding via OpenStreetMap Nominatim API
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await response.json();
          if (data && data.display_name) {
            addressText = data.display_name;
          }
        } catch (err) {
          console.warn('Reverse geocoding unavailable, falling back to coordinates.', err);
        }

        const locationData = {
          address: addressText,
          lat: latitude.toFixed(4),
          lng: longitude.toFixed(4),
          time: time
        };

        setCurrentLocation(locationData);
        setCheckingIn(false);
        setCheckInStatus({
          type: 'success',
          message: `Check-in recorded at ${time}`
        });
      },
      (error) => {
        setCheckingIn(false);
        setCheckInStatus({
          type: 'warning',
          message: 'Unable to retrieve location. Please grant browser permissions.'
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="location-canvas">
      <div className="location-container">
        
        <header className="location-header">
          <h1 className="location-heading">Location & Check-In</h1>
          <p className="location-subheading">
            Confirm your current location using your browser's geolocation services.
          </p>
        </header>

        <section className="location-card">
          <h2 className="card-title">Browser Check-In</h2>
          <p className="card-description">
            Share your live location with family members.
          </p>
          
          <div className="action-row">
            <button
              onClick={handleBrowserCheckIn}
              disabled={checkingIn}
              className="primary-button"
            >
              {checkingIn ? 'Locating...' : 'Check In Current Location'}
            </button>
          </div>

          {checkInStatus && (
            <div className={`status-banner ${checkInStatus.type}`}>
              {checkInStatus.message}
            </div>
          )}

          {/* Active Live Location Display */}
          {currentLocation && (
            <div className="location-details-box">
              <div className="detail-header">
                <span className="badge success">Active Location</span>
                <span className="meta-text">Updated at {currentLocation.time}</span>
              </div>
              <p className="location-address">{currentLocation.address}</p>
              <div className="coords-row">
                <span className="meta-text">Latitude: {currentLocation.lat}</span>
                <span className="meta-text">Longitude: {currentLocation.lng}</span>
              </div>
            </div>
          )}
        </section>

      </div>
    </div>
  );
}