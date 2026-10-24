import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownSelect } from "@/components/ui/dropdown-select";
import { Eye, EyeOff, KeyRound, Smartphone, Trash2, UserPlus, Save, ShieldAlert, Camera, Upload, Loader2 } from "lucide-react";
import type { StaffItem, CreateStaffPayload, UpdateStaffPayload } from "@/lib/staff-api";
import { useUploadStaffPhotoMutation } from "@/hooks/useStaff";
import { toast } from "sonner";

interface StaffModalProps {
  open: boolean;
  staff: StaffItem | null;
  onClose: () => void;
  onSaveCreate: (data: CreateStaffPayload) => Promise<void>;
  onSaveUpdate: (id: string, data: UpdateStaffPayload) => Promise<void>;
  isPending: boolean;
}

/**
 * Dialog for creating or editing staff members with Multer file upload and live preview.
 */
export function StaffModal({ open, staff, onClose, onSaveCreate, onSaveUpdate, isPending }: StaffModalProps) {
  const isEditing = !!staff;

  const [name, setName] = React.useState("");
  const [role, setRole] = React.useState<"admin" | "marketing" | "shop" | "agency" | "account">("marketing");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [photo, setPhoto] = React.useState("");
  const [previewUrl, setPreviewUrl] = React.useState("");
  const [status, setStatus] = React.useState<"active" | "inactive">("active");
  const [showPassword, setShowPassword] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const uploadPhotoMutation = useUploadStaffPhotoMutation();

  React.useEffect(() => {
    if (staff) {
      setName(staff.name || "");
      setRole(staff.role || "marketing");
      setPhone(staff.phone || "");
      setPassword("");
      setAddress(staff.address || "");
      setPhoto(staff.photo || "");
      setPreviewUrl(staff.photo || "");
      setStatus(staff.status || "active");
    } else {
      setName("");
      setRole("marketing");
      setPhone("");
      setPassword("");
      setAddress("");
      setPhoto("");
      setPreviewUrl("");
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

    // Set immediate local object URL for instant preview feedback
    const localBlob = URL.createObjectURL(file);
    setPreviewUrl(localBlob);

    try {
      const res = await uploadPhotoMutation.mutateAsync(file);
      setPhoto(res.photoUrl);
      toast.success("Profile photo uploaded successfully");
    } catch (err: any) {
      toast.error(err.message || "Failed to upload photo");
      setPreviewUrl(photo); // Revert to previous photo on failure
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

    if (!name.trim()) newErrors["name"] = "Full name is required";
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
          status,
        });
        setName("");
        setRole("marketing");
        setPhone("");
        setPassword("");
        setAddress("");
        setPhoto("");
        setPreviewUrl("");
        setStatus("active");
        setErrors({});
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
      onClose();
    } catch {
      // Errors handled by caller or TanStack mutation toast
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            {isEditing ? <Save className="size-4 text-primary" /> : <UserPlus className="size-4 text-primary" />}
            {isEditing ? `Edit Staff (${staff?.staffId || "Member"})` : "Add New Staff Member"}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Profile Photo Upload & Live Preview (No URL input) */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">
              Profile Photo
            </label>
            <div className="flex items-center gap-4 rounded-xl border border-border bg-muted/20 p-3">
              <div className="relative group size-16 shrink-0 overflow-hidden rounded-full border-2 border-primary/20 bg-background shadow-xs">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Staff Profile Preview"
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="grid size-full place-items-center bg-primary/10 text-primary">
                    <Camera className="size-6 text-primary/70" />
                  </div>
                )}

                {uploadPhotoMutation.isPending && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-xs">
                    <Loader2 className="size-5 animate-spin text-primary" />
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFileSelect}
                    className="hidden"
                    id="staff-photo-upload"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploadPhotoMutation.isPending}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 gap-1.5 text-xs font-semibold"
                  >
                    {uploadPhotoMutation.isPending ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Upload className="size-3.5" />
                    )}
                    {previewUrl ? "Change Photo" : "Upload Photo"}
                  </Button>

                  {previewUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={uploadPhotoMutation.isPending}
                      onClick={handleRemovePhoto}
                      className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                      <span className="sr-only sm:not-sr-only">Remove</span>
                    </Button>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  JPG, PNG, WebP up to 5MB. Multer file upload with live preview.
                </p>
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
                onChange={(val: any) => setRole(val)}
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
                onChange={(val: any) => setStatus(val)}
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
            <label className="block text-xs font-semibold text-muted-foreground mb-1">Address / Location</label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g. 42 Main Bazaar, Madurai"
              className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus:border-ring"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending} className="gap-2">
              <Save className="size-4" />
              {isPending ? "Saving..." : isEditing ? "Update Details" : "Create Staff"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface ResetPasswordModalProps {
  open: boolean;
  staff: StaffItem | null;
  onClose: () => void;
  onReset: (id: string, newPassword: string) => Promise<void>;
  isPending: boolean;
}

/**
 * Modal for admin to securely reset a staff member's password.
 */
export function ResetPasswordModal({ open, staff, onClose, onReset, isPending }: ResetPasswordModalProps) {
  const [newPassword, setNewPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    setNewPassword("");
    setError("");
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setError("New password must be at least 6 characters");
      return;
    }
    if (!staff) return;

    try {
      await onReset(staff.id, newPassword);
      onClose();
    } catch {
      // Handled by toast
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <KeyRound className="size-4 text-primary" />
            Reset Password
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="rounded-md border border-border bg-muted/40 p-3 text-xs">
            <p className="font-semibold text-foreground">{staff?.name || "Staff Member"}</p>
            <p className="text-muted-foreground mt-0.5">Staff ID: <span className="font-medium text-foreground">{staff?.staffId || "—"}</span></p>
            <p className="text-muted-foreground">Phone: <span className="font-medium text-foreground">+91 {staff?.phone}</span></p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              New Password <span className="text-destructive">*</span>
            </label>
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="Enter minimum 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              endAdornment={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="grid w-8 place-items-center text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              }
              error={error}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending} className="gap-2">
              <KeyRound className="size-4" />
              {isPending ? "Resetting..." : "Reset Password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface ResetPhoneModalProps {
  open: boolean;
  staff: StaffItem | null;
  onClose: () => void;
  onResetPhone: (id: string, newPhone: string) => Promise<void>;
  isPending: boolean;
}

/**
 * Modal for admin to update/reset a staff member's login phone number.
 */
export function ResetPhoneModal({ open, staff, onClose, onResetPhone, isPending }: ResetPhoneModalProps) {
  const [newPhone, setNewPhone] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    setNewPhone("");
    setError("");
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = newPhone.replace(/\D/g, "");
    if (cleanPhone.length < 10) {
      setError("Please enter a valid 10-digit phone number");
      return;
    }
    if (!staff) return;

    try {
      await onResetPhone(staff.id, cleanPhone);
      onClose();
    } catch {
      // Handled by toast
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <Smartphone className="size-4 text-primary" />
            Update Login Phone Number
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="rounded-md border border-border bg-muted/40 p-3 text-xs">
            <p className="font-semibold text-foreground">{staff?.name || "Staff Member"}</p>
            <p className="text-muted-foreground mt-0.5">Staff ID: <span className="font-medium text-foreground">{staff?.staffId || "—"}</span></p>
            <p className="text-muted-foreground">Current Phone: <span className="font-medium text-foreground">+91 {staff?.phone}</span></p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1">
              New 10-Digit Phone Number <span className="text-destructive">*</span>
            </label>
            <Input
              type="tel"
              placeholder="98765 43210"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              startAdornment={<span className="pl-3 pr-2 text-xs font-medium text-muted-foreground">+91</span>}
              error={error}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending} className="gap-2">
              <Smartphone className="size-4" />
              {isPending ? "Updating..." : "Update Phone"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteStaffModalProps {
  open: boolean;
  staff: StaffItem | null;
  onClose: () => void;
  onConfirm: (id: string) => Promise<void>;
  isPending: boolean;
}

/**
 * Confirmation dialog for removing a staff member.
 */
export function DeleteStaffModal({ open, staff, onClose, onConfirm, isPending }: DeleteStaffModalProps) {
  if (!staff) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-destructive">
            <ShieldAlert className="size-5" />
            Remove Staff Member
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground leading-relaxed pt-2">
          Are you sure you want to remove <span className="font-semibold text-foreground">{staff.name || staff.phone}</span> ({staff.staffId || "Staff"})?
          This action will immediately revoke their access to the system.
        </p>
        <DialogFooter className="pt-4">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={async () => {
              await onConfirm(staff.id);
              onClose();
            }}
            className="gap-2"
          >
            <Trash2 className="size-4" />
            {isPending ? "Removing..." : "Remove"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
