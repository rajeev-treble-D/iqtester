import { Navigate } from 'react-router';
import { useAppSelector } from '@/app/hooks';
import { selectCurrentUser } from '@/features/auth/authSelectors';
import { useGetCurrentUserQuery } from '@/features/auth/authApi';
import { ScreenLoader } from '@/components/screen-loader.jsx';

// Everything behind this needs a signed-in admin. It is a courtesy for the
// person at the keyboard, never the security control: the server checks the
// session on every request, whatever the panel shows.
const ProtectedRoute = ({ children }) => {
  const currentUser = useAppSelector(selectCurrentUser);
  const { data, isLoading, isFetching } = useGetCurrentUserQuery();
  const user = currentUser || data?.user;

  if (isLoading || isFetching) return <ScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;

  return children;
};

export default ProtectedRoute;
