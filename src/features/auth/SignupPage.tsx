import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import { useAuth } from '@/context/AuthContext';
import { getClientTimezone } from '@/services/auth';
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
import {
  UserPlus,
  User,
  Mail,
  Lock,
  AlertCircle,
  ArrowLeft,
  Globe,
  CheckCircle2,
  MailCheck,
  RefreshCw,
  LogIn,
} from 'lucide-react';

type SignupView = 'form' | 'verification_pending' | 'redirecting';

export const SignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { signUp, signInWithGoogle, resendVerification } = useAuth();

  const [viewState, setViewState] = useState<SignupView>('form');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [detectedTimezone] = useState(() => getClientTimezone());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // States for verification view
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [isResending, setIsResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  const isExistingAccountError =
    formError?.toLowerCase().includes('already exists') ||
    formError?.toLowerCase().includes('already registered');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = displayName.trim();
    if (!cleanName) {
      setFormError('Please enter your display name.');
      return;
    }

    if (cleanName.length > 50) {
      setFormError('Display name cannot exceed 50 characters.');
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setFormError('Enter a valid email address.');
      return;
    }

    if (!password) {
      setFormError('Please choose a password.');
      return;
    }

    if (password.length < 6) {
      setFormError('Your password does not meet the required security rules.');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match. Please re-enter.');
      setPassword('');
      setConfirmPassword('');
      return;
    }

    setIsSubmitting(true);
    const result = await signUp(cleanEmail, password, cleanName, detectedTimezone);
    setIsSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      setPassword('');
      setConfirmPassword('');
    } else if (result.data?.confirmationRequired) {
      setRegisteredEmail(cleanEmail);
      setPassword('');
      setConfirmPassword('');
      setViewState('verification_pending');
    } else {
      setViewState('redirecting');
      navigate(ROUTES.DASHBOARD, { replace: true });
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setIsGoogleSubmitting(true);

    const result = await signInWithGoogle();
    setIsGoogleSubmitting(false);

    if (result.error) {
      setFormError(result.error);
    }
  };

  const handleResend = async () => {
    if (!registeredEmail) return;
    setResendStatus(null);
    setResendError(null);
    setIsResending(true);

    const res = await resendVerification(registeredEmail);
    setIsResending(false);

    if (res.error) {
      setResendError(res.error);
    } else {
      setResendStatus('A new confirmation link has been sent. Please check your inbox.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-background selection:bg-primary/20 selection:text-primary">
      <div className="mb-6 flex flex-col items-center space-y-2">
        <Logo size="lg" showWordmark={true} />
        <p className="text-xs text-text-muted font-medium">Academic Performance Cockpit</p>
      </div>

      <Card variant="glass" className="max-w-md w-full shadow-2xl">
        {/* CASE B: ACCOUNT CREATED BUT VERIFICATION REQUIRED */}
        {viewState === 'verification_pending' ? (
          <>
            <CardHeader>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                    <MailCheck className="w-4 h-4" />
                  </div>
                  <CardTitle className="text-xl">Account Created Successfully</CardTitle>
                </div>
                <CardDescription className="text-xs pt-1">
                  Please verify your email address before signing in.
                </CardDescription>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="p-3.5 rounded-md bg-surface-elevated/60 border border-border/70 text-xs text-text-secondary leading-relaxed space-y-2.5">
                <p>We've sent a verification link to your registered email address:</p>
                <div className="font-mono text-xs font-semibold text-text-primary px-3 py-1.5 bg-surface rounded border border-border/50 break-all select-all">
                  {registeredEmail}
                </div>
                <p className="text-[11px] text-text-muted">
                  Click the link in the message to activate your account. If you do not see it within a few minutes, check your spam or junk folder.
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

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full text-xs"
                onClick={handleResend}
                isLoading={isResending}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Resend Verification Email
              </Button>

              <Button
                type="button"
                variant="primary"
                className="w-full text-xs"
                onClick={() =>
                  navigate(ROUTES.AUTH_LOGIN, {
                    state: { email: registeredEmail },
                    replace: true,
                  })
                }
                leftIcon={<LogIn className="w-3.5 h-3.5" />}
              >
                Proceed to Sign In
              </Button>
            </CardContent>

            <CardFooter className="pt-2 border-t border-border/80">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full text-xs"
                onClick={() => setViewState('form')}
                leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              >
                Edit Registration Details
              </Button>
            </CardFooter>
          </>
        ) : viewState === 'redirecting' ? (
          /* CASE A: IMMEDIATE AUTHENTICATION SUCCESS */
          <CardContent className="p-8 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 animate-pulse">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-text-primary">
              Account Created Successfully!
            </h3>
            <p className="text-xs text-text-muted">
              Preparing your Academic Performance Cockpit...
            </p>
          </CardContent>
        ) : (
          /* NORMAL IDLE / SUBMITTING SIGNUP FORM */
          <>
            <CardHeader>
              <div className="space-y-1">
                <CardTitle className="text-xl">Create Student Account</CardTitle>
                <CardDescription className="text-xs">
                  Establish your private academic record. All study sessions remain strictly
                  isolated to your account.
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
                  {isExistingAccountError && (
                    <div className="pt-1 pl-6">
                      <Link
                        to={ROUTES.AUTH_LOGIN}
                        state={{ email: email.trim() }}
                        className="inline-flex items-center gap-1.5 text-primary hover:underline font-medium text-[11px]"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>Sign in with this email instead</span>
                      </Link>
                    </div>
                  )}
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

              <Divider label="or register with email" />

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <Input
                  id="signup-display-name"
                  type="text"
                  label="Student Display Name"
                  placeholder="e.g. Aspirant Alex"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  autoComplete="name"
                  maxLength={50}
                  required
                  disabled={isSubmitting || isGoogleSubmitting}
                  leftAddon={<User className="w-4 h-4" />}
                />

                <Input
                  id="signup-email"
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

                <Input
                  id="signup-password"
                  type="password"
                  label="Password"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting || isGoogleSubmitting}
                  leftAddon={<Lock className="w-4 h-4" />}
                  showPasswordToggle={true}
                />

                <Input
                  id="signup-confirm-password"
                  type="password"
                  label="Confirm Password"
                  placeholder="Re-type your password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting || isGoogleSubmitting}
                  leftAddon={<Lock className="w-4 h-4" />}
                  showPasswordToggle={true}
                />

                {/* Detected Timezone Indicator */}
                <div className="flex items-center justify-between px-3 py-2 rounded-md bg-surface-elevated/40 border border-border/50 text-[11px] text-text-muted">
                  <div className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-primary" />
                    <span>Detected Timezone:</span>
                  </div>
                  <span className="font-mono text-text-secondary font-medium">
                    {detectedTimezone}
                  </span>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  className="w-full mt-2"
                  isLoading={isSubmitting}
                  disabled={isSubmitting || isGoogleSubmitting}
                  leftIcon={<UserPlus className="w-4 h-4" />}
                >
                  Create Account
                </Button>
              </form>
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2 border-t border-border/80">
              <div className="flex items-center justify-between w-full text-xs">
                <span className="text-text-muted">Already registered?</span>
                <Link
                  to={ROUTES.AUTH_LOGIN}
                  className="text-primary hover:text-primary-hover hover:underline font-medium flex items-center gap-1"
                >
                  <span>Sign In</span>
                </Link>
              </div>
              <div className="w-full pt-1">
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
              </div>
            </CardFooter>
          </>
        )}
      </Card>
    </div>
  );
};

