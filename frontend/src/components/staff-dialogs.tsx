import * as React from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { MultiDropdownSelect } from "@/components/ui/multi-dropdown-select";
import { Eye, EyeOff, UserPlus, Save, Camera, Upload, Loader2, MapPin } from "lucide-react";
import type { StaffItem, CreateStaffPayload, UpdateStaffPayload } from "@/lib/staff-api";
import { useUploadStaffPhotoMutation } from "@/hooks/useStaff";
import { useStoreLocations } from "@/hooks/useStoreLocations";
import { toast } from "sonner";
import { SafeImage } from "@/components/ui/safe-image";

// Re-export modular action dialogs to preserve backward compatibility (Rule 1, Rule 2)
export { ResetPasswordModal, ResetPhoneModal, DeleteStaffModal } from "./staff-action-dialogs";

interface StaffDrawerProps {
  open: boolean;
  staff: StaffItem | null;
  onClose: () => void;
  onSaveCreate: (data: CreateStaffPayload) => Promise<void>;
  onSaveUpdate: (id: string, data: UpdateStaffPayload) => Promise<void>;
  isPending: boolean;
}

/**
 * Side Drawer (Sheet) for creating or editing staff members with photo upload, territory assignment, and live preview.
 */
export function StaffDrawer({ open, staff, onClose, onSaveCreate, onSaveUpdate, isPending }: StaffDrawerProps) {
  const isEditing = !!staff;

  const [name, setName] = React.useState("");
  const [role, setRole] = React.useState<"admin" | "marketing" | "shop" | "agency" | "account">("marketing");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [photo, setPhoto] = React.useState("");
  const [previewUrl, setPreviewUrl] = React.useState("");
  const [selectedStates, setSelectedStates] = React.useState<string[]>([]);
  const [selectedDistricts, setSelectedDistricts] = React.useState<string[]>([]);
  const [status, setStatus] = React.useState<"active" | "inactive">("active");
  const [showPassword, setShowPassword] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const uploadPhotoMutation = useUploadStaffPhotoMutation();
  const { states: allStates, districtsByState } = useStoreLocations();

  const stateOptions = React.useMemo(() => {
    return allStates.map((s) => ({ value: s, label: s }));
  }, [allStates]);

  const getDistrictsForState = React.useCallback(
    (stateName: string): string[] => {
      const target = stateName.toLowerCase();
      const key = Object.keys(districtsByState).find((k) => k.toLowerCase() === target);
      return key ? districtsByState[key] || [] : [];
    },
    [districtsByState]
  );

  const districtOptions = React.useMemo(() => {
    if (selectedStates.length === 0) return [];
    const allDistricts: string[] = [];
    selectedStates.forEach((st) => {
      const list = getDistrictsForState(st);
      list.forEach((d) => {
        if (!allDistricts.includes(d)) allDistricts.push(d);
      });
    });
    return allDistricts.sort().map((d) => ({ value: d, label: d }));
  }, [selectedStates, getDistrictsForState]);

  const handleStatesChange = (newStates: string[]) => {
    setSelectedStates(newStates);
    const validDistricts = new Set<string>();
    newStates.forEach((st) => {
      const list = getDistrictsForState(st);
      list.forEach((d) => validDistricts.add(d));
    });
    setSelectedDistricts((prev) => prev.filter((d) => validDistricts.has(d)));
  };

  React.useEffect(() => {
    if (staff) {
      setName(staff.name || "");
      setRole(staff.role || "marketing");
      setPhone(staff.phone || "");
      setPassword("");
      setAddress(staff.address || "");
      setPhoto(staff.photo || "");
      setPreviewUrl(staff.photo || "");
      const parsedStates = staff.state
        ? staff.state.split(",").map((s) => s.trim()).filter(Boolean)
        : [];
      const parsedDistricts = staff.district
        ? staff.district.split(",").map((d) => d.trim()).filter(Boolean)
        : [];
      setSelectedStates(parsedStates);
      setSelectedDistricts(parsedDistricts);
      setStatus(staff.status || "active");
    } else {
      setName("");
      setRole("marketing");
      setPhone("");
      setPassword("");
      setAddress("");
      setPhoto("");
      setPreviewUrl("");
      setSelectedStates([]);
      setSelectedDistricts([]);
      setStatus("active");
    }
    setErrors({});
  }, [staff, open]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size client-side (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size exceeds 5MB limit");
      return;
    }

    // Set immediate local object URL for instant preview feedback, revoking after upload/failure
    const localBlob = URL.createObjectURL(file);
    setPreviewUrl(localBlob);

    try {
      const res = await uploadPhotoMutation.mutateAsync(file);
      setPhoto(res.photoUrl);
      setPreviewUrl(res.photoUrl);
      toast.success("Profile photo uploaded successfully");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to upload photo");
      setPreviewUrl(photo); // Revert to previous photo on failure
    } finally {
      URL.revokeObjectURL(localBlob);
    }
  };

  const handleRemovePhoto = () => {
    setPhoto("");
    setPreviewUrl("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors["name"] = "Full name is required";
    } else if (/^[+\d\s()-]{6,}$/.test(name.trim())) {
      newErrors["name"] = "Enter the staff member's name, not a phone number";
    }
    if (!isEditing) {
      const cleanPhone = phone.replace(/\D/g, "");
      if (cleanPhone.length < 10) newErrors["phone"] = "Enter a valid 10-digit phone number";
      if (!password || password.length < 6) newErrors["password"] = "Password must be at least 6 characters";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      if (isEditing && staff) {
        await onSaveUpdate(staff.id, {
          name: name.trim(),
          role,
          address: address.trim(),
          photo: photo.trim(),
          state: selectedStates.join(", "),
          district: selectedDistricts.join(", "),
          status,
        });
      } else {
        await onSaveCreate({
          name: name.trim(),
          role,
          phone: phone.replace(/\D/g, ""),
          password,
          address: address.trim(),
          photo: photo.trim(),
          state: selectedStates.join(", "),
          district: selectedDistricts.join(", "),
          status,
        });
        setName("");
        setRole("marketing");
        setPhone("");
        setPassword("");
        setAddress("");
        setPhoto("");
        setPreviewUrl("");
        setSelectedStates([]);
        setSelectedDistricts([]);
        setStatus("active");
        setErrors({});
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
      onClose();
    } catch {
      // Error is handled by mutation toast
    }
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="flex flex-col sm:max-w-lg w-full overflow-y-auto p-6 gap-0">
        <SheetHeader className="pb-4 border-b border-border">
          <SheetTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <UserPlus className="size-4 text-primary" />
            {isEditing ? `Edit Staff · ${staff.name}` : "Add New Staff Member"}
          </SheetTitle>
          <SheetDescription className="text-xs text-muted-foreground">
            {isEditing
              ? "Update staff credentials, territory assignment, and profile details."
              : "Create a new team member with automated Employee Code and territory access."}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 py-4">
          {/* Profile Photo Upload via Multer API */}
          <div className="flex items-center gap-4 rounded-lg border border-border/80 bg-muted/20 p-3">
            <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-border bg-muted/50">
              <SafeImage
                src={previewUrl}
                alt="Preview"
                className="size-full object-cover"
                fallback={<Camera className="size-6 text-muted-foreground" />}
              />
              {uploadPhotoMutation.isPending && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                  <Loader2 className="size-5 animate-spin text-white" />
                </div>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold text-foreground">Profile Picture</p>
              <p className="text-[11px] text-muted-foreground">JPG, PNG or WEBP up to 5MB.</p>
              <div className="flex items-center gap-2 pt-1">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/jpg"
                  className="hidden"
                  onChange={handleFileSelect}
                  disabled={uploadPhotoMutation.isPending}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1.5"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadPhotoMutation.isPending}
                >
                  <Upload className="size-3" />
                  {previewUrl ? "Change Photo" : "Upload Photo"}
                </Button>
                {previewUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-destructive hover:bg-destructive/10"
                    onClick={handleRemovePhoto}
                    disabled={uploadPhotoMutation.isPending}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              Full Name <span className="text-destructive">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ramesh Kumar"
              error={errors["name"]}
            />
          </div>

          {/* Role & Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Role</label>
              <DropdownSelect
                value={role}
                onChange={(val) => setRole(val as StaffItem["role"])}
                options={[
                  { value: "marketing", label: "Marketing" },
                  { value: "admin", label: "Admin" },
                ]}
                placeholder="Select role"
                searchPlaceholder="Search role..."
                searchable={true}
                creatable={false}
                triggerClassName="h-9 w-full bg-background border-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Status</label>
              <DropdownSelect
                value={status}
                onChange={(val) => setStatus(val as "active" | "inactive")}
                options={[
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
                placeholder="Select status"
                searchPlaceholder="Search status..."
                searchable={true}
                creatable={false}
                triggerClassName="h-9 w-full bg-background border-input text-sm"
              />
            </div>
          </div>

          {/* Assigned State(s) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-muted-foreground">
                Assigned State(s)
              </label>
              {selectedStates.length > 0 && (
                <span className="text-[10px] text-muted-foreground font-medium">
                  {selectedStates.length} selected
                </span>
              )}
            </div>
            <MultiDropdownSelect
              values={selectedStates}
              onChange={handleStatesChange}
              options={stateOptions}
              placeholder="Select state(s)..."
              searchPlaceholder="Search states..."
            />
          </div>

          {/* Assigned District(s) - Only displayed once at least one state has been selected */}
          {selectedStates.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-muted-foreground">
                  Assigned District(s)
                </label>
                {selectedDistricts.length > 0 && (
                  <span className="text-[10px] text-muted-foreground font-medium">
                    {selectedDistricts.length} selected
                  </span>
                )}
              </div>
              <MultiDropdownSelect
                values={selectedDistricts}
                onChange={setSelectedDistricts}
                options={districtOptions}
                placeholder={
                  districtOptions.length > 0
                    ? "Select district(s)..."
                    : "No districts found for selected state(s)"
                }
                searchPlaceholder="Search districts..."
                disabled={districtOptions.length === 0}
              />
            </div>
          )}

          {/* Phone (Only for Create) */}
          {!isEditing && (
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Phone Number <span className="text-destructive">*</span>
              </label>
              <Input
                type="tel"
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                startAdornment={<span className="pl-3 pr-2 text-xs font-medium text-muted-foreground">+91</span>}
                error={errors["phone"]}
              />
            </div>
          )}

          {/* Password (Only for Create) */}
          {!isEditing && (
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">
                Initial Password <span className="text-destructive">*</span>
              </label>
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="Min 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                endAdornment={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="grid w-8 place-items-center text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                }
                error={errors["password"]}
              />
            </div>
          )}

          {/* Address */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Address / Street</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 42 Main Bazaar, Gandhipuram"
              className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-ring"
            />
          </div>

          <SheetFooter className="pt-4 border-t border-border mt-auto flex-row justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending} className="gap-2">
              <Save className="size-4" />
              {isPending ? "Saving..." : isEditing ? "Update Details" : "Create Staff"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

// Export StaffModal alias for smooth compatibility
export const StaffModal = StaffDrawer;
