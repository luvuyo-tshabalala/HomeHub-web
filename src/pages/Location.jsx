import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  MapPin,
  Compass,
  Shield,
  Home,
  GraduationCap,
  Briefcase,
  Trees,
  ExternalLink,
  Radio,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  doc, 
  updateDoc, 
  addDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db, auth } from '../firebase/firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AnimatedPageIcon from '../components/AnimatedPageIcon';
import MapContainer from '../components/MapContainer';
import confetti from 'canvas-confetti';
import './Location.css';

// Default coordinates in South Africa / Johannesburg area if GPS is initializing
const BASE_COORDS = { lat: -26.2041, lng: 28.0473 };

export default function Location() {
  const { userProfile, currentUser } = useAuth();
  const { showSuccess, showError, showWarning } = useToast();

  const [checkingIn, setCheckingIn] = useState(false);
  const [gpsActive, setGpsActive] = useState(true);
  const [gpsError, setGpsError] = useState(() => (typeof navigator !== 'undefined' && !navigator.geolocation ? 'Geolocation is not supported by your browser.' : null));
  const [myCoords, setMyCoords] = useState(null);
  const [lastTransmittedAt, setLastTransmittedAt] = useState(null);
  const [focusedMemberId, setFocusedMemberId] = useState(null);
  const [members, setMembers] = useState([]);

  const activeFamilyId = userProfile?.familyId || userProfile?.FamilyID || 'FAM-DEFAULT';
  const watchIdRef = useRef(null);
  const lastWriteTimeRef = useRef(0);

  // Format relative timestamp
  const formatTimeAgo = (timestamp) => {
    if (!timestamp) return 'No telemetry';
    let dateObj;
    if (timestamp?.toDate) {
      dateObj = timestamp.toDate();
    } else if (timestamp?.seconds) {
      dateObj = new Date(timestamp.seconds * 1000);
    } else if (timestamp instanceof Date) {
      dateObj = timestamp;
    } else if (typeof timestamp === 'string' || typeof timestamp === 'number') {
      dateObj = new Date(timestamp);
    } else {
      return 'Active now';
    }

    const diffMs = Date.now() - dateObj.getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    if (diffSecs < 60) return 'Active now';
    const diffMins = Math.floor(diffSecs / 60);
    if (diffMins < 60) return `Updated ${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `Updated ${diffHours}h ago`;
    return dateObj.toLocaleDateString();
  };

  // Helper to transmit active coordinates to Firestore (/users/{uid} & LocationLog)
  const transmitPosition = useCallback(async (latitude, longitude, accuracy) => {
    const user = auth.currentUser;
    if (!user || !activeFamilyId) return;

    try {
      setMyCoords({ lat: latitude, lng: longitude, accuracy });

      // 1. Update /users/{uid}
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        currentLocation: {
          latitude,
          longitude,
          accuracy: accuracy || null,
          updatedAt: serverTimestamp(),
        },
        updatedAt: serverTimestamp(),
      });

      // 2. Append to LocationLog collection scoped by familyId
      await addDoc(collection(db, 'LocationLog'), {
        familyId: activeFamilyId,
        userId: user.uid,
        userName: userProfile?.fullName || user.displayName || 'Household Member',
        role: userProfile?.role || 'Member',
        latitude,
        longitude,
        accuracy: accuracy || null,
        timestamp: serverTimestamp(),
      });

      setLastTransmittedAt(new Date());
    } catch (err) {
      console.warn('[Location Telemetry Warning]:', err.message || err);
    }
  }, [activeFamilyId, userProfile]);

  // 1. Active Geolocation Transmission via navigator.geolocation.watchPosition
  useEffect(() => {
    if (!navigator.geolocation) {
      return;
    }

    if (!gpsActive) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }

    const handleSuccess = (position) => {
      setGpsError(null);
      const { latitude, longitude, accuracy } = position.coords;

      // Throttle automatic Firestore writes to once every 20 seconds
      const now = Date.now();
      if (now - lastWriteTimeRef.current >= 20000) {
        lastWriteTimeRef.current = now;
        transmitPosition(latitude, longitude, accuracy);
      } else {
        setMyCoords({ lat: latitude, lng: longitude, accuracy });
      }
    };

    const handleError = (error) => {
      console.warn('Geolocation error:', error);
      let errMsg = 'Location permission pending or unavailable.';
      if (error.code === error.PERMISSION_DENIED) {
        errMsg = 'Location access was denied. Please allow GPS permissions in your browser.';
      } else if (error.code === error.POSITION_UNAVAILABLE) {
        errMsg = 'Device GPS location is currently unavailable.';
      } else if (error.code === error.TIMEOUT) {
        errMsg = 'Location request timed out.';
      }
      setGpsError(errMsg);
    };

    const options = {
      enableHighAccuracy: true,
      maximumAge: 15000,
      timeout: 25000,
    };

    watchIdRef.current = navigator.geolocation.watchPosition(handleSuccess, handleError, options);

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [gpsActive, transmitPosition]);

  // 2. Real-time Firestore onSnapshot listener to users where familyId == currentUser.familyId
  useEffect(() => {
    if (!activeFamilyId) return;

    const usersRef = collection(db, 'users');
    const q1 = query(usersRef, where('familyId', '==', activeFamilyId));
    const q2 = query(usersRef, where('FamilyID', '==', activeFamilyId));

    const handleSnapshotDocs = (docs) => {
      const memberMap = new Map();

      docs.forEach((docSnap) => {
        const data = docSnap.data();
        const uid = docSnap.id;
        const name = data.fullName || data.displayName || data.email?.split('@')[0] || 'Household Member';
        const role = data.role || 'Member';
        const photoURL = data.photoURL || null;

        const initials = name
          .split(' ')
          .map((n) => n[0])
          .join('')
          .substring(0, 2)
          .toUpperCase() || 'HM';

        const loc = data.currentLocation;
        const lat = typeof loc?.latitude === 'number' ? loc.latitude : BASE_COORDS.lat;
        const lng = typeof loc?.longitude === 'number' ? loc.longitude : BASE_COORDS.lng;
        const hasLiveCoords = typeof loc?.latitude === 'number' && typeof loc?.longitude === 'number';

        memberMap.set(uid, {
          id: uid,
          uid,
          name,
          role,
          photoURL,
          initials,
          lat,
          lng,
          accuracy: loc?.accuracy || null,
          updatedAt: loc?.updatedAt || null,
          hasLiveCoords,
          isCurrentUser: auth.currentUser && auth.currentUser.uid === uid,
          locationName: hasLiveCoords ? 'Active GPS Fix' : 'Home Hub Base',
        });
      });

      // Ensure current user is present even if newly logged in
      const currentAuthUid = auth.currentUser?.uid;
      if (currentAuthUid && !memberMap.has(currentAuthUid)) {
        const curName = userProfile?.fullName || 'You';
        memberMap.set(currentAuthUid, {
          id: currentAuthUid,
          uid: currentAuthUid,
          name: `${curName} (You)`,
          role: userProfile?.role || 'Admin',
          photoURL: userProfile?.photoURL || null,
          initials: curName.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase() || 'ME',
          lat: myCoords?.lat || BASE_COORDS.lat,
          lng: myCoords?.lng || BASE_COORDS.lng,
          accuracy: myCoords?.accuracy || null,
          updatedAt: lastTransmittedAt || new Date(),
          hasLiveCoords: Boolean(myCoords),
          isCurrentUser: true,
          locationName: 'Active GPS Fix',
        });
      }

      const list = Array.from(memberMap.values());
      // Sort: current user first, then Admins, then Members
      list.sort((a, b) => {
        if (a.isCurrentUser) return -1;
        if (b.isCurrentUser) return 1;
        if (a.role === 'Admin' && b.role !== 'Admin') return -1;
        if (a.role !== 'Admin' && b.role === 'Admin') return 1;
        return a.name.localeCompare(b.name);
      });

      setMembers(list);
    };

    let docsMap1 = new Map();
    let docsMap2 = new Map();

    const merge = () => {
      const mergedDocs = Array.from(new Map([...docsMap1, ...docsMap2]).values());
      handleSnapshotDocs(mergedDocs);
    };

    const unsub1 = onSnapshot(q1, (snap) => {
      snap.docs.forEach((d) => docsMap1.set(d.id, d));
      merge();
    }, (err) => console.warn('Location members query error:', err));

    const unsub2 = onSnapshot(q2, (snap) => {
      snap.docs.forEach((d) => docsMap2.set(d.id, d));
      merge();
    }, () => {});

    return () => {
      unsub1();
      unsub2();
    };
  }, [activeFamilyId, userProfile, myCoords, lastTransmittedAt]);

  // Immediate manual check-in button handler
  const handleManualCheckIn = () => {
    if (!navigator.geolocation) {
      showError('Geolocation is not supported by your browser.');
      return;
    }

    setCheckingIn(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        lastWriteTimeRef.current = Date.now();
        await transmitPosition(latitude, longitude, accuracy);
        setCheckingIn(false);
        showSuccess('Manual GPS check-in logged and broadcasted to household! 📍');
        try {
          confetti({ particleCount: 35, spread: 50, origin: { y: 0.85 } });
        } catch (_) {}
      },
      (err) => {
        setCheckingIn(false);
        showError('Could not acquire GPS fix: ' + err.message);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  // Pre-configured Family Safe Zones
  const safeZones = [
    { name: 'Home Hub Base', icon: Home, radius: '250m', status: 'Safe Perimeter' },
    { name: 'Lincoln Middle School', icon: GraduationCap, radius: '500m', status: 'Safe Zone' },
    { name: 'Downtown Financial Office', icon: Briefcase, radius: '300m', status: 'Work Zone' },
    { name: 'Central Park Fields', icon: Trees, radius: '400m', status: 'Recreation' }
  ];

  return (
    <div className="location-canvas">
      <div className="location-container">
        {/* Header */}
        <div className="location-header">
          <div className="location-header-left">
            <AnimatedPageIcon
              icon={MapPin}
              color="var(--color-primary, #2E7D32)"
              bgColor="rgba(46, 125, 50, 0.12)"
              size={28}
              containerSize={52}
              pulse={true}
            />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                <span className="status-pill primary">
                  <span className="live-pulse-dot" /> Live Telemetry
                </span>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                  Family: <strong style={{ color: 'var(--color-primary, #2E7D32)' }}>{activeFamilyId}</strong>
                </span>
              </div>
              <h1 className="location-heading">Real-Time Household Location</h1>
              <p className="location-subheading">
                Live GPS synchronization and safe zone monitoring for all household members.
              </p>
            </div>
          </div>

          {/* Action Bar */}
          <div className="location-status-bar">
            <button
              onClick={() => setGpsActive(!gpsActive)}
              className="touch-target"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 16px',
                borderRadius: '12px',
                border: '1px solid var(--border-color, #E2E8F0)',
                backgroundColor: gpsActive ? 'rgba(46, 125, 50, 0.12)' : 'var(--bg-surface, #FFFFFF)',
                color: gpsActive ? 'var(--color-primary, #2E7D32)' : 'var(--text-secondary, #757575)',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              <Radio size={16} />
              <span>{gpsActive ? 'GPS Broadcast: Active' : 'GPS Broadcast: Paused'}</span>
            </button>

            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={handleManualCheckIn}
              disabled={checkingIn}
              className="touch-target"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '8px 18px',
                borderRadius: '12px',
                border: 'none',
                backgroundColor: 'var(--color-primary, #2E7D32)',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '13px',
                cursor: checkingIn ? 'wait' : 'pointer',
                boxShadow: '0 4px 12px rgba(46, 125, 50, 0.25)',
              }}
            >
              <RefreshCw size={16} className={checkingIn ? 'animate-spin' : ''} />
              <span>{checkingIn ? 'Acquiring GPS...' : 'Check In Now'}</span>
            </motion.button>
          </div>
        </div>

        {/* GPS Permission Warning Banner if any */}
        {gpsError && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '12px',
              backgroundColor: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              color: '#B45309',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '20px',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{gpsError}</span>
          </div>
        )}

        {/* Main Grid: Interactive Map + Members List */}
        <div className="location-grid-layout">
          {/* Leaflet Live Map Card */}
          <div
            style={{
              borderRadius: '16px',
              backgroundColor: 'var(--bg-surface, #FFFFFF)',
              border: '1px solid var(--border-color, #E2E8F0)',
              overflow: 'hidden',
              boxShadow: '0 4px 16px rgba(0,0,0,0.04)',
              display: 'flex',
              flexDirection: 'column',
              minHeight: '420px',
            }}
          >
            <div
              style={{
                padding: '14px 18px',
                borderBottom: '1px solid var(--border-color, #E2E8F0)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Compass size={18} color="var(--color-primary, #2E7D32)" />
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                  Household Radar
                </h3>
              </div>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                {members.length} members tracked
              </span>
            </div>

            <div style={{ flex: 1, minHeight: '360px', position: 'relative' }}>
              <MapContainer
                members={members}
                focusedMemberId={focusedMemberId}
                onSelectMember={(m) => setFocusedMemberId(m.id)}
              />
            </div>
          </div>

          {/* Household Member Presence Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px 0',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                Household Presence ({members.length})
              </h3>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary, #757575)' }}>
                Real-time Status
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {members.length === 0 ? (
                <div
                  style={{
                    padding: '32px 16px',
                    textAlign: 'center',
                    borderRadius: '14px',
                    backgroundColor: 'var(--bg-surface, #FFFFFF)',
                    border: '1px dashed var(--border-color, #E2E8F0)',
                    color: 'var(--text-secondary, #757575)',
                  }}
                >
                  <MapPin size={32} style={{ opacity: 0.5, marginBottom: '8px' }} />
                  <p style={{ margin: 0, fontSize: '14px' }}>No household members connected to this code yet.</p>
                </div>
              ) : (
                members.map((member) => {
                  const isSelected = focusedMemberId === member.id;
                  const gmapsUrl = `https://www.google.com/maps?q=${member.lat},${member.lng}`;

                  return (
                    <motion.div
                      key={member.id}
                      whileHover={{ y: -2 }}
                      onClick={() => setFocusedMemberId(member.id)}
                      style={{
                        padding: '14px 16px',
                        borderRadius: '14px',
                        backgroundColor: isSelected ? 'rgba(46, 125, 50, 0.06)' : 'var(--bg-surface, #FFFFFF)',
                        border: isSelected
                          ? '2px solid var(--color-primary, #2E7D32)'
                          : '1px solid var(--border-color, #E2E8F0)',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        {/* Member Identity & Role Badge */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{ position: 'relative' }}>
                            <div
                              style={{
                                width: '42px',
                                height: '42px',
                                borderRadius: '50%',
                                backgroundColor: member.role === 'Admin' ? 'var(--color-primary, #2E7D32)' : '#0284C7',
                                color: '#FFFFFF',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: '14px',
                                overflow: 'hidden',
                              }}
                            >
                              {member.photoURL ? (
                                <img
                                  src={member.photoURL}
                                  alt={member.name}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                              ) : (
                                member.initials
                              )}
                            </div>
                            <span
                              style={{
                                position: 'absolute',
                                bottom: '-1px',
                                right: '-1px',
                                width: '10px',
                                height: '10px',
                                borderRadius: '50%',
                                backgroundColor: member.hasLiveCoords ? '#4ADE80' : '#F59E0B',
                                border: '2px solid var(--bg-surface, #FFFFFF)',
                              }}
                            />
                          </div>

                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <h4
                                style={{
                                  margin: 0,
                                  fontSize: '14px',
                                  fontWeight: 700,
                                  color: 'var(--text-primary, #212121)',
                                }}
                              >
                                {member.name}
                              </h4>
                              {member.isCurrentUser && (
                                <span
                                  style={{
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    padding: '1px 6px',
                                    borderRadius: '6px',
                                    backgroundColor: 'rgba(46, 125, 50, 0.12)',
                                    color: 'var(--color-primary, #2E7D32)',
                                  }}
                                >
                                  You
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                              <span
                                style={{
                                  fontSize: '10.5px',
                                  fontWeight: 700,
                                  padding: '1px 8px',
                                  borderRadius: '10px',
                                  backgroundColor:
                                    member.role === 'Admin' ? 'rgba(46, 125, 50, 0.12)' : 'rgba(2, 132, 199, 0.12)',
                                  color: member.role === 'Admin' ? 'var(--color-primary, #2E7D32)' : '#0284C7',
                                }}
                              >
                                {member.role || 'Member'}
                              </span>
                              <span style={{ fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                                • {formatTimeAgo(member.updatedAt)}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Google Maps External Deep Link */}
                        <a
                          href={gmapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title="Open coordinates in Google Maps"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '6px 10px',
                            borderRadius: '8px',
                            backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                            border: '1px solid var(--border-color, #E2E8F0)',
                            color: 'var(--color-secondary, #42A5F5)',
                            fontSize: '12px',
                            fontWeight: 600,
                            textDecoration: 'none',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <span>Maps</span>
                          <ExternalLink size={13} />
                        </a>
                      </div>

                      {/* Coordinates Readout */}
                      <div
                        style={{
                          marginTop: '10px',
                          padding: '6px 10px',
                          borderRadius: '8px',
                          backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)',
                          border: '1px solid var(--border-color, #E2E8F0)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: '11.5px',
                          color: 'var(--text-secondary, #757575)',
                        }}
                      >
                        <span style={{ fontFamily: 'monospace' }}>
                          Lat: {member.lat.toFixed(4)}, Lng: {member.lng.toFixed(4)}
                        </span>
                        {member.accuracy && (
                          <span style={{ fontSize: '10.5px' }}>
                            ±{Math.round(member.accuracy)}m
                          </span>
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Designated Family Safe Zones Grid */}
        <div style={{ marginTop: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
            <Shield size={20} color="var(--color-primary, #2E7D32)" />
            <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
              Designated Family Safe Zones
            </h3>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '14px',
            }}
          >
            {safeZones.map((zone) => {
              const Icon = zone.icon;
              return (
                <div
                  key={zone.name}
                  style={{
                    padding: '14px 16px',
                    borderRadius: '14px',
                    backgroundColor: 'var(--bg-surface, #FFFFFF)',
                    border: '1px solid var(--border-color, #E2E8F0)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
                  }}
                >
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '10px',
                      backgroundColor: 'rgba(46, 125, 50, 0.1)',
                      color: 'var(--color-primary, #2E7D32)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Icon size={20} />
                  </div>
                  <div>
                    <h4 style={{ margin: '0 0 2px 0', fontSize: '14px', fontWeight: 700, color: 'var(--text-primary, #212121)' }}>
                      {zone.name}
                    </h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-secondary, #757575)' }}>
                      <span>Radius: {zone.radius}</span>
                      <span>•</span>
                      <span style={{ color: 'var(--color-primary, #2E7D32)', fontWeight: 600 }}>{zone.status}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
