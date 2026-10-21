import { useState, useCallback, useRef, useEffect } from "react";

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
 * Continuously tracks satellite fixes via watchPosition with enableHighAccuracy.
 * - Stops immediately when high precision (accuracy <= 15m) is acquired.
 * - Samples up to 30s to allow hardware GPS chip to lock satellites.
 * - Cleans up active watch on completion or component unmount.
 */
export function useAccurateGeolocation(initialAddress?: string): UseAccurateGeolocationResult {
  const [location, setLocation] = useState<AccurateLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active watch ID reference to prevent background leaks on unmount
  const activeWatchIdRef = useRef<number | null>(null);
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up any pending watch or timer on unmount
  useEffect(() => {
    return () => {
      if (activeWatchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(activeWatchIdRef.current);
      }
      if (timeoutIdRef.current !== null) {
        clearTimeout(timeoutIdRef.current);
      }
    };
  }, []);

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

      return parts.slice(0, 3).join(", ") || `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
    } catch {
      return `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
    }
  };

  const captureLocation = useCallback(async (): Promise<AccurateLocation | null> => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      const err = "Geolocation is not supported by your browser";
      setError(err);
      return null;
    }

    // Clean up any previously running watch
    if (activeWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(activeWatchIdRef.current);
      activeWatchIdRef.current = null;
    }
    if (timeoutIdRef.current !== null) {
      clearTimeout(timeoutIdRef.current);
      timeoutIdRef.current = null;
    }

    setError(null);
    setLocating(true);

    return new Promise<AccurateLocation | null>((resolve) => {
      let bestPosition: GeolocationPosition | null = null;
      let finished = false;

      const finish = async (position: GeolocationPosition | null) => {
        if (finished) return;
        finished = true;

        if (activeWatchIdRef.current !== null) {
          navigator.geolocation.clearWatch(activeWatchIdRef.current);
          activeWatchIdRef.current = null;
        }
        if (timeoutIdRef.current !== null) {
          clearTimeout(timeoutIdRef.current);
          timeoutIdRef.current = null;
        }

        if (!position) {
          setError("Location unavailable. Check device GPS and permissions.");
          setLocating(false);
          resolve(null);
          return;
        }

        const { latitude, longitude, accuracy } = position.coords;
        const roundedAccuracy = Math.round(accuracy);
        const mapsUrl = `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;

        const result: AccurateLocation = {
          latitude: Number(latitude.toFixed(6)),
          longitude: Number(longitude.toFixed(6)),
          accuracy: roundedAccuracy,
          mapsUrl,
          address: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
          timestamp: new Date(position.timestamp).toISOString(),
        };

        setLocation(result);
        setLocating(false);
        resolve(result);

        // Resolve human-readable address asynchronously without blocking coordinate storage
        try {
          const address = await reverseGeocode(latitude, longitude);
          if (address) {
            setLocation((prev) => (prev ? { ...prev, address } : prev));
          }
        } catch {
          // Keep coordinates as fallback address
        }
      };

      try {
        // 1. Immediate fast-fix via getCurrentPosition (fast network/GPS cache)
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            if (!bestPosition || pos.coords.accuracy < bestPosition.coords.accuracy) {
              bestPosition = pos;
            }
            if (!finished && pos.coords.accuracy <= 40) {
              void finish(pos);
            }
          },
          () => {},
          { enableHighAccuracy: true, timeout: 5000, maximumAge: 30000 }
        );

        // 2. Continuous watchPosition for precision refinement
        activeWatchIdRef.current = navigator.geolocation.watchPosition(
          (position) => {
            if (!bestPosition || position.coords.accuracy < bestPosition.coords.accuracy) {
              bestPosition = position;
            }

            // Stop early when the reported accuracy is 15m or better (true satellite GPS fix)
            if (position.coords.accuracy <= 15) {
              void finish(position);
            }
          },
          (err) => {
            if (finished) return;
            console.error("Geolocation error:", err.code, err.message);
            const errMsg =
              err.code === 1
                ? "Location permission denied. Please allow precise location access."
                : err.code === 2
                  ? "Location unavailable. Please turn on device GPS."
                  : "Location request timed out. Please try again.";
            setError(errMsg);
            void finish(bestPosition);
          },
          {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 30000,
          },
        );

        // 30 seconds progressive window to allow GPS chip to acquire satellite lock
        timeoutIdRef.current = setTimeout(() => {
          void finish(bestPosition);
        }, 30000);
      } catch (err) {
        setLocating(false);
        setError("Error initializing geolocation service.");
        resolve(null);
      }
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
