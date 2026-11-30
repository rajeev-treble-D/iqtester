import { Helmet } from 'react-helmet-async';
import LoginForm from '@/components/auth/loginForm';

const Login = () => {
  return (
    <>
      <Helmet>
        <title>Log in - IQ Test Admin</title>
      </Helmet>
      <LoginForm />
    </>
  );
};

export default Login;
