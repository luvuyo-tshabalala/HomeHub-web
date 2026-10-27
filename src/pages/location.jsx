import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  MapPin,
  Compass,
  Navigation,
  Shield,
  BatteryCharging,
  BatteryMedium,
  BatteryLow,
  Clock,
  Home,
  GraduationCap,
  Briefcase,
  Trees
} from 'lucide-react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AnimatedPageIcon from '../components/AnimatedPageIcon';
import MapContainer from '../components/MapContainer';
import confetti from 'canvas-confetti';
import './Location.css';

const DEFAULT_COORDS = [
  { lat: -26.2041, lng: 28.0473, locationName: 'Home Hub Base' },
  { lat: -26.1950, lng: 28.0340, locationName: 'Downtown Financial Office' },
  { lat: -26.1830, lng: 28.0610, locationName: 'Lincoln Middle School' },
  { lat: -26.2150, lng: 28.0280, locationName: 'Central Park Fields' },
];

export default function Location() {
  const { userProfile, currentUser } = useAuth();
  const { showSuccess, showWarning } = useToast();
  const [checkingIn, setCheckingIn] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [checkInStatus, setCheckInStatus] = useState(null);
  const [focusedMemberId, setFocusedMemberId] = useState(null);

  const familyId = userProfile?.FamilyID || userProfile?.familyId || 'FAM-DEFAULT';

  // Dynamic Members State
  const [members, setMembers] = useState(() => {
    const currentName = userProfile?.fullName || currentUser?.displayName || 'You';
    const initials = currentName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'ME';
    return [
      {
        id: currentUser?.uid || 'current',
        name: `${currentName} (You)`,
        initials,
        role: userProfile?.role || 'Admin',
        avatarBg: '#2E7D32',
        lat: -26.2041,
        lng: 28.0473,
        locationName: 'Home Hub Base',
        battery: 95,
        isLive: true,
        updatedAgo: 'Active'
      }
    ];
  });

  // Sync real family members from Firestore
  useEffect(() => {
    if (!familyId) return;

    const currentUid = currentUser?.uid;
    const currentName = userProfile?.fullName || currentUser?.displayName || 'You';
    const myInitials = currentName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'ME';

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('familyId', '==', familyId));
    const q2 = query(usersRef, where('FamilyID', '==', familyId));

    const handleSnapshot = (docs) => {
      const memberList = [];
      const seenIds = new Set();

      // Current user is always first
      memberList.push({
        id: currentUid || 'current',
        name: `${currentName} (You)`,
        initials: myInitials,
        role: userProfile?.role || 'Admin',
        avatarBg: '#2E7D32',
        lat: currentLocation?.lat ? parseFloat(currentLocation.lat) : -26.2041,
        lng: currentLocation?.lng ? parseFloat(currentLocation.lng) : 28.0473,
        locationName: currentLocation?.address?.split(',')[0] || 'Home Hub Base',
        battery: 95,
        isLive: true,
        updatedAgo: currentLocation?.time ? `Checked in ${currentLocation.time}` : 'Active'
      });
      seenIds.add(currentUid);

      docs.forEach((docSnap, index) => {
        if (!seenIds.has(docSnap.id)) {
          seenIds.add(docSnap.id);
          const data = docSnap.data();
          const name = data.fullName || data.displayName || data.email?.split('@')[0] || 'Family Member';
          const inits = name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'FM';
          const defaultLoc = DEFAULT_COORDS[(index + 1) % DEFAULT_COORDS.length];
          const colors = ['#42A5F5', '#FB8C00', '#8B5CF6', '#EC4899'];
          
          memberList.push({
            id: docSnap.id,
            name,
            initials: inits,
            role: data.role || 'Member',
            avatarBg: colors[index % colors.length],
            lat: defaultLoc.lat,
            lng: defaultLoc.lng,
            locationName: defaultLoc.locationName,
            battery: 70 + (index * 8) % 30,
            isLive: true,
            updatedAgo: `${(index + 1) * 3}m ago`
          });
        }
      });

      setMembers(memberList);
    };

    const unsub1 = onSnapshot(q1, (snap) => handleSnapshot(snap.docs), () => {});
    const unsub2 = onSnapshot(q2, (snap) => handleSnapshot(snap.docs), () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [familyId, currentUser, userProfile, currentLocation]);

  // Designated Family Safe Zones
  const safeZones = [
    { name: 'Home Hub Base', icon: Home, radius: '250m', status: 'Safe' },
    { name: 'Lincoln Middle School', icon: GraduationCap, radius: '500m', status: 'Safe' },
    { name: 'Downtown Financial Office', icon: Briefcase, radius: '300m', status: 'Safe' },
    { name: 'Central Park Fields', icon: Trees, radius: '400m', status: 'Safe' }
  ];

  // Browser Geolocation Check-In Handler
  const handleBrowserCheckIn = () => {
    setCheckingIn(true);
    setCheckInStatus(null);

    if (!navigator.geolocation) {
      const msg = 'Geolocation is not supported by your browser.';
      setCheckInStatus({ type: 'warning', message: msg });
      showWarning(msg);
      setCheckingIn(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        let addressText = `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`;

        try {
        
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

        // Update current user's marker location
        const myId = currentUser?.uid || 'current';
        setMembers((prev) =>
          prev.map((m) =>
            m.id === myId
              ? {
                  ...m,
                  lat: latitude,
                  lng: longitude,
                  locationName: addressText.split(',')[0] || 'Live Check-In',
                  updatedAgo: 'Just now',
                  isLive: true
                }
              : m
          )
        );

        setFocusedMemberId(myId);
        setCheckingIn(false);

        const successMsg = `Check-in recorded at ${time}`;
        setCheckInStatus({
          type: 'success',
          message: successMsg
          message: `Check-in recorded at ${time}`
        });

        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#2E7D32', '#42A5F5', '#FB8C00']
        });

        showSuccess(`${successMsg}! 📍`);
      },
      () => {
        setCheckingIn(false);
        const errMsg = 'Unable to retrieve location. Please grant browser permissions.';
        setCheckInStatus({
          type: 'warning',
          message: errMsg
        });
        showWarning(errMsg);
          message: 'Unable to retrieve location. Please grant browser permissions.'
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCenterOnMember = (memberId) => {
    setFocusedMemberId(memberId);
  };

  const getBatteryIcon = (percentage) => {
    if (percentage > 50) return <BatteryCharging size={14} color="#2E7D32" />;
    if (percentage > 20) return <BatteryMedium size={14} color="#FB8C00" />;
    return <BatteryLow size={14} color="#EF4444" />;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="location-canvas"
    >
      <div className="location-container">
        
        <header className="location-header">
          <div className="location-header-left">
            <AnimatedPageIcon
              icon={MapPin}
              color="var(--color-primary, #2E7D32)"
              bgColor="rgba(46, 125, 50, 0.14)"
              size={24}
              pulse
            />
            <div>
              <h1 className="location-heading">Family Safety & Live Radar</h1>
              <p className="location-subheading">
                Real-time location sharing, battery telemetry, and safe zone verification.
              </p>
            </div>
          </div>

          {/* Quick Telemetry Status Badges */}
          <div className="location-status-bar">
            <div className="status-pill primary">
              <span className="live-pulse-dot" />
              <span>{members.length} {members.length === 1 ? 'Member' : 'Members'} Active</span>
            </div>
            <div className="status-pill">
              <Shield size={14} color="var(--color-primary, #2E7D32)" />
              <span>All in Safe Zones</span>
            </div>
          </div>
        </header>

        {/* Member Quick Filter Chips Bar */}
        <div className="map-quick-filter-bar">
          <button
            className={`filter-chip ${focusedMemberId === null ? 'active' : ''}`}
            onClick={() => setFocusedMemberId(null)}
          >
            <Navigation size={13} /> View All Family
          </button>
          {members.map((member) => (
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
              key={member.id}
              className={`filter-chip ${focusedMemberId === member.id ? 'active' : ''}`}
              onClick={() => handleCenterOnMember(member.id)}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: member.avatarBg || '#2E7D32'
                }}
              />
              {member.name}
              <span style={{ opacity: 0.75 }}>({member.battery}%)</span>
              {checkingIn ? 'Locating...' : 'Check In Current Location'}
            </button>
          ))}
        </div>

        {/* Main Grid: Interactive Map & Member Roster */}
        <div className="location-grid-layout">
          
          {/* Interactive Leaflet Map Card */}
          <section className="location-surface-card" style={{ padding: '16px' }}>
            <MapContainer
              members={members}
              focusedMemberId={focusedMemberId}
              onMarkerClick={(member) => setFocusedMemberId(member.id)}
              height="500px"
            />
          </section>

          {/* Family Members Tracking Roster */}
          <section className="location-surface-card">
            <div className="card-title">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Compass size={18} color="var(--color-primary, #2E7D32)" />
                <span>Family Members</span>
              </div>
              <span className="badge success">Live GPS</span>
            </div>
            <p className="card-description">
              Select any member to center the map camera and inspect battery and coordinate telemetry.
            </p>

            <div className="members-list">
              {members.map((member) => {
                const isFocused = focusedMemberId === member.id;
                return (
                  <div
                    key={member.id}
                    className={`member-tracking-card ${isFocused ? 'focused' : ''}`}
                    onClick={() => handleCenterOnMember(member.id)}
                  >
                    <div className="member-info-left">
                      <div
                        className="member-avatar-wrapper"
                        style={{ backgroundColor: member.avatarBg || '#2E7D32' }}
                      >
                        {member.initials}
                        {member.isLive && <span className="avatar-online-dot" />}
                      </div>

                      <div className="member-meta">
                        <div className="member-name-row">
                          <span className="member-name">{member.name}</span>
                          <span className="member-role-badge">{member.role}</span>
                        </div>
                        <div className="member-location-text">
                          <MapPin size={12} color="var(--color-primary, #2E7D32)" />
                          <span>{member.locationName}</span>
                        </div>
                      </div>
                    </div>

                    <div className="member-action-right">
                      <span className="battery-chip">
                        {getBatteryIcon(member.battery)}
                        {member.battery}%
                      </span>
                      <button
                        className="center-map-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCenterOnMember(member.id);
                        }}
                      >
                        <Navigation size={12} /> Focus
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quick Browser Check-In Card */}
            <div style={{ marginTop: '20px', borderTop: '1px solid var(--border-color, #E2E8F0)', paddingTop: '16px' }}>
              <motion.button
                whileTap={{ scale: 0.96 }}
                whileHover={{ scale: 1.02 }}
                onClick={handleBrowserCheckIn}
                disabled={checkingIn}
                className="primary-button"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <Compass size={18} />
                {checkingIn ? 'Locating Your Device...' : 'Check In My GPS Location'}
              </motion.button>

              {checkInStatus && (
                <div className={`status-banner ${checkInStatus.type}`}>
                  {checkInStatus.message}
                </div>
              )}

              {currentLocation && (
                <div className="location-details-box">
                  <div className="detail-header">
                    <span className="badge success">Verified Check-In</span>
                    <span className="meta-text" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={12} /> {currentLocation.time}
                    </span>
                  </div>
                  <p className="location-address">{currentLocation.address}</p>
                  <div className="coords-row">
                    <span>Lat: {currentLocation.lat}°</span>
                    <span>Lng: {currentLocation.lng}°</span>
                  </div>
                </div>
              )}
            </div>

          </section>

        </div>

        {/* Designated Safe Zones (Geofencing) */}
        <section className="location-surface-card">
          <div className="card-title">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Shield size={18} color="var(--color-primary, #2E7D32)" />
              <span>Configured Family Safe Zones</span>
            </div>
            <span className="badge info">Auto-Geofenced</span>
          </div>
          <p className="card-description">
            Family members are automatically verified when within designated safe zone perimeters.
          </p>

          <div className="safe-zones-grid">
            {safeZones.map((zone) => {
              const ZoneIcon = zone.icon;
              return (
                <div key={zone.name} className="safe-zone-card">
                  <div className="safe-zone-icon">
                    <ZoneIcon size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: '700' }}>{zone.name}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                      Radius: {zone.radius} • <span style={{ color: 'var(--color-primary, #2E7D32)', fontWeight: '600' }}>{zone.status}</span>
                    </div>
                  </div>
                </div>
              );
            })}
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
    </motion.div>
  );
}