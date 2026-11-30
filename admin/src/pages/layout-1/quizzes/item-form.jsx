import { Navigate, useParams } from 'react-router-dom';
import { poolPath } from '@/lib/pools';
import { useGetOverviewQuery } from '@/features/content/contentApi';
import { Skeleton } from '@/components/ui/skeleton';
import QuestionForm from './question-form';
import StatementForm from './statement-form';

/** Add or change one question or statement of a pool. Which form depends on the pool. */
export default function ItemFormPage() {
  const { quizId, poolId, itemId } = useParams();
  const { data: overview, isLoading } = useGetOverviewQuery();

  if (isLoading) {
    return (
      <div className="container">
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }
  // The dashboard says what went wrong, with a way to try again.
  if (!overview) return <Navigate to="/" replace />;

  const quiz = overview.quizzes.find((q) => q.id === quizId);
  if (!quiz) return <Navigate to="/" replace />;
  const pool = quiz.pools.find((p) => p.id === poolId);
  const back = poolPath(quiz.id, pool?.id ?? quiz.pools[0].id);
  // Memory tasks are generated, and a quiz's self-rating statements can't be added to.
  if (!pool || pool.type === 'memory' || (pool.type === 'self' && itemId === 'new')) {
    return <Navigate to={back} replace />;
  }

  const Form = pool.type === 'questions' ? QuestionForm : StatementForm;
  // Keyed, so going from one item to another starts with a clean form.
  return <Form key={itemId} overview={overview} quiz={quiz} pool={pool} itemId={itemId} back={back} />;
}
