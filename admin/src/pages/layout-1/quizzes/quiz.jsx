import { useState } from 'react';
import { AlertTriangle, Plus, Search } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { errorMessage } from '@/lib/api';
import { describePool, itemPath, poolPath, sharedWith } from '@/lib/pools';
import {
  useGetOverviewQuery,
  useGetQuestionsQuery,
  useGetStatementsQuery,
  useSetQuestionStatusMutation,
  useSetStatementStatusMutation,
} from '@/features/content/contentApi';
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTable, CardToolbar } from '@/components/ui/card';
import { Input, InputWrapper } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  Toolbar,
  ToolbarActions,
  ToolbarDescription,
  ToolbarHeading,
  ToolbarPageTitle,
} from '@/components/layouts/layout-1/components/toolbar';
import DeleteItemDialog from './delete-item-dialog';
import QuestionTable from './question-table';
import StatementTable from './statement-table';

const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

const Failed = ({ title, error }) => (
  <Alert variant="destructive" appearance="light">
    <AlertIcon>
      <AlertTriangle />
    </AlertIcon>
    <AlertContent>
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{errorMessage(error)}</AlertDescription>
    </AlertContent>
  </Alert>
);

/** The questions or statements of one pool: filters, the table, delete and restore. */
function PoolItems({ overview, quiz, pool }) {
  const meta = describePool(overview, pool);
  const questions = pool.type === 'questions';
  // The self-rating statements belong to the quiz: their wording can change, nothing else.
  const fixed = pool.type === 'self';
  const idOf = (item) => (questions ? item.id : item.key);

  const questionList = useGetQuestionsQuery(pool.id, { skip: !questions });
  const statementList = useGetStatementsQuery(pool.id, { skip: questions });
  const { data, error, isLoading } = questions ? questionList : statementList;
  const [setQuestionStatus] = useSetQuestionStatusMutation();
  const [setStatementStatus] = useSetStatementStatusMutation();

  const [view, setView] = useState('current');
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('all');
  const [facet, setFacet] = useState('all');
  const [deleting, setDeleting] = useState(null);
  const [busyId, setBusyId] = useState(null);

  async function setStatus(item, status, done) {
    setBusyId(idOf(item));
    try {
      if (questions) await setQuestionStatus({ id: item.id, status }).unwrap();
      else await setStatementStatus({ key: item.key, status }).unwrap();
      toast.success(done);
      setDeleting(null);
    } catch (err) {
      // A session that ran out sends the page to sign-in by itself.
      if (err?.status !== 401) toast.error(errorMessage(err, 'That did not work'));
    } finally {
      setBusyId(null);
    }
  }

  if (isLoading) return <Skeleton className="h-72 rounded-xl" />;
  if (!data) return error?.status === 401 ? null : <Failed title={`The ${meta.plural} could not be loaded`} error={error} />;

  // A quiz's self-rating is a handful of statements out of the whole set, in the quiz's own order.
  const items = fixed ? pool.keys.flatMap((key) => data.find((s) => s.key === key) ?? []) : data;

  const count = (status) => items.filter((item) => item.status === status).length;
  const live = count('active');
  const views = [
    { id: 'current', label: 'All', count: items.length - count('retired') },
    { id: 'active', label: 'Live', count: live },
    { id: 'draft', label: 'Hidden', count: count('draft') },
    { id: 'retired', label: 'Deleted', count: count('retired') },
  ];

  const needle = search.trim().toLowerCase();
  const words = (item) =>
    [
      questions ? item.prompt.text : item.text,
      questions ? item.prompt.body : '',
      ...(item.options ?? []).map((o) => (questions ? o.content.text : o.text)),
    ]
      .join(' ')
      .toLowerCase();
  const shown = items.filter(
    (item) =>
      (view === 'current' ? item.status !== 'retired' : item.status === view) &&
      (level === 'all' || item.difficulty === Number(level)) &&
      (facet === 'all' || item.facet === facet) &&
      (!needle || words(item).includes(needle)),
  );
  const inUse = (test) => items.filter((item) => item.status !== 'retired' && test(item)).length;

  const others = sharedWith(overview, meta, quiz.id);

  return (
    <>
      <p className="mb-5 max-w-3xl text-sm text-secondary-foreground">
        {meta.hint}{' '}
        {fixed
          ? 'You can change the wording; which statements a quiz opens with is set in the code.'
          : `One attempt of this quiz uses ${pool.perAttempt} of the ${live} live ${meta.plural}, picked at random.`}
        {others.length > 0 && ` ${list(others)} ${others.length > 1 ? 'draw' : 'draws'} from the same ${meta.plural}.`}
      </p>

      {!fixed && live < pool.perAttempt && (
        <Alert variant="warning" appearance="light" className="mb-5">
          <AlertIcon>
            <AlertTriangle />
          </AlertIcon>
          <AlertContent>
            <AlertTitle>This quiz is running short</AlertTitle>
            <AlertDescription>
              It asks for {pool.perAttempt} {meta.plural} but only {live} {live === 1 ? 'is' : 'are'} live. Add or
              restore {pool.perAttempt - live} more.
            </AlertDescription>
          </AlertContent>
        </Alert>
      )}

      <Card>
        {!fixed && (
          <CardHeader className="py-3.5">
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={view}
              // Clicking the chosen one again must not leave nothing chosen.
              onValueChange={(next) => next && setView(next)}
              aria-label="Show"
            >
              {views.map((v) => (
                <ToggleGroupItem key={v.id} value={v.id} className="gap-1.5 px-2.5">
                  {v.label}
                  <span className="tabular-nums text-muted-foreground">{v.count}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            <CardToolbar className="flex-wrap">
              {questions && (
                <Select value={level} onValueChange={setLevel}>
                  <SelectTrigger size="sm" className="w-36" aria-label="Level">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Every level</SelectItem>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        Level {n} ({inUse((item) => item.difficulty === n)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {meta.facets?.length > 0 && (
                <Select value={facet} onValueChange={setFacet}>
                  <SelectTrigger size="sm" className="w-56" aria-label="About">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Every part</SelectItem>
                    {meta.facets.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.label} ({inUse((item) => item.facet === f.id)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <InputWrapper variant="sm" className="w-52">
                <Search />
                <Input
                  variant="sm"
                  type="search"
                  placeholder="Search"
                  aria-label="Search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </InputWrapper>
            </CardToolbar>
          </CardHeader>
        )}

        {shown.length === 0 ? (
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {items.length === 0
              ? `No ${meta.plural} yet.`
              : view === 'retired' && count('retired') === 0
                ? 'Nothing has been deleted.'
                : 'Nothing matches.'}
          </CardContent>
        ) : (
          <CardTable>
            {questions ? (
              <QuestionTable
                quiz={quiz}
                pool={pool}
                questions={shown}
                busyId={busyId}
                onDelete={setDeleting}
                onRestore={(item) => setStatus(item, 'active', 'Restored. It is live again.')}
              />
            ) : (
              <StatementTable
                quiz={quiz}
                pool={pool}
                set={meta}
                statements={shown}
                fixed={fixed}
                busyId={busyId}
                onDelete={setDeleting}
                onRestore={(item) => setStatus(item, 'active', 'Restored. It is live again.')}
              />
            )}
          </CardTable>
        )}
      </Card>

      <DeleteItemDialog
        noun={meta.noun}
        text={deleting ? (questions ? deleting.prompt.text : deleting.text) : ''}
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        onConfirm={() => setStatus(deleting, 'retired', 'Deleted. You can bring it back from "Deleted".')}
        isDeleting={Boolean(deleting) && busyId === idOf(deleting)}
      />
    </>
  );
}

/** One quiz: a tab per pool it draws from, and the contents of the chosen pool. */
export default function QuizPage() {
  const { quizId, poolId } = useParams();
  const navigate = useNavigate();
  const { data: overview, error, isLoading } = useGetOverviewQuery();

  if (isLoading) {
    return (
      <div className="container">
        <Skeleton className="mb-7.5 h-12 w-80 rounded-lg" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }
  if (!overview) {
    return <div className="container">{error?.status !== 401 && <Failed title="The quiz could not be loaded" error={error} />}</div>;
  }

  const quiz = overview.quizzes.find((q) => q.id === quizId);
  if (!quiz) return <Navigate to="/" replace />;
  const pool = quiz.pools.find((p) => p.id === poolId);
  if (!pool) return <Navigate to={poolPath(quiz.id, quiz.pools[0].id)} replace />;

  const meta = describePool(overview, pool);
  const canAdd = pool.type === 'questions' || pool.type === 'statements';

  return (
    <>
      <Helmet>
        <title>{`${quiz.title} - IQ Test Admin`}</title>
      </Helmet>

      <div className="container">
        <Toolbar>
          <ToolbarHeading>
            <ToolbarPageTitle>{quiz.title}</ToolbarPageTitle>
            <ToolbarDescription>{quiz.blurb}</ToolbarDescription>
          </ToolbarHeading>
          {canAdd && (
            <ToolbarActions>
              <Button asChild>
                <Link to={itemPath(quiz.id, pool.id, 'new')}>
                  <Plus />
                  Add {meta.noun}
                </Link>
              </Button>
            </ToolbarActions>
          )}
        </Toolbar>

        <Tabs value={pool.id} onValueChange={(next) => navigate(poolPath(quiz.id, next))}>
          <TabsList variant="line" className="mb-5 flex-wrap gap-x-5 gap-y-0">
            {quiz.pools.map((p) => {
              const tab = describePool(overview, p);
              return (
                <TabsTrigger key={`${p.type}:${p.id}`} value={p.id}>
                  {tab.label}
                  {tab.counts && (
                    <Badge variant="secondary" size="sm" className="tabular-nums">
                      {tab.counts.active}
                    </Badge>
                  )}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        {pool.type === 'memory' ? (
          <Card>
            <CardContent className="space-y-2">
              <h2 className="text-base font-semibold">Nothing to edit here</h2>
              <p className="max-w-3xl text-sm text-secondary-foreground">
                Memory tasks are made up for every attempt: a word to remember, a short list of words, or a sequence
                of digits or letters. One attempt of this quiz gets {pool.perAttempt} of them, so no two people see
                the same ones and there are no stored questions.
              </p>
            </CardContent>
          </Card>
        ) : (
          // A new list (and new filters) for every pool.
          <PoolItems key={`${quiz.id}/${pool.id}`} overview={overview} quiz={quiz} pool={pool} />
        )}
      </div>
    </>
  );
}
