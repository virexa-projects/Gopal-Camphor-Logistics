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
      const err = "GPS hardware not available in this browser. Please enter location manually.";
      setError(err);
      return null;
    }

    setLocating(true);

    return new Promise<AccurateLocation | null>((resolve) => {
      // High-accuracy GPS request: forces GPS satellite hardware fix on smartphones
      const gpsOptions: PositionOptions = {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0, // No cached positions, must be live
      };

      const handleSuccess = async (pos: GeolocationPosition) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const mapsUrl = `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;

        const address = await reverseGeocode(latitude, longitude);

        const accurateLoc: AccurateLocation = {
          latitude: Number(latitude.toFixed(6)),
          longitude: Number(longitude.toFixed(6)),
          accuracy: Math.round(accuracy),
          mapsUrl,
          address,
          timestamp: new Date().toISOString(),
        };

        setLocation(accurateLoc);
        setLocating(false);
        resolve(accurateLoc);
      };

      const handleError = (geoErr: GeolocationPositionError) => {
        // If high accuracy times out (e.g. indoor deadzone), attempt secondary fallback
        if (geoErr.code === geoErr.TIMEOUT) {
          navigator.geolocation.getCurrentPosition(
            handleSuccess,
            (fallbackErr) => {
              setLocating(false);
              const msg =
                fallbackErr.code === fallbackErr.PERMISSION_DENIED
                  ? "Location permission was denied. Please allow location in browser settings."
                  : "GPS signal weak or unavailable. You can enter location manually.";
              setError(msg);
              resolve(null);
            },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 30000 },
          );
        } else {
          setLocating(false);
          const msg =
            geoErr.code === geoErr.PERMISSION_DENIED
              ? "Location permission was denied. Please allow location in browser settings."
              : "Unable to acquire GPS position. You can enter location manually.";
          setError(msg);
          resolve(null);
        }
      };

      navigator.geolocation.getCurrentPosition(handleSuccess, handleError, gpsOptions);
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
