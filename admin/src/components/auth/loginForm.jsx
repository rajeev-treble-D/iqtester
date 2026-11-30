import { useForm } from 'react-hook-form';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertIcon,
  AlertTitle,
} from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useLoginMutation } from '@/features/auth/authApi';
import { useAppDispatch } from '@/app/hooks';
import { resetData } from '@/app/reset-data';
import { setCredentials } from '@/features/auth/authSlice';
import { APP_NAME, LOGO_URL } from '@/config/brand';
import { errorMessage } from '@/lib/api';

const LoginForm = () => {
  const [login, { error, isLoading }] = useLoginMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const form = useForm({
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
  });
  const isSubmitting = isLoading;

  const onSubmit = async (data) => {
    try {
      const result = await login(data).unwrap();

      // A session that expired, rather than one that was signed out of, leaves
      // every list the last admin loaded in memory. Emptied before the new one
      // is let in, so they cannot see the previous admin's data for a moment
      // while their own loads. Done here and not where the 401 is handled:
      // there the failed page is still on screen, and emptying its cache would
      // make it ask again. authApi is left alone: signing in already makes it
      // ask who is signed in afresh.
      resetData(dispatch);

      dispatch(setCredentials(result.user));
      toast.success('Login successful!');
      navigate('/', { replace: true });
      form.reset();
    } catch (error) {
      toast.error(errorMessage(error, 'Login failed'));
    }
  };

  return (
    <div className="min-h-screen w-full bg-background flex items-center justify-center px-4 py-10">
      <Card className="w-full max-w-md p-2">
        <CardContent>
        <CardHeader className="text-center flex flex-col items-center gap-2 pb-4">
          <div className="flex items-center gap-2.5 mb-1">
            <img src={LOGO_URL} className="size-9 object-contain" alt="" />
            <span className="text-xl font-semibold tracking-tight">{APP_NAME}</span>
          </div>
          <p className="text-sm text-muted-foreground">Admin panel</p>
          <CardTitle className="mt-3 text-3xl">Log In</CardTitle>
          <CardDescription>
            Use your email and password to access your account.
          </CardDescription>
        </CardHeader>

        {error ? (
          <Alert
            variant="destructive"
            appearance="light"
            size="md"
            className="mt-6 flex items-center gap-3 justify-between"
          >
            <AlertIcon>
              <AlertCircle className="h-5 w-5" />
            </AlertIcon>
            <AlertContent className="space-y-0 text-left w-full">
              <AlertTitle>Login error</AlertTitle>
              <AlertDescription>{errorMessage(error, 'Login failed')}</AlertDescription>
            </AlertContent>
          </Alert>
        ) : null}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-5" noValidate>
            <FormField
              control={form.control}
              name="email"
              rules={{
                required: 'Email is required',
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: 'Please enter a valid email',
                },
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" autoComplete="username" placeholder="Enter your email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              rules={{ required: 'Password is required' }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete="current-password" placeholder="Enter your password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Off: signed in for a working day. On: for a month on this browser. */}
            <FormField
              control={form.control}
              name="rememberMe"
              render={({ field }) => (
                <FormItem className='flex flex-row items-center gap-2'>
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      id="rememberMe"
                    />
                  </FormControl>
                  <FormLabel htmlFor="rememberMe">Remember me</FormLabel>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Logging in...' : 'Log In'}
            </Button>
            {/* No sign-up link: the panel has no public registration. Admin
                accounts are created with `npm run seed:admin` in the server
                folder. */}
            <p className="text-sm text-center text-muted-foreground">
              Accounts are created by an administrator.
            </p>
          </form>
        </Form>
        </CardContent>
      </Card>
    </div>
  );
};

export default LoginForm;
