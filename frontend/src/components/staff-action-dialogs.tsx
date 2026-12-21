import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff, KeyRound, Smartphone, Trash2, ShieldAlert } from "lucide-react";
import type { StaffItem } from "@/lib/staff-api";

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
            <p className="text-muted-foreground mt-0.5">
              Employee Code: <span className="font-medium text-foreground">{staff?.staffId || "—"}</span>
            </p>
            <p className="text-muted-foreground">
              Phone: <span className="font-medium text-foreground">+91 {staff?.phone}</span>
            </p>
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
            <p className="text-muted-foreground mt-0.5">
              Employee Code: <span className="font-medium text-foreground">{staff?.staffId || "—"}</span>
            </p>
            <p className="text-muted-foreground">
              Current Phone: <span className="font-medium text-foreground">+91 {staff?.phone}</span>
            </p>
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
  const isAdminAccount = staff.role === "admin";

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
          {isAdminAccount ? (
            <>Administrator accounts cannot be deleted.</>
          ) : (
            <>
              Are you sure you want to remove{" "}
              <span className="font-semibold text-foreground">{staff.name || staff.phone}</span> (
              {staff.staffId || "Staff"})? This action will immediately revoke their access to the system.
            </>
          )}
        </p>
        <DialogFooter className="pt-4">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={isPending || isAdminAccount}
            onClick={async () => {
              if (isAdminAccount) return;
              try {
                await onConfirm(staff.id);
                onClose();
              } catch {
                // Error toast handled by caller/mutation
              }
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

