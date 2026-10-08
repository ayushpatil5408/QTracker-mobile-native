import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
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
import { MailCheck, ArrowLeft, RefreshCw, CheckCircle2, AlertCircle, Mail } from 'lucide-react';

export const VerifyPage: React.FC = () => {
  const location = useLocation();
  const { resendVerification } = useAuth();

  const stateEmail = (location.state as { email?: string })?.email || '';
  const [email, setEmail] = useState(stateEmail);
  const [isResending, setIsResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setResendStatus(null);
    setResendError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setResendError('Please specify an email address to resend confirmation.');
      return;
    }

    setIsResending(true);
    const res = await resendVerification(cleanEmail);
    setIsResending(false);

    if (res.error) {
      setResendError(res.error);
    } else {
      setResendStatus(
        'If an unverified account exists for this email, a new confirmation link has been sent. Please check your inbox.'
      );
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
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-primary">
                <MailCheck className="w-4 h-4" />
              </div>
              <CardTitle className="text-xl">Verify Your Email</CardTitle>
            </div>
            <CardDescription className="text-xs pt-1">
              Check your inbox to confirm your student account before accessing the cockpit.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="p-3.5 rounded-md bg-surface-elevated/60 border border-border/70 text-xs text-text-secondary leading-relaxed space-y-2">
            <p>
              A confirmation link has been sent to your email address:
            </p>
            {email ? (
              <p className="font-mono text-xs font-semibold text-text-primary px-2 py-1 bg-surface rounded border border-border/50 break-all">
                {email}
              </p>
            ) : (
              <p className="italic text-text-muted">your registered email address</p>
            )}
            <p className="text-[11px] text-text-muted">
              Click the verification link in the message to activate your account.
              If you do not see it within a few minutes, check your spam or promotions folder.
            </p>
          </div>

          {resendStatus && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-start gap-2.5 animate-in fade-in"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{resendStatus}</span>
            </div>
          )}

          {resendError && (
            <div
              role="alert"
              aria-live="polite"
              className="p-3 rounded-md bg-danger/10 border border-danger/30 text-danger text-xs flex items-start gap-2.5 animate-in fade-in"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{resendError}</span>
            </div>
          )}


          <form onSubmit={handleResend} className="space-y-3 pt-1">
            {!stateEmail && (
              <Input
                id="verify-email"
                type="email"
                label="Email Address"
                placeholder="student@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftAddon={<Mail className="w-4 h-4" />}
                required
              />
            )}

            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="w-full text-xs"
              isLoading={isResending}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Resend Verification Link
            </Button>
          </form>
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
      </Card>
    </div>
  );
};
