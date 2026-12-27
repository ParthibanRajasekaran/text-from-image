import { createContext, useContext } from 'react';

/**
 * True below AppShell. The shell owns the one `main` landmark and the `#main-content` target of the
 * skip link, so a page layout renders a plain container there. Rendered on its own (in a test, or
 * outside the router) a layout still provides its own landmark.
 */
export const ShellContext = createContext(false);

export const useInShell = () => useContext(ShellContext);
