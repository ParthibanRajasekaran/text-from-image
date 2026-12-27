import React, { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useTheme } from '../../hooks/useTheme';
import { Header } from './Header';
import { Footer } from './Footer';
import { ShellContext } from './ShellContext';
import { RouteFallback } from '../ui/RouteFallback';

/**
 * AppShell: Global layout wrapper for all routes
 * Provides:
 * - Single sticky header with theme toggle
 * - Single <main> landmark (all nested routes render within it)
 * - Footer with links and legal
 * - Centralized theme management
 */
export function AppShell() {
  const { theme, toggleTheme } = useTheme();

  return (
    // One easing curve for the whole app, and animations stop for visitors who ask for reduced motion.
    <MotionConfig reducedMotion="user" transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      {/* Skip to main content link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
      >
        Skip to main content
      </a>

      {/* Global header */}
      <Header theme={theme} onToggleTheme={toggleTheme} />

      {/* Main content (flex-1 to push footer to bottom) */}
      <main
        id="main-content"
        className="flex-1"
        tabIndex={-1}
      >
        <ShellContext.Provider value={true}>
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </ShellContext.Provider>
      </main>

      {/* Global footer */}
      <Footer />
    </div>
    </MotionConfig>
  );
}
