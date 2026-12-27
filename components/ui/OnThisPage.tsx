import React from 'react';
import { ScrollNav, type ScrollNavSection } from './ScrollNav';

/**
 * "On this page" for small screens: a collapsed disclosure near the top of the article. From lg up the
 * same links live in the sidebar (ScrollNav), so this one is hidden there.
 */
export function OnThisPage({ sections }: { sections: ScrollNavSection[] }) {
  return (
    <details data-on-this-page className="mb-8 rounded-card border border-border bg-surface lg:hidden">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 text-small font-medium text-foreground">On this page</summary>
      <div className="px-2 pb-2">
        <ScrollNav sections={sections} label="On this page (small screens)" showHeading={false} />
      </div>
    </details>
  );
}
