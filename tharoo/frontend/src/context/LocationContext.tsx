import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../services/api';

export interface KeralaDistrictInfo {
  name: string;
  lat: number;
  lng: number;
}

export const KERALA_DISTRICTS: KeralaDistrictInfo[] = [
  { name: 'Thiruvananthapuram', lat: 8.5241, lng: 76.9366 },
  { name: 'Kollam', lat: 8.8932, lng: 76.6141 },
  { name: 'Pathanamthitta', lat: 9.2648, lng: 76.787 },
  { name: 'Alappuzha', lat: 9.4981, lng: 76.3388 },
  { name: 'Kottayam', lat: 9.5916, lng: 76.5222 },
  { name: 'Idukki', lat: 9.8494, lng: 76.972 },
  { name: 'Ernakulam', lat: 9.9816, lng: 76.2999 },
  { name: 'Thrissur', lat: 10.5276, lng: 76.2144 },
  { name: 'Palakkad', lat: 10.7867, lng: 76.6548 },
  { name: 'Malappuram', lat: 11.051, lng: 76.0711 },
  { name: 'Kozhikode', lat: 11.2588, lng: 75.7804 },
  { name: 'Wayanad', lat: 11.6854, lng: 76.132 },
  { name: 'Kannur', lat: 11.8745, lng: 75.3704 },
  { name: 'Kasaragod', lat: 12.4996, lng: 74.9869 },
];

export function getKeralaDistrictByPin(pin: string): string | null {
  const clean = pin.trim();
  if (!/^[6][789][0-9]{4}$/.test(clean)) return null;
  const prefix3 = Number(clean.slice(0, 3));
  if (prefix3 === 670) return 'Kannur';
  if (prefix3 === 671) return 'Kasaragod';
  if (prefix3 === 673) return 'Kozhikode';
  if (prefix3 === 676) return 'Malappuram';
  if (prefix3 === 678 || prefix3 === 679) return 'Palakkad';
  if (prefix3 === 680) return 'Thrissur';
  if (prefix3 >= 682 && prefix3 <= 683) return 'Ernakulam';
  if (prefix3 === 685) return 'Idukki';
  if (prefix3 === 686) return 'Kottayam';
  if (prefix3 === 688) return 'Alappuzha';
  if (prefix3 === 689) return 'Pathanamthitta';
  if (prefix3 >= 690 && prefix3 <= 691) return 'Kollam';
  if (prefix3 >= 695) return 'Thiruvananthapuram';
  return null;
}

export function findNearestKeralaDistrict(lat: number, lng: number, cityHint?: string): KeralaDistrictInfo {
  if (cityHint) {
    const lower = cityHint.toLowerCase();
    if (lower.includes('calicut') || lower.includes('kozhikode')) return KERALA_DISTRICTS[10];
    if (lower.includes('kochi') || lower.includes('cochin') || lower.includes('ernakulam') || lower.includes('aluva'))
      return KERALA_DISTRICTS[6];
    if (lower.includes('trivandrum') || lower.includes('thiruvananthapuram')) return KERALA_DISTRICTS[0];
    if (lower.includes('trichur') || lower.includes('thrissur')) return KERALA_DISTRICTS[7];
    if (lower.includes('cannanore') || lower.includes('kannur')) return KERALA_DISTRICTS[12];
    if (lower.includes('alleppey') || lower.includes('alappuzha')) return KERALA_DISTRICTS[3];
    if (lower.includes('quilon') || lower.includes('kollam')) return KERALA_DISTRICTS[1];
    if (lower.includes('palghat') || lower.includes('palakkad')) return KERALA_DISTRICTS[8];
    const direct = KERALA_DISTRICTS.find((d) => lower.includes(d.name.toLowerCase()));
    if (direct) return direct;
  }

  let best = KERALA_DISTRICTS[6];
  let bestDist = Infinity;
  for (const d of KERALA_DISTRICTS) {
    const dist = (d.lat - lat) ** 2 + (d.lng - lng) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

async function reverseGeocodeInKerala(lat: number, lng: number): Promise<{ locality: string | null; district: string }> {
  const nearest = findNearestKeralaDistrict(lat, lng);
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const data = await res.json();
    const addr = data?.address || {};
    const locality =
      addr.suburb ||
      addr.neighbourhood ||
      addr.village ||
      addr.town ||
      addr.city_district ||
      addr.city ||
      null;
    const rawDistrict = addr.state_district || addr.county || addr.city || '';
    const matchedDistrict = findNearestKeralaDistrict(lat, lng, rawDistrict);
    return {
      locality: locality && locality.toLowerCase() !== matchedDistrict.name.toLowerCase() ? String(locality) : null,
      district: matchedDistrict.name,
    };
  } catch {
    return { locality: null, district: nearest.name };
  }
}

interface StoredLocationState {
  district: string;
  locality: string | null;
  lat: number;
  lng: number;
  confirmed: boolean;
}

interface LocationContextValue extends StoredLocationState {
  displayName: string;
  locating: boolean;
  setDistrict: (districtName: string) => void;
  setExactCoordinates: (lat: number, lng: number) => Promise<void>;
  requestBrowserLocation: () => Promise<boolean>;
}

const STORAGE_KEY = 'tharoo_location_v2';

const DEFAULT_STATE: StoredLocationState = {
  district: 'Ernakulam',
  locality: null,
  lat: 9.9816,
  lng: 76.2999,
  confirmed: false,
};

const LocationContext = createContext<LocationContextValue>({
  ...DEFAULT_STATE,
  displayName: 'Ernakulam',
  locating: false,
  setDistrict: () => {},
  setExactCoordinates: async () => {},
  requestBrowserLocation: async () => false,
});

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoredLocationState>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as StoredLocationState;
        if (parsed?.district && typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_STATE;
  });

  const [locating, setLocating] = useState(false);

  const persist = (next: StoredLocationState) => {
    setState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.localStorage.setItem('tharoo_district', next.district);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const hasSaved = window.localStorage.getItem(STORAGE_KEY);
    if (hasSaved) return;

    // Silent IP fallback initially so map is centered on their rough city before they confirm exact spot
    apiRequest<{ city: string; latitude: number; longitude: number }>('/location/ip')
      .then((ip) => {
        const matched = findNearestKeralaDistrict(ip.latitude, ip.longitude, ip.city);
        persist({
          district: matched.name,
          locality: null,
          lat: matched.lat,
          lng: matched.lng,
          confirmed: false,
        });
      })
      .catch(() => {});
  }, []);

  const setDistrict = useCallback((districtName: string) => {
    const found = KERALA_DISTRICTS.find((d) => d.name === districtName);
    if (found) {
      persist({
        district: found.name,
        locality: null,
        lat: found.lat,
        lng: found.lng,
        confirmed: true,
      });
    }
  }, []);

  const setExactCoordinates = useCallback(async (lat: number, lng: number) => {
    setLocating(true);
    try {
      const { locality, district } = await reverseGeocodeInKerala(lat, lng);
      persist({
        district,
        locality,
        lat: Math.round(lat * 100000) / 100000,
        lng: Math.round(lng * 100000) / 100000,
        confirmed: true,
      });
    } finally {
      setLocating(false);
    }
  }, []);

  const requestBrowserLocation = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return false;
    setLocating(true);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          await setExactCoordinates(pos.coords.latitude, pos.coords.longitude);
          resolve(true);
        },
        () => {
          setLocating(false);
          resolve(false);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );
    });
  }, [setExactCoordinates]);

  const displayName = state.locality ? `${state.locality}, ${state.district}` : state.district;

  return (
    <LocationContext.Provider
      value={{
        ...state,
        displayName,
        locating,
        setDistrict,
        setExactCoordinates,
        requestBrowserLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  return useContext(LocationContext);
}
