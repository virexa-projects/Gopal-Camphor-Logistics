import React from "react";
import {
  Navigation,
  Crosshair,
  MapPin,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  RotateCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";

interface VisitLocationPinProps {
  location: AccurateLocation | null;
  locating: boolean;
  error: string | null;
  onCapture: () => void;
  className?: string;
}

/**
 * Visit Location Pin Component (Rule 1, Rule 3, Rule 4, Rule 6).
 * Captures high-accuracy GPS coordinates (Latitude & Longitude) directly via device hardware.
 * Responsive across mobile (xs/sm) and desktop (md/lg/xl) without text cramping or awkward line breaks.
 */
export function VisitLocationPin({
  location,
  locating,
  error,
  onCapture,
  className = "",
}: VisitLocationPinProps) {
  const hasCoordinates = Boolean(location?.latitude && location?.longitude);

  return (
    <div
      className={`rounded-2xl border transition-all ${
        hasCoordinates
          ? "border-emerald-500/30 bg-emerald-500/[0.03] dark:bg-emerald-500/[0.05]"
          : "border-border bg-card"
      } p-3.5 sm:p-4 shadow-xs ${className}`}
    >
      {/* Mobile-first Header Info Block */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span
            className={`grid size-9 shrink-0 place-items-center rounded-xl transition-colors ${
              hasCoordinates
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-primary/10 text-primary"
            }`}
          >
            {hasCoordinates ? (
              <CheckCircle2 className="size-4.5" />
            ) : (
              <Navigation className={`size-4.5 ${locating ? "animate-spin" : ""}`} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                STORE VISIT GPS LOCATION
              </h4>
              {hasCoordinates ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                  Required
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground truncate">
              {hasCoordinates
                ? location?.address || "Accurate coordinates pinned"
                : "Accurate satellite coordinates proving physical shop visit"}
            </p>
          </div>
        </div>

        {/* Desktop / Pinned compact action */}
        {hasCoordinates && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCapture}
            disabled={locating}
            className="hidden sm:inline-flex h-8 gap-1.5 text-xs font-semibold cursor-pointer shrink-0 rounded-lg"
          >
            {locating ? (
              <>
                <RotateCw className="size-3.5 animate-spin" />
                <span>Acquiring...</span>
              </>
            ) : (
              <>
                <Crosshair className="size-3.5 text-primary" />
                <span>Update GPS</span>
              </>
            )}
          </Button>
        )}
      </div>

      {/* Captured Location Display Card */}
      {hasCoordinates && location && (
        <div className="mt-3 rounded-xl border border-border/70 bg-background/80 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-mono font-semibold text-foreground">
              <MapPin className="size-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {location.latitude.toFixed(6)}°, {location.longitude.toFixed(6)}°
              </span>
            </div>

            <div className="flex items-center gap-2">
              {location.accuracy > 0 && (
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                    location.accuracy <= 50
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  }`}
                >
                  ±{location.accuracy >= 1000 ? `${Math.round(location.accuracy / 1000)}km` : `${location.accuracy}m`}{" "}
                  {location.accuracy <= 50 ? "GPS" : "Approx."}
                </span>
              )}

              {location.mapsUrl && (
                <a
                  href={location.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                >
                  <span>Google Maps</span>
                  <ExternalLink className="size-3" />
                </a>
              )}
            </div>
          </div>

          {location.accuracy > 100 && (
            <div className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 p-2 text-[11px] leading-tight text-amber-700 dark:text-amber-400">
              <AlertCircle className="size-3.5 shrink-0 mt-0.5" />
              <span>
                Desktop / Wi-Fi IP location detected (±{Math.round(location.accuracy / 1000)}km). To capture exact shop coordinates (±5m), open on a mobile phone with GPS enabled.
              </span>
            </div>
          )}

          <div className="flex items-center justify-between pt-1 border-t border-border/40 sm:hidden text-xs">
            <span className="text-[11px] text-muted-foreground truncate max-w-[190px]">
              {location.address || "Verified shop coordinates"}
            </span>
            <button
              type="button"
              onClick={onCapture}
              disabled={locating}
              className="text-[11px] font-semibold text-primary hover:underline cursor-pointer shrink-0"
            >
              {locating ? "Acquiring..." : "Update GPS"}
            </button>
          </div>
        </div>
      )}

      {/* Action Button When NOT Yet Pinned (Mobile-First Touch Target) */}
      {!hasCoordinates && (
        <div className="mt-3 space-y-1.5">
          <Button
            type="button"
            variant="default"
            size="lg"
            onClick={onCapture}
            disabled={locating}
            className="h-11 sm:h-12 w-full gap-2 text-sm font-semibold cursor-pointer rounded-xl shadow-xs active:scale-[0.99] transition-transform"
          >
            {locating ? (
              <>
                <RotateCw className="size-4 animate-spin" />
                <span>Acquiring high-accuracy GPS...</span>
              </>
            ) : (
              <>
                <Crosshair className="size-4" />
                <span>Pin GPS Location</span>
              </>
            )}
          </Button>

          {!locating && !error && (
            <p className="text-center text-[11px] text-muted-foreground">
              Tap when at the store to unlock the product catalog.
            </p>
          )}
        </div>
      )}

      {/* Error / Warning Notice */}
      {error && !locating && (
        <div className="mt-3 flex items-start justify-between gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <div className="flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <p className="leading-tight">{error}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCapture}
            className="h-6 px-2 text-[11px] text-destructive hover:bg-destructive/15 shrink-0"
          >
            Retry GPS
          </Button>
        </div>
      )}
    </div>
  );
}
