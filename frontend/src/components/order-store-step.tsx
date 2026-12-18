import { ArrowRight, Building, ClipboardCheck, ClipboardList, MapPin, Store as StoreIcon } from "lucide-react";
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
  area?: string | undefined;
  storeName: string;
  storeId: string;
  agency: string;
  storeType?: ("agency" | "store") | undefined;

  // Options
  states: string[];
  districts: string[];
  cities: string[];
  areas?: string[] | undefined;
  storeNames: string[];
  storeOutlets: Store[];
  agencies: string[];

  // Change handlers
  onStateChange: (state: string) => void;
  onDistrictChange: (district: string) => void;
  onCityChange: (city: string) => void;
  onAreaChange?: ((area: string) => void) | undefined;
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
  onLogStoreVisit?: () => void;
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
  area = "",
  storeName,
  storeId,
  agency,
  storeType,
  states,
  districts,
  cities,
  areas = [],
  storeNames,
  storeOutlets,
  agencies,
  onStateChange,
  onDistrictChange,
  onCityChange,
  onAreaChange,
  onStoreNameChange,
  onStoreIdChange,
  onAgencyChange,
  accurateLocation,
  locating,
  locationError,
  onCaptureLocation,
  detailsReady,
  onContinue,
  onLogStoreVisit,
}: OrderStoreStepProps) {
  const hasValidGps = Boolean(
    accurateLocation &&
      Number.isFinite(accurateLocation.latitude) &&
      Number.isFinite(accurateLocation.longitude) &&
      (accurateLocation.latitude !== 0 || accurateLocation.longitude !== 0) &&
      !locationError,
  );
  const canProceed = detailsReady && hasValidGps;

  return (
    <section className="rounded-xl border border-border bg-card p-3.5 shadow-2xs sm:p-6 md:p-7 lg:p-8 sm:rounded-2xl">
      <div className="mb-4 sm:mb-6">
        <div className="app-kicker mb-1.5 flex items-center gap-1.5">
          <StoreIcon className="size-3.5" /> Order Details · Step 1 of 3
        </div>
        <h1 className="app-page-title">
          Select your outlet
        </h1>
        <p className="app-subtitle mt-1 hidden md:block">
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

        {/* 4. AREA / LOCALITY (Right after City to narrow stores within the selected city) */}
        {onAreaChange && (
          <div className="min-w-0">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <MapPin className="size-3.5 text-primary" /> AREA / LOCALITY
            </p>
            <SearchableChoice
              label="Select area or locality"
              value={area}
              placeholder={!city ? "Select city first" : areas.length === 0 ? "All areas (none listed)" : "All areas"}
              disabled={!city || areas.length === 0}
              options={
                city && areas.length > 0
                  ? [
                      ...(areas.length > 1 ? [{ value: "", label: "All areas" }] : []),
                      ...areas.map((value) => ({ value, label: value })),
                    ]
                  : []
              }
              onChange={onAreaChange}
            />
          </div>
        )}

        {/* 5. STORE */}
        <div className={`min-w-0 ${onAreaChange ? "md:col-span-2" : ""}`}>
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

        {/* 6. STORE ADDRESS */}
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

        {/* 7. PRICE LIST */}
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

        {/* 8. Dedicated High-Accuracy GPS Visit Location (Strictly No Manual Entry, Rule 1) */}
        <div className="min-w-0 md:col-span-2">
          <VisitLocationPin
            location={accurateLocation}
            locating={locating}
            error={locationError}
            onCapture={onCaptureLocation}
          />
        </div>

        {/* 9. Continue Button & Store Visited (No Order) CTA (Requires store selection and GPS pin) */}
        <div className="pt-2 md:col-span-2 space-y-2.5">
          {/* Use grid on xs so stacked buttons retain full h-11 height without flex-1 basis collapse */}
          <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-row">
            <Button
              size="lg"
              className="h-11 sm:h-12 w-full shrink-0 sm:w-auto sm:flex-1 gap-2 text-xs sm:text-sm font-semibold cursor-pointer shadow-xs"
              disabled={!canProceed}
              onClick={onContinue}
            >
              Continue to catalog <ArrowRight className="size-4" />
            </Button>
            {onLogStoreVisit && (
              <Button
                type="button"
                variant="success"
                size="lg"
                className="h-11 sm:h-12 w-full shrink-0 sm:w-auto gap-2 text-xs sm:text-sm font-semibold cursor-pointer"
                disabled={!canProceed}
                onClick={onLogStoreVisit}
              >
                <ClipboardCheck className="size-4" /> Store Visited (No Order)
              </Button>
            )}
          </div>
          {!canProceed && (
            <p className="text-center text-xs text-muted-foreground">
              {!storeId
                ? "Please select store outlet first."
                : locationError
                ? "Please fix GPS access and tap \"Retry GPS\" above to enable catalog or visit log."
                : !hasValidGps
                ? "Please tap \"Pin GPS Location\" above to enable catalog or visit log."
                : "Please complete outlet selection."}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
