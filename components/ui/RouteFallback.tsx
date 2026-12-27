import React from 'react';

/**
 * RouteFallback: what shows while a lazy route's code loads. It sits inside the page layout (the same
 * container the pages use) and holds a full-height minimum, so the footer below it stays where the page
 * will put it instead of jumping up and down.
 */
export function RouteFallback() {
  return (
    <div data-route-fallback aria-busy="true" className="min-h-screen bg-background py-16 sm:py-20 lg:py-24">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-container">
          <p role="status" className="text-small text-muted-foreground">
            Loading
          </p>
        </div>
      </div>
    </div>
  );
}
