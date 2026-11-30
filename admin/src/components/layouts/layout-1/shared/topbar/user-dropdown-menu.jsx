import { useState } from 'react';
import { KeyRound, Moon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { getInitials } from '@/lib/helpers';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Switch } from '@/components/ui/switch';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { resetData } from '@/app/reset-data';
import { authApi, useLogoutMutation } from '@/features/auth/authApi';
import { selectCurrentUser } from '@/features/auth/authSelectors';
import { clearCredentials } from '@/features/auth/authSlice';
import { ChangePasswordDialog } from './change-password-dialog';

// The signed-in admin's initials. The template showed the same stock photo for
// everybody; admins here have no picture.
export function UserAvatar({ className }) {
  const user = useAppSelector(selectCurrentUser);

  return (
    <Avatar className={cn('size-9', className)}>
      <AvatarFallback className="font-semibold">
        {getInitials(user?.name || user?.email || '?', 2)}
      </AvatarFallback>
    </Avatar>
  );
}

// The template's menu is a page of demo links (Public Profile, Billing, Dev
// Forum, a language picker with no translations behind it), every one pointing
// at '#'. What is here is what works: who is signed in, the password, the
// theme, signing out.
export function UserDropdownMenu({ trigger }) {
  const { theme, setTheme } = useTheme();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectCurrentUser);
  const [logout] = useLogoutMutation();
  const navigate = useNavigate();
  const [passwordOpen, setPasswordOpen] = useState(false);

  const handleThemeToggle = (checked) => {
    setTheme(checked ? 'dark' : 'light');
  };

  const handleLogout = async () => {
    await logout();
    dispatch(clearCredentials());

    // Clearing the Redux user is not enough on its own: RTK Query keeps its own
    // cache, so /auth/me still answers with the signed-in user from memory. The
    // sign-in page asks that same query whether somebody is already signed in,
    // sees the cached answer, and sends them straight back to the dashboard.
    // Resetting the caches also makes sure the next person to sign in on this
    // browser cannot see the previous one's data for a frame.
    dispatch(authApi.util.resetApiState());
    resetData(dispatch);

    toast.success('Logged out successfully');
    navigate('/login', { replace: true });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent className="w-64" side="bottom" align="end">
          {/* Header */}
          <div className="flex min-w-0 items-center gap-2 p-3">
            <UserAvatar className="shrink-0" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold text-foreground">
                {user?.name || 'Admin'}
              </span>
              <span
                className="truncate text-xs text-muted-foreground"
                title={user?.email}
              >
                {user?.email}
              </span>
            </div>
          </div>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            className="flex items-center gap-2"
            onSelect={() => setPasswordOpen(true)}
          >
            <KeyRound />
            Change password
          </DropdownMenuItem>
          <DropdownMenuItem
            className="flex items-center gap-2"
            onSelect={(event) => event.preventDefault()}
          >
            <Moon />
            <div className="flex items-center gap-2 justify-between grow">
              Dark Mode
              <Switch
                size="sm"
                checked={theme === 'dark'}
                onCheckedChange={handleThemeToggle}
              />
            </div>
          </DropdownMenuItem>
          <div className="p-2 mt-1">
            <Button
              onClick={handleLogout}
              variant="outline"
              size="sm"
              className="w-full"
            >
              Logout
            </Button>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Beside the menu, not inside it: the menu unmounts as it closes. */}
      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </>
  );
}
