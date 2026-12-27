import { Suspense } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';

// Global shell
import { AppShell } from './components/shell/AppShell';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { RouteFallback } from './components/ui/RouteFallback';
import { lazyRoute } from './utils/lazyRoute';

// V3: Futuristic Hero UI (feature-gated) — now replaced by minimal-premium homepage
import { HomepageMinimalPremium } from './components/home/HomepageMinimalPremium';

// Lazy load feature pages for code splitting. lazyRoute (not React.lazy) so a prerendered page can be
// hydrated after its code is loaded, without the route fallback replacing it. See utils/lazyRoute.tsx.
// See pages/_structure.md for organization
const ImageToText = lazyRoute(() => import('./pages/ImageToText'));
const ImageToTextConverter = lazyRoute(() => import('./pages/ImageToTextConverter'));
const JpgToWord = lazyRoute(() => import('./pages/JpgToWord'));
const ImageToExcel = lazyRoute(() => import('./pages/ImageToExcel'));
const ExtractTextFromImage = lazyRoute(() => import('./pages/ExtractTextFromImage'));
const NotFound = lazyRoute(() => import('./pages/NotFound'));
const CopyTextFromImageGuide = lazyRoute(() => import('./pages/CopyTextFromImageGuide'));
const JpgToExcelGuide = lazyRoute(() => import('./pages/JpgToExcelGuide'));
const About = lazyRoute(() => import('./pages/About'));
const Contact = lazyRoute(() => import('./pages/Contact'));

// Legal and trust pages (served by the router so direct navigation works)
const PrivacyPolicy = lazyRoute(() => import('./pages/PrivacyPolicy'));
const Terms = lazyRoute(() => import('./pages/Terms'));
const Security = lazyRoute(() => import('./pages/Security'));

// Phase 5: Product pages
const VerificationDebtScore = lazyRoute(() => import('./pages/VerificationDebtScore'));
const RenderCheck = lazyRoute(() => import('./pages/RenderCheck'));
const Developers = lazyRoute(() => import('./pages/Developers'));
const Provenance = lazyRoute(() => import('./pages/Provenance'));
const Access = lazyRoute(() => import('./pages/Access'));
const CaseStudies = lazyRoute(() => import('./pages/CaseStudies'));

// Phase 5: X-Factor Loop (Labs)
const AIUIBugGallery = lazyRoute(() => import('./pages/AIUIBugGallery'));
const OcrChallengeLab = lazyRoute(() => import('./pages/OcrChallengeLab'));
const Labs = lazyRoute(() => import('./pages/Labs'));
const Changelog = lazyRoute(() => import('./pages/Changelog'));
const RedactImage = lazyRoute(() => import('./pages/RedactImage'));
const PlaywrightOcrTesting = lazyRoute(() => import('./pages/PlaywrightOcrTesting'));
const CypressOcrTesting = lazyRoute(() => import('./pages/CypressOcrTesting'));
const WhatIsVerificationDebt = lazyRoute(() => import('./pages/WhatIsVerificationDebt'));

// Route path constants - single source of truth for all route paths
export const ROUTES = {
  HOME: '/',
  IMAGE_TO_TEXT: '/image-to-text',
  IMAGE_TO_TEXT_CONVERTER: '/image-to-text-converter',
  JPG_TO_WORD: '/jpg-to-word',
  IMAGE_TO_EXCEL: '/image-to-excel',
  EXTRACT_TEXT_FROM_IMAGE: '/extract-text-from-image',
  COPY_TEXT_FROM_IMAGE: '/copy-text-from-image',
  JPG_TO_EXCEL: '/jpg-to-excel',
  ABOUT: '/about',
  CONTACT: '/contact',
  PRIVACY_POLICY: '/privacy-policy',
  TERMS: '/terms',
  SECURITY: '/security',
  VERIFY_DEBT_SCORE: '/verify-debt-score',
  RENDERCHECK: '/rendercheck',
  DEVELOPERS: '/developers',
  PROVENANCE: '/provenance',
  ACCESS: '/access',
  CASE_STUDIES: '/case-studies',
  LABS: '/labs',
  AI_UI_BUG_GALLERY: '/ai-ui-bug-gallery',
  OCR_CHALLENGE_LAB: '/ocr-challenge-lab',
  CHANGELOG: '/changelog',
  REDACT_IMAGE: '/redact-image',
  PLAYWRIGHT_OCR_TESTING: '/playwright-ocr-testing',
  CYPRESS_OCR_TESTING: '/cypress-ocr-testing',
  WHAT_IS_VERIFICATION_DEBT: '/what-is-verification-debt',
} as const;

/**
 * Routes that exist but are not listed in the sitemap: `/access` is a notice that points to the docs, and
 * `/case-studies` is hidden (noindex). scripts/build-sitemap.mjs reads this list from the source, so keep
 * it a plain array of string literals.
 */
export const NOT_IN_SITEMAP = ['/access', '/case-studies'] as const;

/** The lazy page of each route that has one. The home page is not lazy. */
const PAGE_BY_PATH: Record<string, { preload: () => Promise<void> }> = {
  [ROUTES.IMAGE_TO_TEXT]: ImageToText,
  [ROUTES.IMAGE_TO_TEXT_CONVERTER]: ImageToTextConverter,
  [ROUTES.JPG_TO_WORD]: JpgToWord,
  [ROUTES.IMAGE_TO_EXCEL]: ImageToExcel,
  [ROUTES.EXTRACT_TEXT_FROM_IMAGE]: ExtractTextFromImage,
  [ROUTES.COPY_TEXT_FROM_IMAGE]: CopyTextFromImageGuide,
  [ROUTES.JPG_TO_EXCEL]: JpgToExcelGuide,
  [ROUTES.ABOUT]: About,
  [ROUTES.CONTACT]: Contact,
  [ROUTES.PRIVACY_POLICY]: PrivacyPolicy,
  [ROUTES.TERMS]: Terms,
  [ROUTES.SECURITY]: Security,
  [ROUTES.VERIFY_DEBT_SCORE]: VerificationDebtScore,
  [ROUTES.RENDERCHECK]: RenderCheck,
  [ROUTES.DEVELOPERS]: Developers,
  [ROUTES.PROVENANCE]: Provenance,
  [ROUTES.ACCESS]: Access,
  [ROUTES.CASE_STUDIES]: CaseStudies,
  [ROUTES.LABS]: Labs,
  [ROUTES.AI_UI_BUG_GALLERY]: AIUIBugGallery,
  [ROUTES.OCR_CHALLENGE_LAB]: OcrChallengeLab,
  [ROUTES.CHANGELOG]: Changelog,
  [ROUTES.REDACT_IMAGE]: RedactImage,
  [ROUTES.PLAYWRIGHT_OCR_TESTING]: PlaywrightOcrTesting,
  [ROUTES.CYPRESS_OCR_TESTING]: CypressOcrTesting,
  [ROUTES.WHAT_IS_VERIFICATION_DEBT]: WhatIsVerificationDebt,
};

/**
 * Load the code of the page for a URL path, so index.tsx can hydrate a prerendered page without the
 * page suspending. An unknown path loads the not-found page. Never rejects: a failed load only means
 * the page loads on first render as before.
 */
export function preloadRouteForPath(pathname: string): Promise<void> {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const page = PAGE_BY_PATH[path] ?? (path === ROUTES.HOME ? undefined : NotFound);
  return page ? page.preload().catch(() => undefined) : Promise.resolve();
}

// Always use HomepageMinimalPremium as the home component (minimal-premium redesign)
const HomeComponent = HomepageMinimalPremium;

/**
 * App router with nested layout routes
 * - AppShell wraps all routes (provides global header, footer, main landmark)
 * - All child routes render within AppShell's main element
 * - No route paths have leading slash (relative routing within AppShell)
 */
export const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    element: <AppShell />,
    // Last-resort boundary: catches a failure in the shell itself.
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        // Pathless layout route. Its errorElement catches an uncaught error thrown by ANY
        // child route below, and keeps the AppShell (header and footer) on screen.
        errorElement: <RouteErrorBoundary />,
        children: [
      {
        index: true,
        element: <HomeComponent />,
      },
      {
        path: 'image-to-text',
        element: <ImageToText />,
      },
      {
        path: 'image-to-text-converter',
        element: <ImageToTextConverter />,
      },
      {
        path: 'jpg-to-word',
        element: <JpgToWord />,
      },
      {
        path: 'image-to-excel',
        element: <ImageToExcel />,
      },
      {
        path: 'extract-text-from-image',
        element: <ExtractTextFromImage />,
      },
      {
        path: 'copy-text-from-image',
        element: <CopyTextFromImageGuide />,
      },
      {
        path: 'jpg-to-excel',
        element: <JpgToExcelGuide />,
      },
      {
        path: 'about',
        element: <About />,
      },
      {
        path: 'contact',
        element: <Contact />,
      },
      {
        path: 'privacy-policy',
        element: <PrivacyPolicy />,
      },
      {
        path: 'terms',
        element: <Terms />,
      },
      {
        path: 'security',
        element: <Security />,
      },
      {
        path: 'verify-debt-score',
        element: <VerificationDebtScore />,
      },
      {
        path: 'rendercheck',
        element: <RenderCheck />,
      },
      {
        path: 'playwright-ocr-testing',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <PlaywrightOcrTesting />
          </Suspense>
        ),
      },
      {
        path: 'cypress-ocr-testing',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <CypressOcrTesting />
          </Suspense>
        ),
      },
      {
        path: 'what-is-verification-debt',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <WhatIsVerificationDebt />
          </Suspense>
        ),
      },
      {
        path: 'developers',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <Developers />
          </Suspense>
        ),
      },
      {
        path: 'provenance',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <Provenance />
          </Suspense>
        ),
      },
      {
        path: 'access',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <Access />
          </Suspense>
        ),
      },
      {
        path: 'case-studies',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <CaseStudies />
          </Suspense>
        ),
      },
      {
        path: 'labs',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <Labs />
          </Suspense>
        ),
      },
      {
        path: 'ai-ui-bug-gallery',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <AIUIBugGallery />
          </Suspense>
        ),
      },
      {
        path: 'ocr-challenge-lab',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <OcrChallengeLab />
          </Suspense>
        ),
      },
      {
        path: 'redact-image',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <RedactImage />
          </Suspense>
        ),
      },
      {
        path: 'changelog',
        element: (
          <Suspense fallback={<RouteFallback />}>
            <Changelog />
          </Suspense>
        ),
      },
      {
        path: '*',
        element: <NotFound />,
      },
        ],
      },
    ],
  },
]);

/**
 * Router wrapper component with Suspense boundary
 */
export function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}
