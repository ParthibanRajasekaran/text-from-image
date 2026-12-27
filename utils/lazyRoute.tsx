import React, { type ComponentType } from 'react';

export interface LazyRoute<P extends object> {
  (props: P): React.ReactElement;
  /** Start loading the route's code. Resolves when it can render without suspending. */
  preload: () => Promise<void>;
}

/**
 * Like React.lazy, with two differences that matter for a prerendered site:
 *
 *  - `preload()` loads the code ahead of the first render. After it resolves the component renders at
 *    once and never suspends. index.tsx preloads the current route before it hydrates the prerendered
 *    page. With React.lazy the first render always suspends, React shows the route fallback in place
 *    of the whole prerendered page, the footer jumps up, and it jumps back when the code arrives.
 *  - A failed load is reported to the route error boundary and is not cached for long, so a later mount tries again.
 *
 * While the code is loading the component throws the load promise, which Suspense waits on.
 */
const FAILURE_MEMORY_MS = 3000;

export function lazyRoute<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): LazyRoute<P> {
  let loaded: ComponentType<P> | undefined;
  let pending: Promise<void> | undefined;
  let failure: { error: unknown; at: number } | undefined;

  const preload = (): Promise<void> => {
    if (!pending) {
      const attempt: Promise<void> = load().then(
        (mod) => {
          loaded = mod.default;
        },
        (error) => {
          if (pending === attempt) pending = undefined;
          failure = { error, at: Date.now() };
          throw error;
        },
      );
      pending = attempt;
    }
    return pending;
  };

  const Route = ((props: P) => {
    if (failure) {
      // Hand the load error to the route error boundary. React retries a failed render once at once, so the
      // error stays for a few seconds (no request loop), and a mount after that tries the load again.
      if (Date.now() - failure.at < FAILURE_MEMORY_MS) throw failure.error;
      failure = undefined;
    }
    if (!loaded) throw preload();
    const Loaded = loaded;
    return <Loaded {...props} />;
  }) as LazyRoute<P>;
  Route.preload = preload;
  return Route;
}
