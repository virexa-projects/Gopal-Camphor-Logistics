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
      className={`rounded-xl border border-border bg-card p-4 transition-all shadow-xs ${className}`}
    >
      {/* Header Info Block - Full width to prevent mobile text squishing */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary mt-0.5">
            <Navigation className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
                Store Visit GPS Location
              </h4>
              {hasCoordinates && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="size-3" /> Pinned
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
              Accurate satellite coordinates proving physical shop visit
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
            className="hidden sm:inline-flex h-8 gap-1.5 text-xs font-semibold cursor-pointer shrink-0"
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
        <div className="mt-3.5 rounded-lg border border-border/80 bg-muted/40 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-mono font-semibold text-foreground">
              <MapPin className="size-3.5 text-primary shrink-0" />
              <span>
                {location.latitude.toFixed(6)}°, {location.longitude.toFixed(6)}°
              </span>
            </div>

            <div className="flex items-center gap-2">
              {location.accuracy > 0 && (
                <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  Accuracy: ±{location.accuracy}m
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

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-foreground/90 font-medium">
            <div className="min-w-0 truncate">
              <span className="font-normal text-muted-foreground">Locality: </span>
              {location.address || "Live coordinates recorded"}
            </div>

            {/* Mobile-only compact update button */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCapture}
              disabled={locating}
              className="sm:hidden h-7 gap-1 px-2 text-[11px] text-primary hover:bg-primary/10 cursor-pointer ml-auto"
            >
              {locating ? (
                <RotateCw className="size-3 animate-spin" />
              ) : (
                <Crosshair className="size-3" />
              )}
              <span>{locating ? "Acquiring..." : "Update GPS"}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Action Button When NOT Yet Pinned (Full-width clean mobile layout) */}
      {!hasCoordinates && (
        <div className="mt-3.5 space-y-2">
          <Button
            type="button"
            variant="default"
            size="default"
            onClick={onCapture}
            disabled={locating}
            className="h-10 w-full gap-2 text-xs font-semibold cursor-pointer shadow-xs"
          >
            {locating ? (
              <>
                <RotateCw className="size-4 animate-spin" />
                <span>Acquiring high-accuracy GPS coordinates...</span>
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
              Tap when at the store before proceeding to catalog.
            </p>
          )}
        </div>
      )}

      {/* Error / Warning Notice */}
      {error && !locating && (
        <div className="mt-3 flex items-start justify-between gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <div className="flex items-start gap-2">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <p>{error}</p>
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
