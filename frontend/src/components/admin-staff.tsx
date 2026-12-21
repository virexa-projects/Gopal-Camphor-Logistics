import * as React from "react";
import {
  UsersRound,
  UserPlus,
  Pencil,
  KeyRound,
  Smartphone,
  Trash2,
  RefreshCw,
  MapPin,
  Eye,
} from "lucide-react";
import {
  TableShell,
  TableToolbar,
  TableSearch,
  TableFilter,
  TableSummary,
  TableScroll,
  TableHead,
  TablePager,
  TableEmpty,
  StatusBadge,
  ROW_CLASS,
} from "@/components/admin-table";
import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/ui/safe-image";
import {
  useStaffListQuery,
  useCreateStaffMutation,
  useUpdateStaffMutation,
  useResetStaffPasswordMutation,
  useResetStaffPhoneMutation,
  useDeleteStaffMutation,
} from "@/hooks/useStaff";
import {
  StaffDrawer,
  ResetPasswordModal,
  ResetPhoneModal,
  DeleteStaffModal,
} from "@/components/staff-dialogs";
import { StaffPhotoModal } from "@/components/staff-photo-modal";
import type { StaffItem, CreateStaffPayload, UpdateStaffPayload } from "@/lib/staff-api";
import { toast } from "sonner";

const STAFF_COLS = "minmax(0,1.6fr) 100px 135px 110px minmax(0,1.3fr) 95px 140px";

const ROLE_BADGE_COLORS: Record<string, string> = {
  admin: "bg-destructive/10 text-destructive",
  marketing: "bg-primary/10 text-primary",
  shop: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  agency: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  account: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
};

/**
 * Admin panel module for managing company staff members.
 * Supports auto-generated Staff IDs, role allocation, photo avatars,
 * password resets, and phone number updates (Rule 3: Reusable components only).
 */
export function AdminStaff() {
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");

  // TanStack Query & Mutations (Rule 7)
  const { data, isLoading, refetch, isFetching } = useStaffListQuery({
    page,
    limit: 12,
    search: search.trim(),
    role: roleFilter,
    status: statusFilter,
  });

  const createMutation = useCreateStaffMutation();
  const updateMutation = useUpdateStaffMutation();
  const resetPasswordMutation = useResetStaffPasswordMutation();
  const resetPhoneMutation = useResetStaffPhoneMutation();
  const deleteMutation = useDeleteStaffMutation();

  // Dialog states
  const [staffModalOpen, setStaffModalOpen] = React.useState(false);
  const [editingStaff, setEditingStaff] = React.useState<StaffItem | null>(null);

  const [passwordModalOpen, setPasswordModalOpen] = React.useState(false);
  const [targetPasswordStaff, setTargetPasswordStaff] = React.useState<StaffItem | null>(null);

  const [phoneModalOpen, setPhoneModalOpen] = React.useState(false);
  const [targetPhoneStaff, setTargetPhoneStaff] = React.useState<StaffItem | null>(null);

  const [deleteModalOpen, setDeleteModalOpen] = React.useState(false);
  const [targetDeleteStaff, setTargetDeleteStaff] = React.useState<StaffItem | null>(null);

  const [viewingPhotoStaff, setViewingPhotoStaff] = React.useState<StaffItem | null>(null);

  const staffList = data?.data || [];
  const pagination = data?.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 };

  const handleCreate = async (payload: CreateStaffPayload) => {
    try {
      const res = await createMutation.mutateAsync(payload);
      toast.success(res.message || "Staff member created successfully!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create staff member");
      throw err;
    }
  };

  const handleUpdate = async (id: string, payload: UpdateStaffPayload) => {
    try {
      const res = await updateMutation.mutateAsync({ id, payload });
      toast.success(res.message || "Staff member updated successfully!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update staff member");
      throw err;
    }
  };

  const handleResetPassword = async (id: string, newPass: string) => {
    try {
      const res = await resetPasswordMutation.mutateAsync({ id, password: newPass });
      toast.success(res.message || "Password reset successfully!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to reset password");
      throw err;
    }
  };

  const handleResetPhone = async (id: string, newPhone: string) => {
    try {
      const res = await resetPhoneMutation.mutateAsync({ id, phone: newPhone });
      toast.success(res.message || "Phone number updated successfully!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update phone number");
      throw err;
    }
  };

  const handleDelete = async (id: string) => {
    const target = staffList.find((member) => member.id === id) || targetDeleteStaff;
    if (target?.role === "admin") {
      toast.error("Administrator accounts cannot be deleted");
      return;
    }
    try {
      const res = await deleteMutation.mutateAsync(id);
      toast.success(res.message || "Staff member removed successfully");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete staff member");
      throw err;
    }
  };

  return (
    <section aria-label="Staff management">
      {/* Header Bar matching standard admin module typography & layout */}
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="app-kicker mb-1.5">TEAM &amp; ACCESS</p>
          <h1 className="app-page-title">
            Staff &amp; Team
          </h1>
          <p className="app-subtitle mt-1 max-w-2xl">
            Manage field representatives, agency coordinators, and system administrators with secure credentials.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            className="h-9 px-3.5 text-xs font-semibold gap-2 rounded-lg cursor-pointer"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            className="h-9 px-4 text-xs font-semibold gap-2 rounded-lg shadow-xs cursor-pointer"
            onClick={() => {
              setEditingStaff(null);
              setStaffModalOpen(true);
            }}
          >
            <UserPlus className="size-4" />
            Add Staff Member
          </Button>
        </div>
      </div>

      {/* Reusable Table */}
      <TableShell>
        <TableToolbar>
          <TableSearch
            label="Search staff"
            placeholder="Search name, phone, or staff ID"
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
          />
          <TableFilter
            label="Filter by role"
            value={roleFilter}
            onChange={(v) => {
              setRoleFilter(v);
              setPage(1);
            }}
          >
            <option value="all">All Roles</option>
            <option value="marketing">Marketing</option>
            <option value="admin">Admin</option>
          </TableFilter>

          <TableFilter
            label="Filter by status"
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </TableFilter>
        </TableToolbar>

        <TableSummary
          shown={staffList.length}
          total={pagination.total}
          noun={pagination.total === 1 ? "staff member" : "staff members"}
        />

        <TableScroll>
          <TableHead cols={STAFF_COLS} minWidth="940px">
            <span>Staff Member</span>
            <span>Employee Code</span>
            <span>Phone Number</span>
            <span>Role</span>
            <span>Territory & Address</span>
            <span>Status</span>
            <span className="text-right">Actions</span>
          </TableHead>

          {isLoading ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              <div className="mx-auto size-6 animate-spin rounded-full border-2 border-primary border-t-transparent mb-2" />
              Loading staff records...
            </div>
          ) : staffList.length === 0 ? (
            <TableEmpty
              icon={UsersRound}
              title={pagination.total ? "No matching staff found" : "No staff members created yet"}
              hint={pagination.total ? "Try adjusting search or role filters." : 'Click "Add Staff Member" above to create the first record.'}
            />
          ) : (
            staffList.map((person) => {
              const roleColor = ROLE_BADGE_COLORS[person.role] || "bg-muted text-muted-foreground";
              return (
                <div
                  key={person.id}
                  className={ROW_CLASS}
                  style={{ gridTemplateColumns: STAFF_COLS, minWidth: "940px" }}
                >
                  {/* Photo & Name */}
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setViewingPhotoStaff(person)}
                      className="group relative flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border transition-all hover:scale-105 hover:border-primary hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary"
                      title={`Click to view ${person.name || "staff"}'s photo`}
                    >
                      <SafeImage
                        src={person.photo}
                        alt=""
                        loading="lazy"
                        className="size-full rounded-full object-cover"
                        fallback={
                          <span className="grid size-full place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary group-hover:bg-primary/20">
                            {(person.name || person.phone).slice(0, 2).toUpperCase()}
                          </span>
                        }
                      />
                      <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                        <Eye className="size-4 text-white" />
                      </span>
                    </button>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setViewingPhotoStaff(person)}
                        className="block truncate text-sm font-semibold text-foreground hover:text-primary hover:underline text-left cursor-pointer"
                        title="Click to view staff profile"
                      >
                        {person.name || "Unnamed Staff"}
                      </button>
                    </div>
                  </div>

                  {/* Staff ID */}
                  <div>
                    <span className="inline-block rounded-md border border-border bg-muted/50 px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                      {person.staffId || "—"}
                    </span>
                  </div>

                  {/* Phone Number */}
                  <div className="min-w-0">
                    <a
                      href={`tel:+91${person.phone}`}
                      className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-foreground hover:text-primary hover:underline transition-colors"
                      title={`Call +91 ${person.phone}`}
                    >
                      <Smartphone className="size-3.5 shrink-0 text-muted-foreground" />
                      <span>+91 {person.phone}</span>
                    </a>
                  </div>

                  {/* Role */}
                  <div>
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${roleColor}`}>
                      {person.role}
                    </span>
                  </div>

                  {/* Territory & Address */}
                  <div className="min-w-0">
                    {person.district || person.state ? (
                      <div className="flex items-center gap-1 text-xs font-semibold text-foreground">
                        <MapPin className="size-3 shrink-0 text-primary" />
                        <span className="truncate">
                          {[person.district, person.state].filter(Boolean).join(", ")}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground/60 italic">All territories</span>
                    )}
                    {person.address ? (
                      <p className="truncate text-[11px] text-muted-foreground" title={person.address}>
                        {person.address}
                      </p>
                    ) : null}
                  </div>

                  {/* Status Badge */}
                  <div>
                    <StatusBadge
                      on={person.status === "active"}
                      onLabel="Active"
                      offLabel="Inactive"
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-end gap-1">
                    {/* Edit Details */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-foreground"
                      title="Edit Staff Details"
                      onClick={() => {
                        setEditingStaff(person);
                        setStaffModalOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </Button>

                    {/* Reset Password */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-primary"
                      title="Reset Password"
                      onClick={() => {
                        setTargetPasswordStaff(person);
                        setPasswordModalOpen(true);
                      }}
                    >
                      <KeyRound className="size-3.5" />
                    </Button>

                    {/* Reset Phone */}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-primary"
                      title="Reset / Update Phone"
                      onClick={() => {
                        setTargetPhoneStaff(person);
                        setPhoneModalOpen(true);
                      }}
                    >
                      <Smartphone className="size-3.5" />
                    </Button>

                    {/* Delete Staff (disabled for admin accounts) */}
                    {person.role === "admin" ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled
                        className="size-8 cursor-not-allowed text-muted-foreground/40"
                        title="Administrator accounts cannot be deleted"
                        aria-label="Administrator accounts cannot be deleted"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-destructive"
                        title="Remove Staff"
                        aria-label={`Remove ${person.name || person.phone}`}
                        onClick={() => {
                          setTargetDeleteStaff(person);
                          setDeleteModalOpen(true);
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </TableScroll>

        <TablePager
          page={page - 1}
          pageCount={pagination.totalPages}
          onPage={(p) => setPage(p + 1)}
          total={pagination.total}
          pageSize={pagination.limit}
        />
      </TableShell>

      {/* Side Drawer for Add / Edit Staff */}
      <StaffDrawer
        open={staffModalOpen}
        staff={editingStaff}
        onClose={() => {
          setStaffModalOpen(false);
          setEditingStaff(null);
        }}
        onSaveCreate={handleCreate}
        onSaveUpdate={handleUpdate}
        isPending={createMutation.isPending || updateMutation.isPending}
      />

      <ResetPasswordModal
        open={passwordModalOpen}
        staff={targetPasswordStaff}
        onClose={() => {
          setPasswordModalOpen(false);
          setTargetPasswordStaff(null);
        }}
        onReset={handleResetPassword}
        isPending={resetPasswordMutation.isPending}
      />

      <ResetPhoneModal
        open={phoneModalOpen}
        staff={targetPhoneStaff}
        onClose={() => {
          setPhoneModalOpen(false);
          setTargetPhoneStaff(null);
        }}
        onResetPhone={handleResetPhone}
        isPending={resetPhoneMutation.isPending}
      />

      <DeleteStaffModal
        open={deleteModalOpen}
        staff={targetDeleteStaff}
        onClose={() => {
          setDeleteModalOpen(false);
          setTargetDeleteStaff(null);
        }}
        onConfirm={handleDelete}
        isPending={deleteMutation.isPending}
      />

      <StaffPhotoModal
        open={!!viewingPhotoStaff}
        staff={viewingPhotoStaff}
        onClose={() => setViewingPhotoStaff(null)}
      />
    </section>
  );
}
