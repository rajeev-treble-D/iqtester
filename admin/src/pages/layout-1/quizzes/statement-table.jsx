import { itemPath } from '@/lib/pools';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import RowActions from './row-actions';
import StatusBadge from './status-badge';

/**
 * The statements of one set: agree/disagree (a mindset trait, or a quiz's
 * self-rating) or "what would you do" situations (a style dimension). `set`
 * is the set as the overview describes it; `fixed` rows can only be reworded.
 */
export default function StatementTable({ quiz, pool, set, statements, fixed, busyId, onDelete, onRestore }) {
  const situations = set.kind === 'choice';
  const hasFacets = set.facets.length > 0;

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-[320px]">{situations ? 'Situation and answers' : 'Statement'}</TableHead>
          {hasFacets && <TableHead className="min-w-[170px]">About</TableHead>}
          {hasFacets && <TableHead className="w-[150px]">Wording</TableHead>}
          <TableHead className="w-[90px]">Status</TableHead>
          <TableHead className="w-[170px] text-end">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {statements.map((statement) => {
          const deleted = statement.status === 'retired';
          const facet = set.facets.find((f) => f.id === statement.facet);
          return (
            <TableRow key={statement.key} className={deleted ? 'text-muted-foreground' : undefined}>
              <TableCell>
                <div className="font-medium break-words">{statement.text}</div>
                {statement.options && (
                  <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                    {statement.options.map((option) => (
                      <li key={option.id} className="break-words">
                        <span className="font-medium text-secondary-foreground">
                          {set.options.find((o) => o.id === option.id)?.label ?? option.id}:
                        </span>{' '}
                        {option.text}
                      </li>
                    ))}
                  </ul>
                )}
                {statement.source !== 'built-in' && !deleted && (
                  <Badge variant="secondary" size="sm" className="mt-1.5">
                    {statement.source === 'added' ? 'Added here' : 'Changed here'}
                  </Badge>
                )}
              </TableCell>
              {hasFacets && <TableCell>{facet?.label ?? '—'}</TableCell>}
              {hasFacets && (
                <TableCell>
                  {statement.reverse ? (
                    <Badge
                      variant="info"
                      appearance="light"
                      size="sm"
                      title="Agreeing with this one means less of the difficulty"
                    >
                      Other way round
                    </Badge>
                  ) : (
                    <span className="text-xs text-muted-foreground">Describes the difficulty</span>
                  )}
                </TableCell>
              )}
              <TableCell>
                <StatusBadge status={statement.status} />
              </TableCell>
              <TableCell className="text-end">
                <RowActions
                  editTo={itemPath(quiz.id, pool.id, statement.key)}
                  deleted={deleted}
                  fixed={fixed}
                  busy={busyId === statement.key}
                  onDelete={() => onDelete(statement)}
                  onRestore={() => onRestore(statement)}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
