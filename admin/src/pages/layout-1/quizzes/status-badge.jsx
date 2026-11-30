import { Badge } from '@/components/ui/badge';

// The server's words for it (models/Question.js): active, draft, retired.
const STATUS = {
  active: { label: 'Live', variant: 'success' },
  draft: { label: 'Hidden', variant: 'warning' },
  retired: { label: 'Deleted', variant: 'destructive' },
};

export default function StatusBadge({ status }) {
  const { label, variant } = STATUS[status] ?? STATUS.draft;
  return (
    <Badge variant={variant} appearance="light" size="sm">
      {label}
    </Badge>
  );
}
