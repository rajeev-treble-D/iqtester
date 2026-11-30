import { AlertTriangle } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

/**
 * Confirmation for deleting a question or statement.
 *
 * Deleting here is not erasing: the server marks the item as retired, so no
 * quiz uses it any more, attempts that already contain it are still scored,
 * and it can be brought back from the "Deleted" filter. The dialog says so,
 * because "Delete" on its own reads as gone for good.
 */
export default function DeleteItemDialog({ noun, text, open, onOpenChange, onConfirm, isDeleting }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-destructive" />
            Delete this {noun}?
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              {text && (
                <p className="rounded-md border border-border bg-muted/60 px-3 py-2 text-sm text-foreground break-words">
                  {text}
                </p>
              )}
              <p>
                No quiz will use it from now on. It is kept under{' '}
                <span className="font-medium text-foreground">Deleted</span>, where you can restore it, and quizzes
                people have already taken are still scored.
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={(event) => {
              // Kept open while the request runs, so a second click cannot
              // fire a second delete.
              event.preventDefault();
              onConfirm();
            }}
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting…' : 'Delete'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
