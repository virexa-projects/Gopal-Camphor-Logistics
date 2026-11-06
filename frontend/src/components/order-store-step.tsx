import { ArrowRight, Building, Check, ClipboardList, MapPin, Store as StoreIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VisitLocationPin } from "@/components/visit-location-pin";
import { SearchableChoice } from "@/components/searchable-choice";
import type { Store } from "@/lib/workspace-data";
import type { AccurateLocation } from "@/lib/use-accurate-geolocation";

interface OrderStoreStepProps {
  // Cascading selections
  state: string;
  district: string;
  city: string;
  storeName: string;
  storeId: string;
  agency: string;
  storeType?: ("agency" | "store") | undefined;

  // Options
  states: string[];
  districts: string[];
  cities: string[];
  storeNames: string[];
  storeOutlets: Store[];
  agencies: string[];

  // Change handlers
  onStateChange: (state: string) => void;
  onDistrictChange: (district: string) => void;
  onCityChange: (city: string) => void;
  onStoreNameChange: (storeName: string) => void;
  onStoreIdChange: (storeId: string) => void;
  onAgencyChange?: (agency: string) => void;

  // GPS Pinning
  accurateLocation: AccurateLocation | null;
  locating: boolean;
  locationError: string | null;
  onCaptureLocation: () => void;

  // Navigation
  detailsReady: boolean;
  onContinue: () => void;
}

/**
 * Step 1: Hierarchical Outlet Selection & GPS Verification (Rule 1, Rule 3, Rule 4, Rule 6).
 * Follows strict geographical hierarchy: State -> District -> City -> Store -> Address -> Price List.
 * Captures accurate GPS location without manual tampering.
 */
export function OrderStoreStep({
  state,
  district,
  city,
  storeName,
  storeId,
  agency,
  storeType,
  states,
  districts,
  cities,
  storeNames,
  storeOutlets,
  agencies,
  onStateChange,
  onDistrictChange,
  onCityChange,
  onStoreNameChange,
  onStoreIdChange,
  onAgencyChange,
  accurateLocation,
  locating,
  locationError,
  onCaptureLocation,
  detailsReady,
  onContinue,
}: OrderStoreStepProps) {
  return (
    <section className="rounded-xl border border-border bg-card p-3.5 shadow-2xs sm:p-6 md:p-7 lg:p-8 sm:rounded-2xl">
      <div className="mb-4 sm:mb-6">
        <div className="mb-1.5 sm:mb-2 flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-primary">
          <StoreIcon className="size-3.5 sm:size-4" /> Order Details · Step 1 of 3
        </div>
        <h1 className="font-display text-xl font-semibold leading-tight sm:text-2xl md:text-3xl lg:text-3xl">
          Select your outlet
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          Choose state, district, city, store, and capture live visit GPS coordinates.
        </p>
      </div>

      <div className="min-w-0 space-y-3.5 sm:space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
        {/* 1. STATE */}
        <div className="min-w-0">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Building className="size-3.5 text-primary" /> STATE
          </p>
          <SearchableChoice
            label="Select state"
            value={state}
            placeholder="Select a state"
            options={states.map((value) => ({ value, label: value }))}
            onChange={onStateChange}
          />
        </div>

        {/* 2. DISTRICT */}
        <div className="min-w-0">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <MapPin className="size-3.5 text-primary" /> DISTRICT
          </p>
          <SearchableChoice
            label="Select district"
            value={district}
            placeholder={state ? "Select a district" : "Select state first"}
            disabled={!state || districts.length === 0}
            options={districts.map((value) => ({ value, label: value }))}
            onChange={onDistrictChange}
          />
        </div>

        {/* 3. CITY */}
        <div className="min-w-0">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <MapPin className="size-3.5 text-primary" /> CITY
          </p>
          <SearchableChoice
            label="Select city"
            value={city}
            placeholder={district ? "Select a city" : "Select district first"}
            disabled={!district || cities.length === 0}
            options={cities.map((value) => ({ value, label: value }))}
            onChange={onCityChange}
          />
        </div>

        {/* 4. STORE */}
        <div className="min-w-0">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <StoreIcon className="size-3.5 text-primary" /> STORE
          </p>
          <SearchableChoice
            label="Select store"
            value={storeName}
            placeholder={city ? "Select a store" : "Select city first"}
            disabled={!city || storeNames.length === 0}
            options={storeNames.map((value) => ({ value, label: value }))}
            onChange={onStoreNameChange}
          />
        </div>

        {/* 5. STORE ADDRESS */}
        <div className="min-w-0 md:col-span-2">
          <div className="mb-1.5 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <MapPin className="size-3.5 text-primary" /> STORE ADDRESS / OUTLET
            </p>
          </div>
          <SearchableChoice
            label="Select store address"
            value={storeId}
            placeholder={storeName ? "Select an address" : "Select a store first"}
            disabled={!storeName || storeOutlets.length === 0}
            options={storeOutlets.map((outlet) => ({
              value: outlet.id,
              label: outlet.address || outlet.area || outlet.name,
              detail: outlet.area && outlet.address && outlet.address !== outlet.area ? `Area: ${outlet.area}` : undefined,
            }))}
            onChange={(selectedId) => {
              onStoreIdChange(selectedId);
              if (selectedId && !accurateLocation?.latitude && !locating) {
                onCaptureLocation();
              }
            }}
          />
        </div>

        {/* 6. PRICE LIST */}
        <div className="min-w-0 md:col-span-2">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <ClipboardList className="size-3.5 text-primary" /> PRICE LIST
          </p>
          <div className="flex h-11 sm:h-12 w-full items-center justify-between rounded-md border border-input bg-muted/40 px-3 py-2 sm:py-3 text-xs sm:text-sm font-medium text-foreground select-none">
            <span className={agency ? "text-foreground font-semibold" : "text-muted-foreground"}>
              {agency || (storeId ? "Standard Price List" : "Auto-assigned after outlet selection")}
            </span>
            {agency && (
              <span className="inline-flex items-center rounded-md bg-primary/10 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-semibold text-primary">
                {agency}
              </span>
            )}
          </div>
        </div>

        {/* 7. Dedicated High-Accuracy GPS Visit Location (Strictly No Manual Entry, Rule 1) */}
        <div className="min-w-0 md:col-span-2">
          <VisitLocationPin
            location={accurateLocation}
            locating={locating}
            error={locationError}
            onCapture={onCaptureLocation}
          />
        </div>

        {/* 8. Continue Button (Requires both store selection and GPS pin) */}
        <div className="pt-2 md:col-span-2">
          <Button
            size="lg"
            className="h-11 sm:h-12 w-full gap-2 text-xs sm:text-sm font-semibold cursor-pointer shadow-xs"
            disabled={!detailsReady}
            onClick={onContinue}
          >
            Continue to catalog <ArrowRight className="size-4" />
          </Button>
          {!detailsReady && (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {!storeId
                ? "Please select store outlet first."
                : !accurateLocation?.latitude
                ? "Please tap \"Pin GPS Location\" above to enable catalog."
                : "Please complete outlet selection."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
