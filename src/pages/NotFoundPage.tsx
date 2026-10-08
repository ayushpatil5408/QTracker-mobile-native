import React from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import { Button } from '@/components/ui';
import { FileQuestion, ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <div className="w-16 h-16 rounded-2xl bg-surface-elevated border border-border flex items-center justify-center text-text-muted shadow-sm">
        <FileQuestion className="w-8 h-8" />
      </div>
      <div className="space-y-1 max-w-sm">
        <h1 className="text-xl font-bold text-text-primary tracking-tight">
          Page Not Found
        </h1>
        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
          The requested route is not recognized in the QTracker workspace navigation.
        </p>
      </div>
      <div className="pt-2">
        <Link to={ROUTES.DASHBOARD}>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
          >
            Return to Dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
};
