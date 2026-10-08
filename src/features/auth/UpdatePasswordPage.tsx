import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import { useAuth } from '@/context/AuthContext';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Input,
  Button,
} from '@/components/ui';
import { Logo } from '@/components/ui/Logo';
import { KeyRound, Lock, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';

export const UpdatePasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const { updatePassword } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!password) {
      setFormError('Please enter a new password.');
      return;
    }

    if (password.length < 6) {
      setFormError('Password must be at least 6 characters in length.');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match. Please re-enter.');
      setPassword('');
      setConfirmPassword('');
      return;
    }

    setIsSubmitting(true);
    const res = await updatePassword(password);
    setIsSubmitting(false);

    if (res.error) {
      setFormError(res.error);
    } else {
      setIsSuccess(true);
      setPassword('');
      setConfirmPassword('');
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-background selection:bg-primary/20 selection:text-primary">
      <div className="mb-6 flex flex-col items-center space-y-2">
        <Logo size="lg" showWordmark={true} />
        <p className="text-xs text-text-muted font-medium">Academic Performance Cockpit</p>
      </div>

      <Card variant="glass" className="max-w-md w-full shadow-2xl">
        <CardHeader>
          <div className="space-y-1">
            <CardTitle className="text-xl">Set New Password</CardTitle>
            <CardDescription className="text-xs">
              Choose a strong, secure password for your student performance account.
            </CardDescription>
          </div>
        </CardHeader>

        {isSuccess ? (
          <CardContent className="space-y-4 pt-2">
            <div
              role="status"
              className="p-4 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-start gap-3 animate-in fade-in"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400 mt-0.5" />
              <div className="space-y-1 text-text-primary leading-relaxed">
                <p className="font-semibold text-emerald-400">Password Updated Successfully</p>
                <p className="text-text-secondary text-xs">
                  Your academic account password has been updated. You can now access your
                  cockpit with your new credentials.
                </p>
              </div>
            </div>

            <div className="pt-2">
              <Button
                variant="primary"
                className="w-full text-xs"
                onClick={() => navigate(ROUTES.DASHBOARD, { replace: true })}
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Enter Performance Cockpit
              </Button>
            </div>
          </CardContent>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-md bg-danger/10 border border-danger/30 text-danger text-xs flex items-start gap-2.5 animate-in fade-in"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{formError}</span>
                </div>
              )}

              <Input
                id="update-password"
                type="password"
                label="New Password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (formError) setFormError(null);
                }}
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                leftAddon={<Lock className="w-4 h-4" />}
                showPasswordToggle={true}
              />

              <Input
                id="update-confirm-password"
                type="password"
                label="Confirm New Password"
                placeholder="Re-type new password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (formError) setFormError(null);
                }}
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                leftAddon={<Lock className="w-4 h-4" />}
                showPasswordToggle={true}
              />


              <Button
                type="submit"
                variant="primary"
                className="w-full mt-2"
                isLoading={isSubmitting}
                leftIcon={<KeyRound className="w-4 h-4" />}
              >
                Update Password
              </Button>
            </CardContent>

            <CardFooter className="pt-2 border-t border-border/80">
              <Link to={ROUTES.AUTH_LOGIN} className="w-full">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full text-xs"
                >
                  Back to Sign In
                </Button>
              </Link>
            </CardFooter>
          </form>
        )}
      </Card>
    </div>
  );
};
