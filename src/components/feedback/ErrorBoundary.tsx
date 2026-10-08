import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertOctagon, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // In production, send to structured telemetry/observability service without sensitive data
    if (import.meta.env.DEV) {
      console.error('QTracker Uncaught Application Error:', error, errorInfo);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public override render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div
          role="alert"
          className="min-h-screen flex items-center justify-center p-6 bg-background text-text-primary"
        >
          <div className="max-w-md w-full p-8 rounded-xl bg-surface border border-border shadow-lg text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-danger/10 border border-danger/20 text-danger flex items-center justify-center mx-auto">
              <AlertOctagon className="w-6 h-6 stroke-[1.75]" />
            </div>
            <h1 className="text-lg font-bold text-text-primary tracking-tight">
              Application Error
            </h1>
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              QTracker encountered an unexpected issue while rendering this interface.
              Your historical data and saved sessions remain secure.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <Button
                variant="primary"
                size="sm"
                onClick={this.handleReset}
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
              >
                Reload Application
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
