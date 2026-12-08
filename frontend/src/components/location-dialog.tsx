import * as React from "react";
import { Loader2, Plus, X, MapPin, Building2, Map, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import {
  useLocationTreeQuery,
  useCreateLocationMutation,
  useBulkCreateLocationMutation,
  useUpdateLocationMutation,
} from "@/hooks/useLocations";
import type { LocationItem } from "@/lib/location-api";

export interface LocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingLocation: LocationItem | null;
  onSuccess?: () => void;
}

/**
 * Intelligent Master Location modal dialog (Rule 1, Rule 2, Rule 3, Rule 4).
 * Eliminates repetitive data entry with creatable/searchable cascading dropdowns for State,
 * District, and City, plus support for multi-city batch creation and "keep selected" workflow.
 */
export function LocationDialog({
  open,
  onOpenChange,
  editingLocation,
  onSuccess,
}: LocationDialogProps) {
  const treeQuery = useLocationTreeQuery();
  const createMutation = useCreateLocationMutation();
  const bulkCreateMutation = useBulkCreateLocationMutation();
  const updateMutation = useUpdateLocationMutation();

  const isEditing = Boolean(editingLocation);

  // Form states
  const [selectedState, setSelectedState] = React.useState("");
  const [selectedDistrict, setSelectedDistrict] = React.useState("");
  const [cityInput, setCityInput] = React.useState("");
  const [cityTags, setCityTags] = React.useState<string[]>([]);
  const [isActive, setIsActive] = React.useState(true);
  const [keepSelected, setKeepSelected] = React.useState(false);

  const findCaseMatch = <T,>(record: Record<string, T> | undefined, target: string): T | undefined => {
    if (!record) return undefined;
    const lower = target.toLowerCase();
    const key = Object.keys(record).find((k) => k.toLowerCase() === lower);
    return key ? record[key] : undefined;
  };

  // Master tree data
  const tree = treeQuery.data?.data;
  const availableStates = React.useMemo(() => tree?.states || [], [tree?.states]);

  // Dynamic districts based on selected state (case-insensitive)
  const availableDistricts = React.useMemo(() => {
    if (selectedState) {
      const matched = findCaseMatch(tree?.districtsByState, selectedState);
      if (matched) return matched;
    }
    return tree?.districts || [];
  }, [selectedState, tree]);

  // Existing cities in selected district or state (case-insensitive)
  const existingDistrictCities = React.useMemo(() => {
    if (selectedDistrict) {
      const matchedDist = findCaseMatch(tree?.citiesByDistrict, selectedDistrict);
      if (matchedDist) return matchedDist;
    }
    if (selectedState) {
      const matchedState = findCaseMatch(tree?.citiesByState, selectedState);
      if (matchedState) return matchedState;
    }
    return [];
  }, [selectedState, selectedDistrict, tree]);

  // Populate form on edit or reset on open/close
  React.useEffect(() => {
    if (!open) {
      setKeepSelected(false);
      return;
    }
    if (editingLocation) {
      setKeepSelected(false);
      setSelectedState(editingLocation.state || "");
      setSelectedDistrict(editingLocation.district || "");
      setCityInput(editingLocation.city || "");
      setCityTags([]);
      setIsActive(editingLocation.active ?? true);
    } else if (!keepSelected) {
      setSelectedState("");
      setSelectedDistrict("");
      setCityInput("");
      setCityTags([]);
      setIsActive(true);
    }
  }, [open, editingLocation, keepSelected]);

  // When state changes in add mode, check if current district belongs to it
  const handleStateChange = (newState: string) => {
    setSelectedState(newState);
    if (!isEditing && newState) {
      const validDistricts = findCaseMatch(tree?.districtsByState, newState) || [];
      if (selectedDistrict && !validDistricts.some((d) => d.toLowerCase() === selectedDistrict.toLowerCase())) {
        setSelectedDistrict("");
      }
    }
  };

  // Add city tag from current input (splits commas or trims)
  const addCityTagFromInput = (text: string) => {
    const pieces = text
      .split(/[,;\n]/)
      .map((p) => p.trim())
      .filter((p) => Boolean(p) && !cityTags.includes(p));

    if (pieces.length > 0) {
      setCityTags((prev) => [...prev, ...pieces]);
      setCityInput("");
    }
  };

  const handleCityKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addCityTagFromInput(cityInput);
    }
  };

  const removeCityTag = (tag: string) => {
    setCityTags((prev) => prev.filter((t) => t !== tag));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedState = selectedState.trim();
    if (!trimmedState) {
      toast.error("Please select or enter a State name");
      return;
    }

    const trimmedDistrict = selectedDistrict.trim() || null;

    try {
      if (isEditing && editingLocation) {
        // Single edit
        await updateMutation.mutateAsync(
          {
            id: editingLocation.id,
            payload: {
              state: trimmedState,
              district: trimmedDistrict,
              city: cityInput.trim() || null,
              active: isActive,
            },
          },
          {
            onSuccess: () => {
              onOpenChange(false);
              onSuccess?.();
            },
          }
        );
        return;
      }

      // Add mode: combine city tags and current input text
      const pendingInputPieces = cityInput
        .split(/[,;\n]/)
        .map((p) => p.trim())
        .filter(Boolean);

      const allCitiesToAdd = Array.from(new Set([...cityTags, ...pendingInputPieces]));

      if (allCitiesToAdd.length > 1) {
        // Bulk add multiple cities under State & District in one shot!
        await bulkCreateMutation.mutateAsync(
          {
            state: trimmedState,
            district: trimmedDistrict,
            cities: allCitiesToAdd,
            active: isActive,
          },
          {
            onSuccess: () => {
              if (keepSelected) {
                setCityTags([]);
                setCityInput("");
                toast.info("State and district kept selected. You can add more locations now.");
              } else {
                onOpenChange(false);
              }
              onSuccess?.();
            },
          }
        );
      } else {
        // Single or 1 city entry
        const singleCity = allCitiesToAdd.length === 1 && allCitiesToAdd[0] ? allCitiesToAdd[0] : null;
        await createMutation.mutateAsync(
          {
            state: trimmedState,
            district: trimmedDistrict,
            city: singleCity,
            active: isActive,
          },
          {
            onSuccess: () => {
              if (keepSelected) {
                setCityTags([]);
                setCityInput("");
                toast.info("State and district kept selected. You can add more locations now.");
              } else {
                onOpenChange(false);
              }
              onSuccess?.();
            },
          }
        );
      }
    } catch {
      // Mutation error toast emitted by useLocations hooks
    }
  };

  const isSaving =
    createMutation.isPending ||
    bulkCreateMutation.isPending ||
    updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSave} noValidate>
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              <MapPin className="size-5 text-primary" />
              {isEditing ? "Edit Master Location" : "Add Master Location"}
            </DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Update state, district, or city. Changes sync with all dropdowns."
                : "Select an existing state/district or type a new one. Enter one or multiple cities to register them instantly."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* 1. State Selector */}
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                State <span className="text-destructive">*</span>
              </label>
              <DropdownSelect
                value={selectedState}
                onChange={handleStateChange}
                options={availableStates}
                placeholder="Select or type state..."
                searchPlaceholder="Search state or type new..."
                creatable={true}
                onCreateOption={(val) => {
                  setSelectedState(val);
                }}
              />
             
            </div>

            {/* 2. District Selector */}
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                District / Territory (Pricing Region)
              </label>
              <DropdownSelect
                value={selectedDistrict}
                onChange={(dst) => setSelectedDistrict(dst)}
                options={availableDistricts}
                placeholder="Select or type district..."
                searchPlaceholder="Search district or type new..."
                creatable={true}
                onCreateOption={(val) => {
                  setSelectedDistrict(val);
                }}
              />
             
            </div>

            {/* 3. City / Town Section */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  {isEditing ? "City / Town Name" : "City / Towns (Single or Multiple)"}
                </label>
                {!isEditing && (
                  <span className="text-[11px] text-primary font-medium">
                    Comma-separated supported
                  </span>
                )}
              </div>

              {isEditing ? (
                <Input
                  placeholder="e.g. Salem, Tirupati, Mettur (optional)"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                />
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input
                      placeholder="e.g. Anna Nagar, KK Nagar, Mattuthavani"
                      value={cityInput}
                      onChange={(e) => setCityInput(e.target.value)}
                      onKeyDown={handleCityKeyDown}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="cursor-pointer shrink-0"
                      onClick={() => addCityTagFromInput(cityInput)}
                      disabled={!cityInput.trim()}
                    >
                      <Plus className="size-3.5 mr-1" /> Add
                    </Button>
                  </div>

                  {/* City Tags Badge Cloud */}
                  {cityTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 p-2 rounded-md border border-border bg-muted/30">
                      {cityTags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded-md bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 text-xs font-medium"
                        >
                          {tag}
                          <button
                            type="button"
                            onClick={() => removeCityTag(tag)}
                            className="text-primary/70 hover:text-primary cursor-pointer"
                          >
                            <X className="size-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Existing cities quick pills */}
                  {existingDistrictCities.length > 0 && (
                    <div className="pt-1">
                      <span className="block text-[11px] font-medium text-muted-foreground mb-1">
                        Already in this district:
                      </span>
                      <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto pr-1">
                        {existingDistrictCities.slice(0, 10).map((c) => (
                          <span
                            key={c}
                            className="inline-flex items-center gap-1 rounded border border-border bg-card px-1.5 py-0.5 text-[11px] text-muted-foreground"
                          >
                            <Check className="size-2.5 text-primary" /> {c}
                          </span>
                        ))}
                        {existingDistrictCities.length > 10 && (
                          <span className="text-[10px] text-muted-foreground self-center">
                            +{existingDistrictCities.length - 10} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Active switch */}
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5">
              <span>
                <span className="block text-sm font-medium">Active in Dropdowns</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="size-4 accent-[var(--primary)]"
              />
            </label>

            {/* Keep state & district selected (Only in add mode) */}
            {!isEditing && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
                <input
                  type="checkbox"
                  checked={keepSelected}
                  onChange={(e) => setKeepSelected(e.target.checked)}
                  className="rounded border-border accent-[var(--primary)]"
                />
                Keep state &amp; district selected after saving to quickly add more
              </label>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving || !selectedState.trim()}
              className="cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" /> Saving...
                </>
              ) : (
                "Save Location"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
