import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { StoreItem } from "@/lib/store-api";

interface StoreDeleteDialogProps {
  store: StoreItem | null;
  isPending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Confirmation modal before permanently deleting a store outlet (Rule 1 & Rule 3).
 */
export function StoreDeleteDialog({
  store,
  isPending,
  onClose,
  onConfirm,
}: StoreDeleteDialogProps) {
  return (
    <Dialog open={Boolean(store)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-destructive">
            Delete Store Outlet?
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            Are you sure you want to remove{" "}
            <span className="font-semibold text-foreground">{store?.name}</span> (
            {store?.area}, {store?.city})? This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-4 flex flex-row items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onConfirm}
            disabled={isPending}
            className="gap-1.5"
          >
            {isPending ? "Deleting..." : "Delete Store"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

