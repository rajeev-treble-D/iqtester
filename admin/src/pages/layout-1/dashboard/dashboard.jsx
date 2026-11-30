import { AlertTriangle, ChevronRight, EyeOff, FileQuestion, ListChecks, MessageSquareQuote } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { errorMessage } from '@/lib/api';
import { describePool, poolPath } from '@/lib/pools';
import { quizPath } from '@/config/layout-1.config';
import { useGetOverviewQuery } from '@/features/content/contentApi';
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardHeading, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Toolbar,
  ToolbarDescription,
  ToolbarHeading,
  ToolbarPageTitle,
} from '@/components/layouts/layout-1/components/toolbar';

const sum = (lists, pick) => lists.reduce((total, item) => total + pick(item.counts), 0);

function Tile({ icon: Icon, label, value, hint }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          <div className="text-2xl font-semibold leading-none tabular-nums text-mono">{value}</div>
          <div className="mt-1.5 text-sm text-secondary-foreground">{label}</div>
          {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
        </div>
      </CardContent>
    </Card>
  );
}

/** One pool of a quiz: what is in it, and how much one attempt takes. */
function PoolRow({ overview, quiz, pool }) {
  const meta = describePool(overview, pool);

  if (pool.type === 'memory') {
    return (
      <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-2.5 text-sm">
        <span className="text-muted-foreground">{meta.label}</span>
        <span className="text-xs text-muted-foreground">{pool.perAttempt} per attempt, made up each time</span>
      </li>
    );
  }

  const live = meta.counts.active;
  return (
    <li>
      <Link
        to={poolPath(quiz.id, pool.id)}
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2.5 text-sm hover:bg-muted/60"
      >
        <span className="font-medium text-foreground">{meta.label}</span>
        <span className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          {pool.type === 'self' ? `${live} ${meta.plural}` : `${live} live, ${pool.perAttempt} per attempt`}
          {pool.type !== 'self' && live < pool.perAttempt && (
            <Badge variant="warning" appearance="light" size="sm">
              Too few
            </Badge>
          )}
          {meta.counts.draft > 0 && (
            <Badge variant="secondary" size="sm">
              {meta.counts.draft} hidden
            </Badge>
          )}
          <ChevronRight className="size-3.5" />
        </span>
      </Link>
    </li>
  );
}

function QuizCard({ overview, quiz }) {
  return (
    <Card>
      <CardHeader className="py-3.5">
        <CardHeading>
          <CardTitle>
            <Link to={quizPath(quiz.id)} className="hover:text-primary">
              {quiz.title}
            </Link>
          </CardTitle>
          <CardDescription className="text-xs">{quiz.blurb}</CardDescription>
        </CardHeading>
      </CardHeader>
      <ul className="divide-y divide-border py-1">
        {quiz.pools.map((pool) => (
          <PoolRow key={`${pool.type}:${pool.id}`} overview={overview} quiz={quiz} pool={pool} />
        ))}
      </ul>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[92px] rounded-xl" />
        ))}
      </div>
      <div className="mt-7.5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-64 rounded-xl" />
        ))}
      </div>
    </>
  );
}

export default function Dashboard() {
  const { data: overview, error, isLoading } = useGetOverviewQuery();

  // Pools that cannot fill the quizzes drawing from them: those quizzes run shorter.
  const short = overview
    ? overview.quizzes.flatMap((quiz) =>
        quiz.pools
          .filter((pool) => pool.type === 'questions' || pool.type === 'statements')
          .map((pool) => ({ quiz, pool, meta: describePool(overview, pool) }))
          .filter(({ pool, meta }) => meta.counts.active < pool.perAttempt),
      )
    : [];

  return (
    <>
      <Helmet>
        <title>Dashboard - IQ Test Admin</title>
      </Helmet>

      <div className="container">
        <Toolbar>
          <ToolbarHeading>
            <ToolbarPageTitle>Dashboard</ToolbarPageTitle>
            <ToolbarDescription>
              Every quiz and what it asks. A change is live as soon as you save it.
            </ToolbarDescription>
          </ToolbarHeading>
        </Toolbar>

        {error && error.status !== 401 && (
          <Alert variant="destructive" appearance="light" className="mb-5">
            <AlertIcon>
              <AlertTriangle />
            </AlertIcon>
            <AlertContent>
              <AlertTitle>The quizzes could not be loaded</AlertTitle>
              <AlertDescription>{errorMessage(error)}</AlertDescription>
            </AlertContent>
          </Alert>
        )}

        {isLoading && <DashboardSkeleton />}

        {overview && (
          <>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              <Tile icon={ListChecks} label="Quizzes" value={overview.quizzes.length} />
              <Tile
                icon={FileQuestion}
                label="Live questions"
                value={sum(overview.categories, (c) => c.active)}
                hint={`in ${overview.categories.length} kinds`}
              />
              <Tile
                icon={MessageSquareQuote}
                label="Live statements"
                value={sum(overview.sets, (c) => c.active)}
                hint={`in ${overview.sets.length} sets`}
              />
              <Tile
                icon={EyeOff}
                label="Hidden or deleted"
                value={sum([...overview.categories, ...overview.sets], (c) => c.draft + c.retired)}
                hint="not used by any quiz"
              />
            </div>

            {short.length > 0 && (
              <Alert variant="warning" appearance="light" className="mt-5">
                <AlertIcon>
                  <AlertTriangle />
                </AlertIcon>
                <AlertContent>
                  <AlertTitle>Some quizzes are running short</AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc ps-4">
                      {short.map(({ quiz, pool, meta }) => (
                        <li key={`${quiz.id}:${pool.id}`}>
                          <Link className="underline" to={poolPath(quiz.id, pool.id)}>
                            {quiz.title}
                          </Link>{' '}
                          asks for {pool.perAttempt} {meta.label.toLowerCase()} {meta.plural}, but only{' '}
                          {meta.counts.active} {meta.counts.active === 1 ? 'is' : 'are'} live.
                        </li>
                      ))}
                    </ul>
                  </AlertDescription>
                </AlertContent>
              </Alert>
            )}

            {overview.groups.map((group) => {
              const quizzes = overview.quizzes.filter((quiz) => quiz.group === group.id);
              if (quizzes.length === 0) return null;
              return (
                <section key={group.id} className="mt-7.5">
                  <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {group.title}
                  </h2>
                  <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-3">
                    {quizzes.map((quiz) => (
                      <QuizCard key={quiz.id} overview={overview} quiz={quiz} />
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}
      </div>
    </>
  );
}
