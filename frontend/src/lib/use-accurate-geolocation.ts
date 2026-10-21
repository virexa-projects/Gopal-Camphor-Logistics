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
 * High-Speed & High-Accuracy Geolocation Hook for Field Marketing Sales (Rule 1 & Rule 9).
 * Optimized for instant response (< 1-3 seconds) instead of waiting for a 30s timeout:
 * 1. Immediate fast-fix via getCurrentPosition with short cache acceptance (maximumAge: 15s).
 * 2. Adaptive accuracy threshold: immediately accepts good fixes (<= 50m) in milliseconds.
 * 3. Short progressive refinement window (max 3.5s) to acquire tighter satellite accuracy without stalling.
 * 4. Dual-strategy fallback (high accuracy -> standard cell/wifi) if GPS satellite lock takes too long.
 * 5. Asynchronous non-blocking reverse geocoding with fast abort timeout (2.5s).
 */
export function useAccurateGeolocation(initialAddress?: string): UseAccurateGeolocationResult {
  const [location, setLocation] = useState<AccurateLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeWatchIdRef = useRef<number | null>(null);
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bestPositionRef = useRef<GeolocationPosition | null>(null);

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

  // Fast reverse geocoding with 2.5s timeout and graceful fallback
  const reverseGeocode = async (lat: number, lon: number): Promise<string> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2500);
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

    // Clean up any previously running watch or timers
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
    bestPositionRef.current = null;

    return new Promise<AccurateLocation | null>((resolve) => {
      let isSettled = false;

      const finishWithPosition = (position: GeolocationPosition | null) => {
        if (isSettled) return;
        isSettled = true;

        if (activeWatchIdRef.current !== null) {
          navigator.geolocation.clearWatch(activeWatchIdRef.current);
          activeWatchIdRef.current = null;
        }
        if (timeoutIdRef.current !== null) {
          clearTimeout(timeoutIdRef.current);
          timeoutIdRef.current = null;
        }

        if (!position) {
          setError("Location unavailable. Please check device GPS and permissions.");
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

        // Fetch human-readable locality asynchronously without blocking coordinates
        void reverseGeocode(latitude, longitude).then((address) => {
          if (address) {
            setLocation((prev) => (prev ? { ...prev, address } : prev));
          }
        });
      };

      // 1. FAST FIX: Use cached position if available within last 15s or fast GPS fix (<= 50m)
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!bestPositionRef.current || pos.coords.accuracy < bestPositionRef.current.coords.accuracy) {
            bestPositionRef.current = pos;
          }
          // If accuracy is good (<= 50m), finish immediately within milliseconds!
          if (pos.coords.accuracy <= 50) {
            finishWithPosition(pos);
          }
        },
        () => {
          // If high-accuracy getCurrentPosition fails fast, fallback to standard accuracy
          navigator.geolocation.getCurrentPosition(
            (fallbackPos) => {
              if (!bestPositionRef.current || fallbackPos.coords.accuracy < bestPositionRef.current.coords.accuracy) {
                bestPositionRef.current = fallbackPos;
              }
              if (!isSettled && fallbackPos.coords.accuracy <= 100) {
                finishWithPosition(fallbackPos);
              }
            },
            () => {},
            { enableHighAccuracy: false, timeout: 3000, maximumAge: 30000 }
          );
        },
        { enableHighAccuracy: true, timeout: 2500, maximumAge: 15000 }
      );

      // 2. PRECISION REFINEMENT: Watch position concurrently for quick updates
      try {
        activeWatchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            if (!bestPositionRef.current || pos.coords.accuracy < bestPositionRef.current.coords.accuracy) {
              bestPositionRef.current = pos;
            }

            // High accuracy satellite fix (<= 25m) triggers immediate finish
            if (pos.coords.accuracy <= 25) {
              finishWithPosition(pos);
            }
          },
          (err) => {
            if (isSettled) return;
            // Permission denied is terminal
            if (err.code === 1) {
              setError("Location permission denied. Please allow precise location access in browser settings.");
              finishWithPosition(null);
            }
          },
          {
            enableHighAccuracy: true,
            maximumAge: 10000,
            timeout: 4500,
          }
        );
      } catch {
        // Ignore watchPosition error if unsupported
      }

      // 3. Adaptive short timeout: Maximum 3.5 seconds instead of 30 seconds!
      // If we got any position (even 60m-100m), accept it immediately after 3.5s.
      timeoutIdRef.current = setTimeout(() => {
        if (!isSettled) {
          if (bestPositionRef.current) {
            finishWithPosition(bestPositionRef.current);
          } else {
            // Last attempt: standard cell/wi-fi geolocation
            navigator.geolocation.getCurrentPosition(
              (finalPos) => finishWithPosition(finalPos),
              () => finishWithPosition(null),
              { enableHighAccuracy: false, timeout: 2000, maximumAge: 60000 }
            );
          }
        }
      }, 3500);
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
