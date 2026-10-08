import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, IconButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Stat } from '@/components/ui/Stat';
import { Badge } from '@/components/ui/Badge';
import { Logo } from '@/components/ui/Logo';
import { KpiSkeleton, ChartSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorBoundary } from '@/components/feedback/ErrorBoundary';

describe('QTracker Core Reusable UI Components', () => {
  it('renders Logo vector identity with mark and wordmark', () => {
    render(<Logo size="md" showWordmark={true} showTagline={true} />);

    expect(screen.getByText('QTracker')).toBeInTheDocument();
    expect(screen.getByText('Academic Intelligence')).toBeInTheDocument();
  });

  it('renders Button with variants and triggers onClick', async () => {
    const handleClick = vi.fn();
    const user = userEvent.setup();

    render(
      <Button variant="primary" onClick={handleClick}>
        Log Session
      </Button>
    );

    const button = screen.getByRole('button', { name: /log session/i });
    expect(button).toBeInTheDocument();

    await user.click(button);
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('disables Button when isLoading or disabled is true', async () => {
    const handleClick = vi.fn();
    const user = userEvent.setup();

    render(
      <Button isLoading onClick={handleClick}>
        Saving
      </Button>
    );

    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    await user.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('renders IconButton with accessible aria-label', () => {
    render(
      <IconButton icon={<span>Icon</span>} ariaLabel="Close modal" variant="ghost" />
    );

    expect(screen.getByRole('button', { name: /close modal/i })).toBeInTheDocument();
  });

  it('renders Input with accessible label and error state', () => {
    render(
      <Input
        label="Study Duration"
        errorMessage="Duration must be positive"
        id="duration-input"
      />
    );

    const input = screen.getByLabelText(/study duration/i);
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/duration must be positive/i)).toBeInTheDocument();
  });

  it('renders Stat KPI card with value and trend', () => {
    render(
      <Stat
        label="Accuracy Rate"
        value="82.5%"
        subValue="Calculated from 120 attempts"
        trend={{ direction: 'up', label: '+4.2% vs baseline' }}
      />
    );

    expect(screen.getByText(/accuracy rate/i)).toBeInTheDocument();
    expect(screen.getByText('82.5%')).toBeInTheDocument();
    expect(screen.getByText('+4.2% vs baseline')).toBeInTheDocument();
  });

  it('renders Stat KPI card in empty state with awaiting session notice', () => {
    render(
      <Stat
        label="Study Time"
        value="0m"
        subValue="No study recorded today"
        isEmpty={true}
      />
    );

    expect(screen.getByText('Study Time')).toBeInTheDocument();
    expect(screen.getByText('0m')).toBeInTheDocument();
    expect(screen.getByText('Awaiting session records')).toBeInTheDocument();
  });

  it('renders Badge with custom variants', () => {
    render(<Badge variant="success">Active</Badge>);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('renders KpiSkeleton and ChartSkeleton with accessible roles', () => {
    const { container } = render(
      <div>
        <KpiSkeleton />
        <ChartSkeleton />
      </div>
    );

    const statuses = screen.getAllByRole('status');
    expect(statuses.length).toBeGreaterThanOrEqual(2);
    expect(container).toBeInTheDocument();
  });

  it('renders EmptyState with icon, description, and action button', () => {
    render(
      <EmptyState
        title="No Sessions Recorded"
        description="Your sessions will appear here."
        action={<button>Add Session</button>}
      />
    );

    expect(screen.getByText('No Sessions Recorded')).toBeInTheDocument();
    expect(screen.getByText('Your sessions will appear here.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add session/i })).toBeInTheDocument();
  });

  it('catches component errors in ErrorBoundary and renders safe user-facing message', () => {
    const ProblemComponent = () => {
      throw new Error('Secret internal failure');
    };

    // Suppress expected console.error during boundary catch test
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <ProblemComponent />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/application error/i)).toBeInTheDocument();
    expect(
      screen.getByText(/qtracker encountered an unexpected issue/i)
    ).toBeInTheDocument();
    // Verify internal error message is NOT leaked to users
    expect(screen.queryByText('Secret internal failure')).not.toBeInTheDocument();

    consoleSpy.mockRestore();
  });
});
