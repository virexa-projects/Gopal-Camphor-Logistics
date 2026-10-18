import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff, KeyRound, Smartphone, Trash2, UserPlus, Save, ShieldAlert } from "lucide-react";
import type { StaffItem, CreateStaffPayload, UpdateStaffPayload } from "@/lib/staff-api";
import { toast } from "sonner";

const SAMPLE_AVATARS = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80",
];

interface StaffModalProps {
  open: boolean;
  staff: StaffItem | null;
  onClose: () => void;
  onSaveCreate: (data: CreateStaffPayload) => Promise<void>;
  onSaveUpdate: (id: string, data: UpdateStaffPayload) => Promise<void>;
  isPending: boolean;
}

/**
 * Dialog for creating or editing staff members.
 */
export function StaffModal({ open, staff, onClose, onSaveCreate, onSaveUpdate, isPending }: StaffModalProps) {
  const isEditing = !!staff;

  const [name, setName] = React.useState("");
  const [role, setRole] = React.useState<"admin" | "marketing" | "shop" | "agency" | "account">("marketing");
  const [phone, setPhone] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [photo, setPhoto] = React.useState("");
  const [status, setStatus] = React.useState<"active" | "inactive">("active");
  const [showPassword, setShowPassword] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (staff) {
      setName(staff.name || "");
      setRole(staff.role || "marketing");
      setPhone(staff.phone || "");
      setPassword("");
      setAddress(staff.address || "");
      setPhoto(staff.photo || "");
      setStatus(staff.status || "active");
    } else {
      setName("");
      setRole("marketing");
      setPhone("");
      setPassword("");
      setAddress("");
      setPhoto(SAMPLE_AVATARS[0] ?? "");
      setStatus("active");
    }
    setErrors({});
  }, [staff, open]);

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
          {/* Avatar / Photo Selection */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">Profile Photo</label>
            <div className="flex items-center gap-3">
              <img
                src={photo || SAMPLE_AVATARS[0]}
                alt="Avatar Preview"
                className="size-12 rounded-full border border-border object-cover"
              />
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_AVATARS.map((avatarUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPhoto(avatarUrl)}
                    className={`size-7 rounded-full overflow-hidden border-2 transition-all ${
                      photo === avatarUrl ? "border-primary scale-110" : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img src={avatarUrl} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
            <Input
              type="text"
              placeholder="Or paste custom image URL"
              value={photo}
              onChange={(e) => setPhoto(e.target.value)}
              className="mt-2 text-xs"
            />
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
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none"
              >
                <option value="marketing">Marketing</option>
                <option value="shop">Shop</option>
                <option value="agency">Agency</option>
                <option value="account">Account</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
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
