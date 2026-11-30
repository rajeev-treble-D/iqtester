import { Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

/**
 * What can be done to one row: edit and delete, or restore once it is
 * deleted. `fixed` rows (a quiz's self-rating statements) can only be edited.
 */
export default function RowActions({ editTo, deleted, fixed, busy, onDelete, onRestore }) {
  if (deleted) {
    return (
      <Button variant="outline" size="sm" disabled={busy} onClick={onRestore}>
        <RotateCcw />
        Restore
      </Button>
    );
  }
  return (
    <div className="flex items-center justify-end gap-1">
      <Button variant="ghost" size="sm" asChild>
        <Link to={editTo}>
          <Pencil />
          Edit
        </Link>
      </Button>
      {!fixed && (
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={busy}
          onClick={onDelete}
        >
          <Trash2 />
          Delete
        </Button>
      )}
    </div>
  );
}
