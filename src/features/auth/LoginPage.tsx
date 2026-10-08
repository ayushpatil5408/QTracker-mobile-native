import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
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
  Divider,
  GoogleIcon,
} from '@/components/ui';
import { Logo } from '@/components/ui/Logo';
import { Lock, Mail, AlertCircle, ArrowRight, CheckCircle2, MailCheck } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signInWithGoogle } = useAuth();

  const initialEmail = (location.state as { email?: string })?.email || '';
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const isUnconfirmedEmailError =
    formError?.toLowerCase().includes('verify your email') ||
    formError?.toLowerCase().includes('email not confirmed');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setFormError('Enter a valid email address.');
      return;
    }

    if (!password) {
      setFormError('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    const result = await signIn(cleanEmail, password);
    setIsSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      setPassword('');
    } else {
      setFormSuccess('Sign in verified. Accessing Performance Cockpit...');
      const from =
        (location.state as { from?: { pathname?: string } })?.from?.pathname ||
        ROUTES.DASHBOARD;
      navigate(from, { replace: true });
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setFormSuccess(null);
    setIsGoogleSubmitting(true);

    const result = await signInWithGoogle();
    setIsGoogleSubmitting(false);

    if (result.error) {
      setFormError(result.error);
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
            <CardTitle className="text-xl">Sign In to QTracker</CardTitle>
            <CardDescription className="text-xs">
              Access your personal, isolated study session logs and performance metrics.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {formError && (
            <div
              role="alert"
              aria-live="polite"
              className="p-3 rounded-md bg-danger/10 border border-danger/30 text-danger text-xs flex flex-col gap-2 animate-in fade-in"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{formError}</span>
              </div>
              {isUnconfirmedEmailError && (
                <div className="pt-1 pl-6">
                  <Link
                    to={ROUTES.AUTH_VERIFY}
                    state={{ email: email.trim() }}
                    className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium text-[11px]"
                  >
                    <MailCheck className="w-3.5 h-3.5" />
                    <span>Go to Email Verification</span>
                  </Link>
                </div>
              )}
            </div>
          )}

          {formSuccess && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2.5 animate-in fade-in"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          {/* Social Authentication */}
          <Button
            type="button"
            variant="outline"
            className="w-full text-xs font-medium border-border hover:bg-surface-elevated/70 flex items-center justify-center gap-2.5 py-2.5 transition-colors"
            onClick={handleGoogleSignIn}
            isLoading={isGoogleSubmitting}
            disabled={isSubmitting || isGoogleSubmitting}
          >
            <GoogleIcon className="w-4 h-4 shrink-0" />
            <span>Continue with Google</span>
          </Button>

          <Divider label="or continue with email" />

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Input
              id="login-email"
              type="email"
              label="Email Address"
              placeholder="student@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (formError) setFormError(null);
              }}
              autoComplete="email"
              required
              disabled={isSubmitting || isGoogleSubmitting}
              leftAddon={<Mail className="w-4 h-4" />}
            />

            <div className="space-y-1.5">
              <Input
                id="login-password"
                type="password"
                label="Password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (formError) setFormError(null);
                }}
                autoComplete="current-password"
                required
                disabled={isSubmitting || isGoogleSubmitting}
                leftAddon={<Lock className="w-4 h-4" />}
                showPasswordToggle={true}
              />

              <div className="flex justify-end pt-1">
                <Link
                  to={ROUTES.AUTH_FORGOT_PASSWORD}
                  className="text-xs text-primary hover:text-primary-hover hover:underline font-medium transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full mt-2"
              isLoading={isSubmitting}
              disabled={isSubmitting || isGoogleSubmitting}
              leftIcon={<Lock className="w-4 h-4" />}
            >
              Sign In
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex flex-col gap-3 pt-2 border-t border-border/80">
          <div className="flex items-center justify-between w-full text-xs">
            <span className="text-text-muted">New student aspirant?</span>
            <Link
              to={ROUTES.AUTH_SIGNUP}
              className="text-primary hover:text-primary-hover hover:underline font-medium flex items-center gap-1"
            >
              <span>Create an Account</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
};

