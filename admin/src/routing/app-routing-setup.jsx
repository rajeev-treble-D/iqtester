import { useEffect } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router';
import { Layout1 } from '@/components/layouts/layout-1';
import { useAppDispatch } from '@/app/hooks';
import { authApi, useGetCurrentUserQuery } from '@/features/auth/authApi';
import { clearCredentials, setCredentials } from '@/features/auth/authSlice';
import { setUnauthorizedHandler } from '@/lib/api';
import ProtectedRoute from './protectedRoute';
import PublicRoute from './PublicRoute';

import Login from '@/pages/auth/login';
import Dashboard from '@/pages/layout-1/dashboard/dashboard';
import QuizPage from '@/pages/layout-1/quizzes/quiz';
import ItemFormPage from '@/pages/layout-1/quizzes/item-form';
import CertificatesPage from '@/pages/layout-1/certificates/certificates';

const NotFound = () => (
  <div className="container flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
    <h1 className="text-2xl font-semibold">Page not found</h1>
    <p className="text-muted-foreground">That page does not exist.</p>
  </div>
);

export function AppRoutingSetup() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { data } = useGetCurrentUserQuery();

  // Restores the session from the httpOnly cookie on load. The panel cannot
  // read that cookie, so asking the server is the only way to know it is signed
  // in — which is why this runs before anything renders behind a guard.
  useEffect(() => {
    if (data?.user) dispatch(setCredentials(data.user));
  }, [data, dispatch]);

  // One place handles an expired session: any request answering 401 clears the
  // user and returns to sign-in, instead of leaving a page of failed panels.
  //
  // The remembered answer to /auth/me is blanked as well. PublicRoute reads it
  // alongside the store, so left as it was it still says "signed in" and sends
  // the admin from /login straight back to the page that just failed, which
  // asks again and gets 401 again: round and round, and the sign-in form never
  // appears.
  //
  // Blanked in place, and deliberately not authApi.util.resetApiState(). A
  // reset makes the query mounted a few lines up ask /auth/me again; that
  // answers 401 and lands back here, which resets again, without end. A patch
  // asks for nothing. Signing in brings the entry back, because the login
  // mutation invalidates 'Auth'.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      dispatch(clearCredentials());
      dispatch(
        authApi.util.updateQueryData('getCurrentUser', undefined, (draft) => {
          if (draft) draft.user = null;
        }),
      );
      navigate('/login', { replace: true });
    });
    return () => setUnauthorizedHandler(null);
  }, [dispatch, navigate]);

  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <Layout1 />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />

        {/* One quiz: a tab per pool it draws from (a kind of question, or a
            set of statements), then the form for one item of a pool. itemId is
            "new", a question id or a statement key. */}
        <Route path="quizzes/:quizId" element={<QuizPage />} />
        <Route path="quizzes/:quizId/:poolId" element={<QuizPage />} />
        <Route path="quizzes/:quizId/:poolId/:itemId" element={<ItemFormPage />} />

        <Route path="certificates" element={<CertificatesPage />} />

        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Only reached when signed out: the guarded tree above catches the rest,
          so a stray URL no longer throws a signed-in admin back to sign-in. */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
