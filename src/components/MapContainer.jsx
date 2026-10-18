import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * Reusable Interactive Leaflet Map for Family Location Tracking
 * Features:
 * - OpenStreetMap tiles with dark/light theme integration
 * - Custom animated L.divIcon markers with pulsing radiating halos
 * - Battery percentage and timestamp tags on pins
 * - Smooth camera panning / flyTo centering on family members
 */
export default function MapContainer({
  members = [],
  focusedMemberId = null,
  centerCoords = null,
  zoom = 13,
  onMarkerClick,
  height = '480px'
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({});

  // Initialize Map Instance
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Prevent duplicate map initialization
    if (!mapInstanceRef.current) {
      const defaultCenter = centerCoords || [-26.2041, 28.0473]; // Default Johannesburg coords or fallback

      const map = L.map(mapContainerRef.current, {
        center: defaultCenter,
        zoom: zoom,
        zoomControl: false,
        attributionControl: true
      });

      // Standard OpenStreetMap tiles
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }).addTo(map);

      // Add zoom control at bottom right
      L.control.zoom({ position: 'bottomright' }).addTo(map);

      mapInstanceRef.current = map;

      // Invalidate size to ensure clean tile rendering
      setTimeout(() => {
        map.invalidateSize();
      }, 250);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Sync Markers when members prop updates
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Remove existing markers
    Object.values(markersRef.current).forEach((marker) => {
      marker.remove();
    });
    markersRef.current = {};

    if (!members || members.length === 0) return;

    const bounds = [];

    members.forEach((member) => {
      if (!member.lat || !member.lng) return;

      const position = [member.lat, member.lng];
      bounds.push(position);

      // Battery color status
      const batteryColor =
        member.battery > 50 ? '#2E7D32' : member.battery > 20 ? '#FB8C00' : '#EF4444';

      // Custom animated HTML Pin with radiating halo
      const customIcon = L.divIcon({
        className: 'leaflet-custom-family-marker',
        html: `
          <div class="family-map-pin">
            <div class="pin-halo ${member.isLive ? 'pulse-halo' : ''}"></div>
            <div class="pin-avatar" style="background: ${member.avatarBg || '#2E7D32'};">
              ${member.initials || member.name?.charAt(0) || 'U'}
            </div>
            <div class="pin-badge">
              <span class="pin-battery" style="color: ${batteryColor};">🔋 ${member.battery ?? 100}%</span>
            </div>
          </div>
        `,
        iconSize: [46, 46],
        iconAnchor: [23, 23],
        popupAnchor: [0, -26]
      });

      const marker = L.marker(position, { icon: customIcon }).addTo(map);

      // Rich Family Member Popup
      const popupContent = `
        <div class="map-popup-card">
          <div class="popup-header">
            <div class="popup-avatar" style="background: ${member.avatarBg || '#2E7D32'};">
              ${member.initials || member.name?.charAt(0) || 'U'}
            </div>
            <div>
              <div class="popup-name">${member.name}</div>
              <span class="popup-role">${member.role || 'Family Member'}</span>
            </div>
          </div>
          <div class="popup-location-name">📍 ${member.locationName || 'Verified Coordinates'}</div>
          <div class="popup-meta-row">
            <span>🔋 ${member.battery ?? 100}% Battery</span>
            <span>⏱ ${member.updatedAgo || 'Active'}</span>
          </div>
          <div class="popup-coords">GPS: ${member.lat.toFixed(4)}°, ${member.lng.toFixed(4)}°</div>
        </div>
      `;

      marker.bindPopup(popupContent, {
        className: 'custom-leaflet-popup',
        closeButton: false,
        offset: [0, -10]
      });

      marker.on('click', () => {
        if (onMarkerClick) onMarkerClick(member);
      });

      markersRef.current[member.id] = marker;
    });

    // Fit map bounds to view all family members if no specific focus is set
    if (!focusedMemberId && bounds.length > 1) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [members]);

  // Center / Fly to focused member when changed
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusedMemberId) return;

    const focusedMember = members.find((m) => m.id === focusedMemberId);
    if (focusedMember && focusedMember.lat && focusedMember.lng) {
      map.flyTo([focusedMember.lat, focusedMember.lng], 16, {
        animate: true,
        duration: 1.2
      });

      // Auto open popup
      const marker = markersRef.current[focusedMemberId];
      if (marker) {
        setTimeout(() => {
          marker.openPopup();
        }, 600);
      }
    }
  }, [focusedMemberId, members]);

  // Direct centerCoords flyTo
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !centerCoords) return;

    map.flyTo(centerCoords, 16, {
      animate: true,
      duration: 1.2
    });
  }, [centerCoords]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: height,
        borderRadius: '16px',
        overflow: 'hidden',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
        border: '1px solid var(--border-color, #E2E8F0)'
      }}
    >
      <div
        ref={mapContainerRef}
        style={{
          width: '100%',
          height: '100%',
          backgroundColor: 'var(--bg-surface-subtle, #FAFAFA)'
        }}
      />
    </div>
  );
}

