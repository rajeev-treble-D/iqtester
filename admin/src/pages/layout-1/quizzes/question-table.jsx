import { itemPath } from '@/lib/pools';
import { PromptThumb } from '@/components/figures/previews';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import RowActions from './row-actions';
import StatusBadge from './status-badge';

/** The right/wrong questions of one category. */
export default function QuestionTable({ quiz, pool, questions, busyId, onDelete, onRestore }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="min-w-[280px]">Question</TableHead>
          <TableHead className="min-w-[160px]">Correct answer</TableHead>
          <TableHead className="w-[70px] text-center">Level</TableHead>
          <TableHead className="w-[110px]">Answered</TableHead>
          <TableHead className="w-[90px]">Status</TableHead>
          <TableHead className="w-[170px] text-end">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {questions.map((question) => {
          const answer = question.options.find((o) => o.id === question.answerId);
          const deleted = question.status === 'retired';
          return (
            <TableRow key={question.id} className={deleted ? 'text-muted-foreground' : undefined}>
              <TableCell>
                <div className="flex items-start gap-3">
                  <PromptThumb prompt={question.prompt} />
                  <div className="min-w-0">
                    <div className="font-medium break-words">{question.prompt.text}</div>
                    {question.prompt.body && (
                      <div className="mt-0.5 line-clamp-2 text-xs text-muted-foreground break-words">
                        {question.prompt.body}
                      </div>
                    )}
                  </div>
                </div>
              </TableCell>
              <TableCell className="break-words">
                {answer?.content.kind === 'text' ? (
                  answer.content.text
                ) : (
                  <span className="text-muted-foreground">A figure</span>
                )}
                <div className="text-xs text-muted-foreground">of {question.options.length} options</div>
              </TableCell>
              <TableCell className="text-center tabular-nums">{question.difficulty}</TableCell>
              <TableCell className="tabular-nums">
                {question.shown > 0 ? (
                  <span title="Of the finished quizzes that included this question">
                    {Math.round((100 * question.correct) / question.shown)}% right
                    <span className="block text-xs text-muted-foreground">of {question.shown}</span>
                  </span>
                ) : (
                  <span className="text-muted-foreground">Not yet</span>
                )}
              </TableCell>
              <TableCell>
                <StatusBadge status={question.status} />
              </TableCell>
              <TableCell className="text-end">
                <RowActions
                  editTo={itemPath(quiz.id, pool.id, question.id)}
                  deleted={deleted}
                  busy={busyId === question.id}
                  onDelete={() => onDelete(question)}
                  onRestore={() => onRestore(question)}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
