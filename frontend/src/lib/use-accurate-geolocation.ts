import { useState, useCallback, useRef, useEffect } from "react";

export interface AccurateLocation {
  latitude: number;
  longitude: number;
  accuracy: number; // in meters (e.g. 5 means ±5m)
  mapsUrl: string;
  address: string;
  timestamp: string;
  isRefining?: boolean; // true while satellite refinement is running in background
}

export interface UseAccurateGeolocationResult {
  location: AccurateLocation | null;
  locating: boolean;
  error: string | null;
  captureLocation: (options?: { silent?: boolean }) => Promise<AccurateLocation | null>;
  clearLocation: () => void;
  setManualLocation: (addressText: string) => void;
}

const STORAGE_KEY = "gk_active_gps_location";
const MAX_SESSION_CACHE_AGE_MS = 15 * 60 * 1000; // 15 minutes fresh cache

/**
 * High-Speed & High-Accuracy Mobile Geolocation Hook (Rule 1 & Rule 9).
 * Designed for instant mobile response (< 100ms) like Google Maps / Swiggy / Rapido:
 * 1. Pre-loads session-cached coordinates on mount if still fresh (< 15 mins).
 * 2. Stage 1 (Instant Fix): Requests OS-level cached / network position (maximumAge: 5 mins)
 *    which returns in 50-200ms on mobile devices without cold-starting GPS satellites.
 * 3. Stage 2 (Satellite Refinement): Concurrently activates high-accuracy watchPosition to
 *    refine accuracy down to satellite precision (±5m to ±15m) in the background.
 * 4. Auto-captures on page load if browser permission is already granted.
 * 5. Secure-context aware: alerts if running on insecure HTTP over LAN instead of HTTPS.
 * 6. Non-blocking reverse geocoding: coordinates update instantly, locality fills asynchronously.
 */
export function useAccurateGeolocation(initialAddress?: string): UseAccurateGeolocationResult {
  const [location, setLocation] = useState<AccurateLocation | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as AccurateLocation;
        const age = Date.now() - new Date(parsed.timestamp).getTime();
        if (age < MAX_SESSION_CACHE_AGE_MS && parsed.latitude && parsed.longitude) {
          // Always clear transient isRefining flag on reload so UI never stays stuck refining
          return { ...parsed, isRefining: false };
        }
      }
    } catch {
      // Ignore sessionStorage read error
    }
    return null;
  });

  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeWatchIdRef = useRef<number | null>(null);
  const watchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bestPositionRef = useRef<GeolocationPosition | null>(null);
  const hasSettledRef = useRef<boolean>(false);

  // Save valid location to sessionStorage for instant restoration across reloads/steps
  const saveToSession = useCallback((loc: AccurateLocation | null) => {
    if (typeof window === "undefined") return;
    try {
      if (loc && loc.latitude && loc.longitude) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Clean up any pending watch or timer on unmount
  useEffect(() => {
    return () => {
      if (activeWatchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(activeWatchIdRef.current);
      }
      if (watchTimeoutRef.current !== null) {
        clearTimeout(watchTimeoutRef.current);
      }
    };
  }, []);

  // Fast reverse geocoding with 2.5s abort timeout and graceful fallback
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

  const captureLocation = useCallback(async (options?: { silent?: boolean }): Promise<AccurateLocation | null> => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      const err = "Geolocation is not supported by your browser";
      bestPositionRef.current = null;
      setLocation(null);
      saveToSession(null);
      if (!options?.silent) setError(err);
      return null;
    }

    // Check secure context (HTTPS / localhost required on mobile browsers)
    const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (!window.isSecureContext && !isLocalhost) {
      const err = "Mobile GPS requires HTTPS. Please open using the secure tunnel link or localhost.";
      bestPositionRef.current = null;
      setLocation(null);
      saveToSession(null);
      if (!options?.silent) setError(err);
      return null;
    }

    // Clean up any existing active watch
    if (activeWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(activeWatchIdRef.current);
      activeWatchIdRef.current = null;
    }
    if (watchTimeoutRef.current !== null) {
      clearTimeout(watchTimeoutRef.current);
      watchTimeoutRef.current = null;
    }

    bestPositionRef.current = null;
    setError(null);
    setLocating(true);
    hasSettledRef.current = false;

    return new Promise<AccurateLocation | null>((resolve) => {
      let resolvedLocation: AccurateLocation | null = null;

      const handleNewPosition = (pos: GeolocationPosition, isHighAccuracySatellite: boolean) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const roundedAccuracy = Math.round(accuracy);
        const mapsUrl = `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;

        // Only update if no position yet, or if new position is more accurate
        const currentAccuracy = bestPositionRef.current ? bestPositionRef.current.coords.accuracy : Infinity;
        if (!bestPositionRef.current || accuracy <= currentAccuracy) {
          bestPositionRef.current = pos;

          const updated: AccurateLocation = {
            latitude: Number(latitude.toFixed(6)),
            longitude: Number(longitude.toFixed(6)),
            accuracy: roundedAccuracy,
            mapsUrl,
            address: "GPS location captured",
            timestamp: new Date(pos.timestamp).toISOString(),
            isRefining: !isHighAccuracySatellite && roundedAccuracy > 20,
          };

          resolvedLocation = updated;
          setLocation(updated);
          saveToSession(updated);

          // If this is the first fix, resolve immediately so the UI is unblocked (< 200ms)
          if (!hasSettledRef.current) {
            hasSettledRef.current = true;
            resolve(updated);
          }

          // Fetch locality asynchronously without blocking coordinates
          void reverseGeocode(latitude, longitude).then((address) => {
            if (address) {
              setLocation((prev) => {
                if (!prev) return prev;
                const next = { ...prev, address };
                saveToSession(next);
                return next;
              });
            }
          });
        }

        // If satellite accuracy is reached (<= 20m), stop the watch to conserve battery
        if (roundedAccuracy <= 20) {
          if (activeWatchIdRef.current !== null) {
            navigator.geolocation.clearWatch(activeWatchIdRef.current);
            activeWatchIdRef.current = null;
          }
          if (watchTimeoutRef.current !== null) {
            clearTimeout(watchTimeoutRef.current);
            watchTimeoutRef.current = null;
          }
          setLocating(false);
          setLocation((prev) => (prev ? { ...prev, isRefining: false } : prev));
        }
      };

      // 1. FAST FIX: Immediate response via cached/network position (< 200ms on mobile)
      navigator.geolocation.getCurrentPosition(
        (fastPos) => {
          handleNewPosition(fastPos, false);
        },
        () => {
          // If cached fix fails, high-accuracy watch will still proceed below
        },
        { enableHighAccuracy: false, maximumAge: 300000, timeout: 4000 }
      );

      // 2. PRECISION REFINEMENT: Continuous high-accuracy satellite watch (Swiggy / Google Maps pattern)
      try {
        activeWatchIdRef.current = navigator.geolocation.watchPosition(
          (satellitePos) => {
            handleNewPosition(satellitePos, satellitePos.coords.accuracy <= 20);
          },
          (err) => {
            // Permission denied (code 1) is terminal — clear stale coords so CTAs cannot stay enabled
            if (err.code === 1) {
              if (activeWatchIdRef.current !== null) {
                navigator.geolocation.clearWatch(activeWatchIdRef.current);
                activeWatchIdRef.current = null;
              }
              if (watchTimeoutRef.current !== null) {
                clearTimeout(watchTimeoutRef.current);
                watchTimeoutRef.current = null;
              }
              bestPositionRef.current = null;
              setLocation(null);
              saveToSession(null);
              const errMsg = "Location permission denied. Please allow location access in your browser settings.";
              setError(errMsg);
              setLocating(false);
              if (!hasSettledRef.current) {
                hasSettledRef.current = true;
                resolve(null);
              }
            }
          },
          {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 15000,
          }
        );
      } catch {
        // Fallback for browsers with restricted watchPosition
      }

      // Safety timeout: after 10s stop watching and finalize whatever best fix we have
      watchTimeoutRef.current = setTimeout(() => {
        if (activeWatchIdRef.current !== null) {
          navigator.geolocation.clearWatch(activeWatchIdRef.current);
          activeWatchIdRef.current = null;
        }
        setLocating(false);
        setLocation((prev) => (prev ? { ...prev, isRefining: false } : prev));

        if (!hasSettledRef.current) {
          hasSettledRef.current = true;
          if (resolvedLocation) {
            resolve(resolvedLocation);
          } else {
            // Clear stale cached location if current GPS acquisition failed so CTAs stay disabled
            bestPositionRef.current = null;
            setLocation(null);
            saveToSession(null);
            setError("Could not acquire GPS fix. Please ensure location/GPS is turned on in your device.");
            resolve(null);
          }
        }
      }, 10000);
    });
  }, [saveToSession]);

  // Auto-acquire on mount if permission was already granted (Swiggy / Rapido pre-fetch pattern)
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return;

    try {
      navigator.permissions.query({ name: "geolocation" as PermissionName }).then((permissionStatus) => {
        if (permissionStatus.state === "granted") {
          void captureLocation({ silent: true });
        } else if (permissionStatus.state === "denied") {
          bestPositionRef.current = null;
          setLocation(null);
          saveToSession(null);
        }
        permissionStatus.onchange = () => {
          if (permissionStatus.state === "granted") {
            void captureLocation({ silent: true });
          } else if (permissionStatus.state === "denied") {
            bestPositionRef.current = null;
            setLocation(null);
            saveToSession(null);
            setLocating(false);
            setError("Location permission denied. Please allow location access in your browser settings.");
          }
        };
      }).catch(() => {
        // Permissions query unsupported or restricted
      });
    } catch {
      // Ignore
    }
  }, [captureLocation, saveToSession]);

  const clearLocation = useCallback(() => {
    if (activeWatchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(activeWatchIdRef.current);
      activeWatchIdRef.current = null;
    }
    if (watchTimeoutRef.current !== null) {
      clearTimeout(watchTimeoutRef.current);
      watchTimeoutRef.current = null;
    }
    setLocation(null);
    setError(null);
    setLocating(false);
    saveToSession(null);
  }, [saveToSession]);

  const setManualLocation = useCallback((addressText: string) => {
    const trimmed = addressText.trim();
    if (!trimmed) {
      clearLocation();
      return;
    }
    setLocation((prev) => {
      const next: AccurateLocation = {
        latitude: prev?.latitude ?? 0,
        longitude: prev?.longitude ?? 0,
        accuracy: prev?.accuracy ?? 0,
        mapsUrl: prev?.mapsUrl ?? "",
        address: trimmed,
        timestamp: new Date().toISOString(),
      };
      saveToSession(next);
      return next;
    });
  }, [clearLocation, saveToSession]);

  return {
    location,
    locating,
    error,
    captureLocation,
    clearLocation,
    setManualLocation,
  };
}
