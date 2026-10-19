import { useState, useCallback } from "react";

export interface AccurateLocation {
  latitude: number;
  longitude: number;
  accuracy: number; // in meters (e.g. 5 means ±5m)
  mapsUrl: string;
  address: string;
  timestamp: string;
}

export interface UseAccurateGeolocationResult {
  location: AccurateLocation | null;
  locating: boolean;
  error: string | null;
  captureLocation: () => Promise<AccurateLocation | null>;
  clearLocation: () => void;
  setManualLocation: (addressText: string) => void;
}

/**
 * High-Accuracy Geolocation Hook for Field Marketing Sales (Rule 1 & Rule 9).
 * Uses hardware GPS sensors (enableHighAccuracy) with 0 maximumAge to prevent stale cached fixes.
 * Generates accurate decimal coordinates (up to 6 decimals) and direct Google Maps links.
 */
export function useAccurateGeolocation(initialAddress?: string): UseAccurateGeolocationResult {
  const [location, setLocation] = useState<AccurateLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reverse geocode lat/lng to readable locality name using Nominatim API
  const reverseGeocode = async (lat: number, lon: number): Promise<string> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`,
        {
          signal: controller.signal,
          headers: {
            "Accept-Language": "en-IN,en;q=0.9",
          },
        },
      );
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error("Reverse geocode failed");
      const json = await res.json();
      const addr = json.address ?? {};
      const parts = [
        addr.suburb,
        addr.neighbourhood,
        addr.road,
        addr.city_district,
        addr.city,
        addr.town,
        addr.state,
      ].filter((val, idx, all) => Boolean(val) && all.indexOf(val) === idx);

      return parts.slice(0, 3).join(", ") || `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    } catch {
      // Graceful fallback to formatted coordinate string
      return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    }
  };

  const captureLocation = useCallback(async (): Promise<AccurateLocation | null> => {
    setError(null);

    if (typeof window === "undefined" || !navigator.geolocation) {
      alert("Geolocation is not supported");
      setError("Geolocation is not supported");
      return null;
    }

    setLocating(true);

    return new Promise<AccurateLocation | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude, accuracy } = position.coords;

          console.log("Latitude:", latitude);
          console.log("Longitude:", longitude);
          console.log("Accuracy:", accuracy, "meters");

          alert(`Lat: ${latitude}\nLong: ${longitude}\nAccuracy: ±${accuracy}m`);

          const mapsUrl = `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;

          const accurateLoc: AccurateLocation = {
            latitude: Number(latitude.toFixed(6)),
            longitude: Number(longitude.toFixed(6)),
            accuracy: Math.round(accuracy),
            mapsUrl,
            address: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
            timestamp: new Date().toISOString(),
          };

          setLocation(accurateLoc);
          setLocating(false);
          resolve(accurateLoc);

          // Asynchronously resolve human-readable locality without blocking coordinate display
          try {
            const address = await reverseGeocode(latitude, longitude);
            if (address) {
              setLocation((prev) => (prev ? { ...prev, address } : prev));
            }
          } catch {
            // Keep coordinates as fallback address
          }
        },
        (error) => {
          console.error("Location error:", error);
          alert(`Location error: ${error.message}`);
          setLocating(false);
          setError(`Location error: ${error.message}`);
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 0,
        },
      );
    });
  }, []);

  const clearLocation = useCallback(() => {
    setLocation(null);
    setError(null);
  }, []);

  const setManualLocation = useCallback((addressText: string) => {
    const trimmed = addressText.trim();
    if (!trimmed) {
      setLocation(null);
      return;
    }
    setLocation((prev) => ({
      latitude: prev?.latitude ?? 0,
      longitude: prev?.longitude ?? 0,
      accuracy: prev?.accuracy ?? 0,
      mapsUrl: prev?.mapsUrl ?? "",
      address: trimmed,
      timestamp: new Date().toISOString(),
    }));
  }, []);

  return {
    location,
    locating,
    error,
    captureLocation,
    clearLocation,
    setManualLocation,
  };
}
