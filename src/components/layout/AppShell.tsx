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
      // Close any open modal/drawer first, ignoring overlays already in closing state
      const openDialog = document.querySelector<HTMLElement>(
        '[role="dialog"]:not([data-state="closed"]), [aria-modal="true"]:not([data-state="closed"])'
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
    <div className="h-[100dvh] w-full bg-canvas text-ink flex overflow-hidden selection:bg-signal/25 selection:text-ink">
      {/* Skip to main content link for keyboard & screen reader accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-signal focus:text-white focus:rounded-control focus:outline-none text-xs font-semibold"
      >
        Skip to main content
      </a>

      {/* Desktop Left Navigation Instrument Panel */}
      <Sidebar />

      {/* Main App Container */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <TopNav />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-8 max-w-[1440px] w-full mx-auto outline-none"
        >
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileNav />
    </div>
  );
};
