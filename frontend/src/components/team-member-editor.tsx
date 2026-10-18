import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Eye, EyeOff, Save, Trash2, UserRoundPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ROLE_PERMISSIONS, STAFF_PERMISSIONS, STAFF_ROLES, sampleAgencies } from "@/lib/workspace-data";
import type { StaffMember, StaffRole, StaffStatus } from "@/lib/workspace-data";

const ROLE_HINTS: Record<StaffRole, string> = {
  Admin: "Full access to admin setup and orders",
  "Marketing person": "Takes orders in the field",
};

export function TeamMemberEditor({ member, agencies, open, onClose, onSave, onDelete }: {
  member: StaffMember | null; // null = add mode
  agencies: string[];
  open: boolean;
  onClose: () => void;
  onSave: (person: Omit<StaffMember, "id"> & { id?: string }) => void;
  onDelete?: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<StaffRole>("Marketing person");
  const [status, setStatus] = useState<StaffStatus>("Active");
  const [agency, setAgency] = useState<string>(sampleAgencies[1] ?? "All agencies");
  const [permissions, setPermissions] = useState<string[]>(ROLE_PERMISSIONS["Marketing person"]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(member?.name ?? "");
    setPhone(member?.phone ?? "");
    setEmail(member?.email ?? "");
    setPassword(member?.password ?? "");
    setShowPassword(false);
    setRole(member?.role ?? "Marketing person");
    setStatus(member?.status ?? "Active");
    setAgency(member?.agency ?? sampleAgencies[1] ?? "All agencies");
    setPermissions(member?.permissions ?? [...ROLE_PERMISSIONS["Marketing person"]]);
    setConfirmingDelete(false);
  }, [open, member]);

  function chooseRole(next: StaffRole) {
    setRole(next);
    setPermissions([...ROLE_PERMISSIONS[next]]);
    if (next === "Admin") setAgency("All agencies");
  }

  function togglePermission(permission: string) {
    setPermissions((current) =>
      current.includes(permission) ? current.filter((item) => item !== permission) : [...current, permission],
    );
  }

  const agencyOptions = Array.from(new Set([...sampleAgencies, ...agencies]));

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/40" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-md flex-col overflow-y-auto border-l border-border bg-background p-5 shadow-xl outline-none md:p-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <Dialog.Title className="font-display text-lg font-semibold [overflow-wrap:anywhere]">
              {member ? `Edit ${member.name}` : "Add team member"}
            </Dialog.Title>
            <Dialog.Close asChild><Button variant="ghost" size="icon" aria-label="Close editor"><X /></Button></Dialog.Close>
          </div>

          {confirmingDelete && member ? (
            <>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">This removes {member.name} from this browser preview. This cannot be undone.</p>
              <div className="mt-5 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setConfirmingDelete(false)}>Cancel</Button>
                <Button variant="destructive" onClick={() => { onDelete?.(member.id); onClose(); }}><Trash2 />Delete member</Button>
              </div>
            </>
          ) : (
            <form onSubmit={(event) => {
              event.preventDefault();
              if (!name.trim() || !phone.trim() || !password.trim()) return;
              onSave({
                ...(member ? { id: member.id } : {}),
                name: name.trim(),
                phone: phone.trim(),
                email: email.trim(),
                password,
                role,
                status,
                agency,
                permissions,
              });
              onClose();
            }} className="mt-4 flex flex-1 flex-col gap-4">
              <p className="rounded-md bg-secondary px-3 py-2 text-[11px] leading-5 text-muted-foreground">
                Draft access only — no real sign-in is created in this preview. Permissions decide what this person can do once secure sign-in is configured.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-muted-foreground">Full name<Input className="mt-1.5" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Priya Sharma" /></label>
                <label className="block text-xs font-medium text-muted-foreground">Phone number<Input className="mt-1.5" required type="tel" maxLength={15} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="e.g. 98765 43210" /></label>
                <label className="block text-xs font-medium text-muted-foreground sm:col-span-2">Email (optional)<Input className="mt-1.5" type="email" maxLength={255} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@company.com" /></label>
                <label className="block text-xs font-medium text-muted-foreground sm:col-span-2">Password
                  <span className="relative mt-1.5 block">
                    <Input required minLength={6} maxLength={64} type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimum 6 characters" className="pr-10" />
                    <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((show) => !show)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground">
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </span>
                </label>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                    Agency assignment
                  </label>
                  <Select value={agency} onValueChange={(val) => setAgency(val)}>
                    <SelectTrigger className="h-9 w-full bg-background border-input text-sm">
                      <SelectValue placeholder="Select agency" />
                    </SelectTrigger>
                    <SelectContent>
                      {agencyOptions.map((item) => (
                        <SelectItem key={item} value={item} className="cursor-pointer">
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <fieldset>
                <legend className="text-xs font-medium text-muted-foreground">Role</legend>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {STAFF_ROLES.map((item) => (
                    <button key={item} type="button" aria-pressed={role === item} onClick={() => chooseRole(item)} className={`rounded-md border px-3 py-2.5 text-left transition-colors ${role === item ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                      <span className={`block text-sm font-semibold ${role === item ? "text-primary" : "text-foreground"}`}>{item}</span>
                      <span className="mt-0.5 block text-[11px] leading-4 text-muted-foreground">{ROLE_HINTS[item]}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5">
                <span><span className="block text-sm font-medium text-foreground">Active</span><span className="block text-[11px] text-muted-foreground">Inactive people can't sign in once login is set up.</span></span>
                <input type="checkbox" role="switch" checked={status === "Active"} onChange={(event) => setStatus(event.target.checked ? "Active" : "Inactive")} className="size-4 accent-[var(--primary)]" />
              </label>

              <fieldset className="rounded-md border border-border p-3">
                <legend className="px-1 text-xs font-semibold text-foreground">Permissions</legend>
                <p className="mb-2 text-[11px] text-muted-foreground">Tick what this person is allowed to do.</p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {STAFF_PERMISSIONS.map((permission) => (
                    <label key={permission} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2 text-sm text-foreground transition-colors hover:bg-muted">
                      <input type="checkbox" checked={permissions.includes(permission)} onChange={() => togglePermission(permission)} className="size-4 accent-[var(--primary)]" />
                      {permission}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="sticky bottom-0 mt-auto -mx-5 flex items-center gap-2 border-t border-border bg-background px-5 py-4 md:-mx-6 md:px-6">
                {member && onDelete && (
                  <Button type="button" variant="ghost" className="gap-2 text-destructive" onClick={() => setConfirmingDelete(true)}><Trash2 className="size-4" />Delete</Button>
                )}
                <Button type="submit" className="ml-auto gap-2" disabled={permissions.length === 0}>
                  {member ? <><Save className="size-4" />Save changes</> : <><UserRoundPlus className="size-4" />Add member</>}
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
