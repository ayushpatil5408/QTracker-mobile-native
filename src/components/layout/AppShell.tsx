import React, { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { ROUTES } from '@/lib/constants';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { MobileNav } from './MobileNav';

export const AppShell: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listenerPromise = CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      // Close any open modal/drawer first
      const openDialog = document.querySelector<HTMLElement>(
        '[role="dialog"], [aria-modal="true"]'
      );
      if (openDialog) {
        const closeBtn = openDialog.querySelector<HTMLElement>(
          '[aria-label*="Close" i], [data-close-overlay="true"]'
        );
        if (closeBtn) {
          closeBtn.click();
          return;
        }
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        return;
      }

      if (location.pathname !== ROUTES.DASHBOARD && canGoBack) {
        navigate(-1);
        return;
      }

      if (location.pathname !== ROUTES.DASHBOARD) {
        navigate(ROUTES.DASHBOARD, { replace: true });
        return;
      }

      void CapacitorApp.minimizeApp();
    });

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, [location.pathname, navigate]);

  return (
    <div className="min-h-screen bg-background text-text-primary flex selection:bg-primary/20 selection:text-primary">
      {/* Skip to main content link for keyboard & screen reader accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-md focus:shadow-lg focus:outline-none text-xs font-semibold"
      >
        Skip to main content
      </a>

      {/* Desktop Left Navigation Instrument Panel */}
      <Sidebar />

      {/* Main App Container */}
      <div className="flex-1 flex flex-col min-w-0 pb-[calc(4rem+env(safe-area-inset-bottom,0px))] md:pb-0">
        <TopNav />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto outline-none"
        >
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
};
