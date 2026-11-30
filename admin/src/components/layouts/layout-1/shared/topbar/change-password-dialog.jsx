import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { errorCode, errorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useChangePasswordMutation } from '@/features/auth/authApi';

/**
 * A new password for the signed-in admin. The server asks for the current one
 * again, so a session left open on a shared computer cannot be used to lock
 * its owner out. Changing it ends every other session of the account; this
 * browser stays signed in on a new one.
 */
export function ChangePasswordDialog({ open, onOpenChange }) {
  const [changePassword, { isLoading }] = useChangePasswordMutation();
  const form = useForm({
    defaultValues: { currentPassword: '', newPassword: '', repeatPassword: '' },
  });

  // Never keep a typed password around for the next time the dialog opens.
  useEffect(() => {
    if (!open) form.reset();
  }, [open, form]);

  const onSubmit = async ({ currentPassword, newPassword }) => {
    try {
      await changePassword({ currentPassword, newPassword }).unwrap();
      toast.success('Password changed. Other devices have been signed out.');
      onOpenChange(false);
    } catch (error) {
      if (errorCode(error) === 'wrong_password') {
        form.setError('currentPassword', { message: errorMessage(error) });
      } else if (error?.status !== 401) {
        toast.error(errorMessage(error, 'The password could not be changed'));
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>
            Everywhere else this account is signed in, it will have to sign in again.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <DialogBody className="space-y-5">
              <FormField
                control={form.control}
                name="currentPassword"
                rules={{ required: 'Enter your current password' }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current password</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="current-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="newPassword"
                rules={{
                  required: 'Enter a new password',
                  minLength: { value: 8, message: 'At least 8 characters' },
                  validate: (value, values) =>
                    value !== values.currentPassword || 'Choose a password you are not already using',
                }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New password</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="repeatPassword"
                rules={{
                  validate: (value, values) => value === values.newPassword || 'The two passwords differ',
                }}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New password again</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </DialogBody>
            <DialogFooter className="mt-5">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? 'Changing...' : 'Change password'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
