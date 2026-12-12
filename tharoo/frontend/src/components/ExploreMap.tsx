import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatPaise } from '../services/api';
import type { ListingSummary } from './ListingCard';

export interface MapListing extends ListingSummary {
  latitude?: number | null;
  longitude?: number | null;
  distance_km?: number | null;
}

export function ExploreMap({
  center,
  cityLabel,
  listings,
  radiusKm = 40,
  showRadius = true,
  fullScreen = false,
  onPickLocation,
}: {
  center: { lat: number; lng: number };
  cityLabel: string;
  listings: MapListing[];
  radiusKm?: number;
  showRadius?: boolean;
  fullScreen?: boolean;
  onPickLocation?: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onPickRef = useRef(onPickLocation);
  onPickRef.current = onPickLocation;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [center.lat, center.lng],
      zoom: 10,
      zoomControl: false,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    // Allow tapping anywhere on the map to move/confirm exact location pin
    map.on('click', (e: L.LeafletMouseEvent) => {
      onPickRef.current?.(e.latlng.lat, e.latlng.lng);
    });

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    const targetZoom = !showRadius ? 8 : radiusKm <= 12 ? 12 : radiusKm <= 25 ? 10 : 9;
    map.setView([center.lat, center.lng], targetZoom, { animate: true });
    layer.clearLayers();

    if (showRadius) {
      L.circle([center.lat, center.lng], {
        radius: radiusKm * 1000,
        color: '#1B4332',
        fillColor: '#2D6A4F',
        fillOpacity: 0.07,
        weight: 1.5,
        dashArray: '6 6',
      }).addTo(layer);
    }

    // Custom draggable pin icon for the user's exact location
    const pinIcon = L.divIcon({
      className: '',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      html: `<div style="width:28px;height:28px;border-radius:999px;background:rgba(27,67,50,0.18);display:flex;align-items:center;justify-content:center;cursor:grab;">
        <div style="width:14px;height:14px;border-radius:999px;background:#1B4332;border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>
      </div>`,
    });

    const userMarker = L.marker([center.lat, center.lng], {
      icon: pinIcon,
      draggable: true,
    })
      .bindPopup(
        `<div style="font-family:Inter,sans-serif;font-size:12px;">
          <strong>${cityLabel}</strong><br/>
          <span style="color:#5A6660;font-size:11px;">Drag pin or tap map to adjust spot</span>
        </div>`
      )
      .addTo(layer);

    userMarker.on('dragend', () => {
      const pos = userMarker.getLatLng();
      onPickRef.current?.(pos.lat, pos.lng);
    });

    // Listing markers
    for (const item of listings) {
      if (typeof item.latitude !== 'number' || typeof item.longitude !== 'number') continue;
      const priceText = item.pricing_type === 'free' ? 'Free' : formatPaise(item.price_paise);
      const distText = typeof item.distance_km === 'number' ? ` • ${item.distance_km} km` : '';

      L.circleMarker([item.latitude, item.longitude], {
        radius: 8,
        color: '#ffffff',
        weight: 2,
        fillColor: '#2D6A4F',
        fillOpacity: 0.95,
      })
        .bindPopup(
          `<div style="min-width:150px;font-family:Inter,sans-serif;">
            <div style="font-weight:700;color:#1B4332;font-size:13px;">${priceText}</div>
            <div style="font-weight:600;font-size:12px;margin:2px 0;">${item.title.replace(/</g, '&lt;')}</div>
            <div style="font-size:11px;color:#5A6660;margin-bottom:6px;">${item.district}${distText}</div>
            <a href="/listing/${item.id}" style="color:#1B4332;font-weight:600;font-size:12px;text-decoration:underline;">View →</a>
          </div>`
        )
        .addTo(layer);
    }
  }, [center.lat, center.lng, cityLabel, listings, radiusKm, showRadius]);

  return (
    <div className={fullScreen ? 'w-full h-full' : 'bg-white rounded-2xl border border-[#E3E8E5] overflow-hidden'}>
      <div ref={containerRef} className={fullScreen ? 'w-full h-full z-0' : 'w-full h-64 sm:h-72 z-0'} />
    </div>
  );
}
