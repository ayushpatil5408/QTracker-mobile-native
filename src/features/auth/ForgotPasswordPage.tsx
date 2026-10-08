import React, { useState } from 'react';
import { Link } from 'react-router-dom';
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
import { KeyRound, Mail, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setFormError('Please enter your email address.');
      return;
    }

    setIsSubmitting(true);
    const res = await resetPassword(cleanEmail);
    setIsSubmitting(false);

    if (res.error) {
      setFormError(res.error);
    } else {
      setIsSubmitted(true);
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
            <CardTitle className="text-xl">Reset Password</CardTitle>
            <CardDescription className="text-xs">
              We'll send recovery instructions to your registered email address.
            </CardDescription>
          </div>
        </CardHeader>

        {isSubmitted ? (
          <CardContent className="space-y-4 pt-2">
            <div
              role="status"
              aria-live="polite"
              className="p-4 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-start gap-3 animate-in fade-in"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400 mt-0.5" />
              <div className="space-y-1 text-text-primary leading-relaxed">
                <p className="font-semibold text-emerald-400">Recovery Instructions Sent</p>
                <p className="text-text-secondary text-xs">
                  If an account is associated with{' '}
                  <span className="font-mono text-text-primary">{email}</span>, you will
                  receive password reset instructions shortly. Please check your inbox and
                  spam folder.
                </p>
              </div>
            </div>

            <div className="pt-2">
              <Link to={ROUTES.AUTH_LOGIN} className="w-full block">
                <Button
                  variant="primary"
                  className="w-full text-xs"
                  leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
                >
                  Return to Sign In
                </Button>
              </Link>
            </div>
          </CardContent>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-4">
              {formError && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="p-3 rounded-md bg-danger/10 border border-danger/30 text-danger text-xs flex items-start gap-2.5 animate-in fade-in"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{formError}</span>
                </div>
              )}


              <Input
                id="reset-email"
                type="email"
                label="Registered Email Address"
                placeholder="student@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (formError) setFormError(null);
                }}
                autoComplete="email"
                required
                disabled={isSubmitting}
                leftAddon={<Mail className="w-4 h-4" />}
                helperText="Enter the email address linked to your QTracker account."
              />

              <Button
                type="submit"
                variant="primary"
                className="w-full mt-2"
                isLoading={isSubmitting}
                leftIcon={<KeyRound className="w-4 h-4" />}
              >
                Send Reset Instructions
              </Button>
            </CardContent>

            <CardFooter className="pt-2 border-t border-border/80">
              <Link to={ROUTES.AUTH_LOGIN} className="w-full">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full text-xs"
                  leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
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
