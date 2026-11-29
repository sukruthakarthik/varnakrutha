"use client";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/features/admin/components/confirm-dialog";
import { leaveLab } from "../member-actions";

/** "Leave the Lab": deletes the parent's details and signs them out. */
export function ConfirmLeave() {
  return (
    <div className="border-t border-border pt-6 text-sm text-muted-foreground">
      <ConfirmDialog
        title="Leave the Lab?"
        description="Your details will be deleted and you'll be signed out. You can join again any time."
        confirmLabel="Leave the Lab"
        onConfirm={() => leaveLab()}
        trigger={
          <Button variant="link" className="h-auto p-0 text-muted-foreground">
            Leave the Lab and delete my details
          </Button>
        }
      />
    </div>
  );
}
