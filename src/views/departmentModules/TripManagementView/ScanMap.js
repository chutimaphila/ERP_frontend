import React, { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import 'leaflet/dist/leaflet.css';

/**
 * Where a round was scanned (2026-12-16): the driver's phone (red dot) and the vehicle's GPS at
 * that moment (🚐), joined by a dashed line, on OpenStreetMap. Leaflet is loaded only when a panel
 * with a scan opens.
 */
function ScanMap({ phone, vehicle, away }) {
  const box = useRef(null);

  useEffect(() => {
    let map = null;
    let cancelled = false;
    import('leaflet').then((module) => {
      const L = module.default || module;
      if (cancelled || !box.current) return;
      map = L.map(box.current, {
        zoomControl: true, attributionControl: true, scrollWheelZoom: false
      });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);
      const points = [];
      if (phone) {
        L.circleMarker([phone.lat, phone.lng], {
          radius: 8, color: '#FFFFFF', weight: 2, fillColor: '#DC2626', fillOpacity: 1
        }).addTo(map).bindTooltip('มือถือคนขับตอนสแกน');
        points.push([phone.lat, phone.lng]);
      }
      if (vehicle) {
        L.marker([vehicle.lat, vehicle.lng], {
          icon: L.divIcon({
            html: '<div style="font-size:24px;line-height:28px">🚐</div>', className: '', iconSize: [28, 28], iconAnchor: [14, 14]
          })
        }).addTo(map).bindTooltip('รถ (GPS ตอนสแกน)');
        points.push([vehicle.lat, vehicle.lng]);
      }
      if (points.length === 2) {
        L.polyline(points, { color: away ? '#B45309' : '#16A34A', dashArray: '6 6', weight: 2 }).addTo(map);
        map.fitBounds(points, { padding: [40, 40], maxZoom: 17 });
      } else if (points.length === 1) {
        map.setView(points[0], 16);
      }
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (map) map.remove();
    };
  }, [phone, vehicle, away]);

  return <div ref={box} data-testid="scan-map" style={{ height: 260, borderRadius: 8, border: '1px solid #E2E8F0' }} />;
}

ScanMap.propTypes = {
  phone: PropTypes.shape({ lat: PropTypes.number, lng: PropTypes.number }),
  vehicle: PropTypes.shape({ lat: PropTypes.number, lng: PropTypes.number }),
  away: PropTypes.bool
};

ScanMap.defaultProps = { phone: null, vehicle: null, away: false };

export default ScanMap;
