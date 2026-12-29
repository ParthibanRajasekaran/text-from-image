# d1 Visual identity and 3D hero: design consultation for getrendercheck.com

Status: read-only review. Nothing in the product repo was edited, committed or published. Prototype, screenshots and scripts live in `.../scratchpad/review/design/d1/`.

How to read the evidence tags: **[seen]** = I loaded it with Playwright at 1440 and 390 px on 2026-12-28 and read the screenshot (files in `d1/refs/`). **[read]** = from a fetched page or search result. **[known]** = from my prior knowledge of the site or technique, not re-verified today. Sizes and costs marked "est." are estimates, not measurements.

---------------------------------------------------------------------

## 0. The short answer

1. The site does not look like a side project because it lacks effects. It looks generic because of four craft gaps: system-font-only typography with no display voice, a cold-grey neutral palette with no material, flat uniform "window chrome" cards repeated everywhere, and a hero whose resting state contains dead space and an unlabelled blob (details in section 2).
2. Premium on this site should come first from type, a warmer neutral, a real elevation language (hairline plus contact shadow), consistent card grammar, and motion polish. About 80 percent of the perceived lift is there, at roughly zero bytes of JS.
3. One depth effect genuinely earns its place: a layered, scroll-scrubbed CSS 3D "exploded read" of a rendered screen (pixels, words read, verdict). It shows the real mechanism (OCR on pixels, then a text mismatch), costs a few KB, no WebGL, no third-party code, and degrades to a flat figure.
4. WebGL is not justified. three.js tree-shaken is still on the order of 100 KB gzip or more (est., see section 5), it adds a GPU context, battery cost and a CSP/worker surface, and nothing RenderCheck shows needs real lighting or geometry. It would contradict the "lightweight and private" promise for no information gain.
5. Recommended path: P0 identity pass (type, tokens, elevation, card grammar, hero resting state fix), P1 layered 3D read hero upgrade of the existing `ScanDemo`, P2 provenance "claim survives or is lost" strip, P3 same-document View Transitions on route change. Skip WebGL.

Important correction of the premise: the repo's `components/home/HeroStage.tsx` already contains a scroll-scrubbed 2D version of concept (a) (scan line, detection box, FAIL card driven by `useScroll`). The upgrade is therefore incremental, not greenfield.

---------------------------------------------------------------------

## 1. Reference study (20 sites screenshotted, plus technique sources)

Screenshots: `d1/refs/<name>-d.png` (1440), `-m.png` (390), `-d2.png` (scrolled 900 px). Contact sheets `d1/refs/sheet1.png`, `sheet2.png`, `sheet3.png`.

Caveat: several sites showed cookie banners in the capture, and Arc's site now shows a sunset notice pointing to Dia [seen], so it is a type/atmosphere reference only.

### 1.1 Developer and product flagships

| # | Site | What makes it feel premium (concrete) | Technique | Cost |
|---|---|---|---|---|
| 1 | Linear https://linear.app [seen][read] | Near-black (#08090a class) page, hero headline left-aligned at modest size, a real product UI screenshot with a hairline-bordered frame doing the selling. Restraint: one weight family, very low-contrast borders, supporting UI dimmed so the content wins. Linear's own write-up: "Don't compete for attention you haven't earned", warmer neutral grey "crisp, but less saturated", fewer separators, softened border contrast: https://linear.app/now/behind-the-latest-design-refresh . Community extraction lists 150 to 200 ms with a standard ease for micro-motion (unofficial). | CSS + inline SVG + image of product; gradient glows on dark | Tiny JS for hero; no WebGL. Dark-only hero is an a11y/contrast discipline cost (they maintain it). |
| 2 | Stripe https://stripe.com [seen][known] | Large animated colour-ribbon gradient behind a calm light page; huge type contrast (dark heading, tinted second sentence); hairline vertical column guides at the page edges; live ticker "Global GDP running on Stripe" as a small mono detail. Depth is the ribbon only; everything else is flat and quiet. | Custom minimal WebGL (the community-reverse-engineered "minigl" gradient, https://www.bram.us/2021/10/13/how-to-create-the-stripe-website-gradient-effect) | One canvas, small custom GL (no three.js). Real battery cost reported by developers [read]. The one place on this list where WebGL is a signature, not a requirement. |
| 3 | Vercel https://vercel.com [seen sheet3][known] | Black/white absolutism, Geist type, geometric triangle imagery with crisp lit edges, dense hairline grids. Craft is type and grid, not effects. | CSS, inline SVG, some canvas on specific pages | Light. Self-hosted font (Geist, OFL). |
| 4 | Raycast https://www.raycast.com [seen] | Hero is one lit material: diagonal red-black glass shards with grain, headline in tight white sans, a single dark-glass pill CTA, tiny mono "Install via Homebrew" line. Depth is lighting plus grain, not 3D geometry. | Pre-rendered image/video asset with CSS parallax (the shards are a rendered asset, not live GL) [known] | Image weight (hundreds of KB), no GPU loop. |
| 5 | Resend https://resend.com [seen] | Serif display headline ("Email for developers") on near-black, a dim 3D cube object at low opacity, generous empty space, one outlined CTA plus a "copy agent prompt" secondary. The serif/sans pairing is the instantly "not generic" signal. | Spline/three.js-style 3D object at very low contrast, CSS | Scene asset plus runtime; they keep the object quiet so it never fights text. |
| 6 | Framer https://www.framer.com [seen] | Dark canvas, product-in-hero with a glowing focus ring on the active input, type is tight and large. Motion is the product demo itself (typing, focus glow). | React + CSS, product UI as hero | Heavy JS bundle; Framer can afford it, we cannot. |
| 7 | Clerk https://clerk.com [seen] | Light page, centred two-line headline with a short grey support line, a real component card with soft shadow and rounded corners in the hero. Calm card elevation with a tinted ground. | CSS | Light. Note: it also uses a customer logo wall, which we must not copy. |
| 8 | Supabase https://supabase.com [seen] | Light page with a two-tone headline (black plus brand green), bento grid of hairline cells each containing a tiny live-looking visual (rows of data, an elephant outline, a globe wireframe). Each cell shows its own mechanism. | CSS + inline SVG + small illustrations | Light. This is the closest structural precedent for showing "real mechanism" per cell. |
| 9 | Cron https://cron.com [seen] | Oversized heavy headline "It's about time.", large product screenshot with phone overlay, orange as the only accent. Brand voice through scale. | Image + CSS | Light. |
| 10 | Pitch https://pitch.com [seen] | Saturated violet scene, giant bold headline, blurred card collage behind a floating prompt box with glow. The opposite of our restraint; it works because everything is one material. | CSS blur/gradient, layered images | Medium (images); big blur layers cost GPU on low-end phones. |
| 11 | Spline https://spline.design [seen] | Dark, text-first hero with a dimmed product frame at the bottom edge; the 3D is in the product, the marketing page itself is mostly type with a mask-faded app frame. | Spline runtime where used | Spline runtime is large (est. several hundred KB); we should not adopt. |

### 1.2 Craft-focused and hardware-as-brand

| # | Site | Takeaway | Technique | Cost |
|---|---|---|---|---|
| 12 | Rauno Freiberg https://rauno.me [seen][read] | Pale ground, huge paragraph type, a hard yellow disc following the cursor, inline highlighting of names, a one-line copy-to-clipboard email with "Copied" state, manifesto list "Make it fast ... Make it soulful". Premium here is voice, scale, and interaction detail. Also his "Devouring Details" work https://devouringdetails.com [known]. | CSS, tiny JS | Negligible. Pointer-follow needs a coarse-pointer and reduced-motion guard. |
| 13 | Teenage Engineering https://teenage.engineering [seen] | Black ground, a single lit product photograph at huge scale, mono pictogram navigation row. Material and photography do everything; zero decoration. | Photography, CSS | Image weight only. |
| 14 | Apple MacBook Pro https://www.apple.com/macbook-pro/ [seen][known] | The scroll-driven product pages: sticky stage, frame-by-frame or video scrubbing tied to scroll position, text that arrives in sync. Apple's headline type is large with tight tracking and a clearly smaller sub-line. | Sticky + scroll-scrubbed video/canvas sequences; CSS | Heavy media. The pattern (sticky stage scrubbed by scroll progress) is what we borrow, not the weight. |
| 15 | Arc https://arc.net [seen] | Handwritten signature field, serif display headline, a hand-drawn wavy page edge. Personality through one illustrated texture. Product now sunset (Dia). | CSS, assets | Light. |

### 1.3 Award sites, WebGL and transitions

| # | Site | Takeaway | Technique | Cost |
|---|---|---|---|---|
| 16 | Awwwards, Sites of the Day https://www.awwwards.com/websites/sites_of_the_day/ [seen]; SOTY 2025 tagged on "Lando Norris" by OFF+BRAND (search result, badge association not certain) [read]; Emotion Agency WebGL scene element https://www.awwwards.com/inspiration/webgl-scene-scroll-expirience-emotion-agency-1 [read] | The winners cluster around: one strong idea per scroll chapter, big type, WebGL used for one hero object, motion tied to scroll progress, sound/cursor detail. Jury criteria are design, usability, creativity, content; usability counts. | three.js / GSAP ScrollTrigger / Lenis smooth scroll | Typically 500 KB to several MB and a continuous GPU loop. Frequently poor a11y and reduced-motion. Not our budget. |
| 17 | CSS Design Awards https://www.cssdesignawards.com/ [seen] | Site of the Day on 2026-12-28 was "Arboresens" (French agency site): serif display set huge on a warm paper ground with a framed image. Scored UI 8.17, UX 8.12, Innovation 8.13 [seen]. Typography and a warm neutral, not 3D. | CSS-first | Low. Evidence that "CSS award" tier is craft not effects. |
| 18 | The FWA https://thefwa.com/ [seen] | Daily list led by "AETHER-126" (a WebGL synth rack) and a Romeo Ferrari racing game [seen]. FWA rewards experiences, not product pages. Useful as a ceiling, mostly irrelevant to a docs-led dev tool. | WebGL, three.js, game-like | Heavy. |
| 19 | basement.studio https://basement.studio [seen] | Full 3D room in WebGL with a humans/machine toggle. Pure studio showcase. | three.js / react-three-fiber [known] | Large, GPU continuous. Shows what we should not do on a CI tool page. |
| 20 | three.js https://threejs.org/ [seen]; r3f ecosystem; tree-shaking caveats https://discourse.threejs.org/t/what-is-the-state-of-tree-shaking/33168 [read] | Reality check on cost: core is hard to tree-shake (ShaderLib pulls all shaders); forum reports ~338 KB / 92 KB gzip core plus ~97 KB / 17 KB gzip shaders for a bundled minimal build (old numbers, directional). | three.js | At least ~100 KB gzip realistic floor (est.), plus GPU context. |

### 1.4 Platform techniques (read, not screenshotted as sites)

| Technique | Source | Facts | Implication for us |
|---|---|---|---|
| View Transitions API | https://developer.chrome.com/docs/web-platform/view-transitions [read] | Same-document: Chrome/Edge 111+, Firefox 144+, Safari 18+. Cross-document via `@view-transition { navigation: auto; }`: Chrome/Edge 126+, Firefox 162+, Safari 18.2+. | Site is a React SPA, so same-document `document.startViewTransition` fits router navigation, with a no-op fallback. Almost zero bytes. |
| Scroll-driven animations | https://scroll-driven-animations.style/ [read] | `animation-timeline: scroll()/view()`; runs off main thread when using CSS/WAAPI; polyfill exists; page tracks path to Baseline in Oct 2026. | Great progressive enhancement for the scrub. The prototype uses a 20-line rAF writer of a `--p` custom property for universal support; swap to `animation-timeline: view()` inside `@supports` for the final build. |
| Liquid-glass style light modelling | https://linear.app/blog/linear-liquid-glass [read, summary only] | Linear models a moving light source instead of a static highlight, and adds solid outlines under Increase Contrast. | Confirms: material realism plus accessibility fallback is the 2026 bar. We will take the idea at hairline scale only. |
| Additional listed but not screenshotted | Lusion https://lusion.co, Active Theory https://activetheory.net, Rive https://rive.app, Emil Kowalski https://emilkowal.ski (animation craft), paco https://paco.me | Not loaded (the capture run did not produce files for them). I list them as study targets, not evidence. | |

### 1.5 What the references agree on (the useful signal)

- Premium comes from one dominant material per page (paper, glass, matte black), a display typeface with character, large type contrast, and one hero object. It does not come from many effects.
- Every "3D" hero that is not a studio showcase keeps the object dim, singular, and subordinate to type. Resend and Spline's marketing page are the clearest cases.
- Product-as-hero beats illustration-as-hero in developer tools (Linear, Framer, Cron, Clerk, Supabase). Ours is already product-as-hero, so we lean in.
- Motion lives at 150 to 400 ms with strong ease-out; scroll-linked motion is scrubbed, not time-triggered, so it always feels physical.
- WebGL appears where the brand is the visual (Stripe ribbon, studio sites). It is absent from the docs-first brands.

---------------------------------------------------------------------

## 2. Audit of the current site

Captured live 2026-12-28: `d1/shots/` for `/`, `/provenance`, `/developers`, `/rendercheck`, `/changelog` at 1440 and 390 (light), plus dark for `/` and `/provenance`. The clone and live matched on the home hero.

### What already works (keep)
- Honest, specific copy; real command output as the hero proof; "Synthetic example" labelling. This is a differentiator no reference has.
- Disciplined tokens: 3 radii, 3 durations, one easing, WCAG-checked colours, dark mode, 44 px targets.
- The `/provenance` SVG diagrams show real mechanism (provenance read, diff, "may be lost" along a pipeline).

### What reads as generic or side-project, and why

1. **No typographic voice.** Everything is the OS system stack plus JetBrains Mono (`tailwind.config.js`, `index.css`). Headlines at 600 weight with -0.03em tracking look like every Tailwind/shadcn template, and they will render as Segoe or Roboto on Windows/Android, so the intended "Apple" look is not what most visitors get. A display face is the cheapest single upgrade available. [seen: hero H1 "Check what AI ships" at 1440]
2. **Cold, flat grey neutral with no material.** `--bg #F5F5F7` with white cards and `border-border` hairlines. Depth is explicitly "none" (`elevation-1..4: none`, `shadow-card: none`). The design rule is right about glows, but with zero elevation language every surface is the same plane, so nothing feels crafted. Linear's own write-up chooses a warmer neutral specifically for this reason [read].
3. **One card grammar everywhere.** Mac-style three-dot window chrome is used on the terminal, the screen demo and the provenance report [seen]. It is the most recognisable "AI landing page" cliché and it appears three times above the fold-ish area.
4. **The hero's resting state is weaker than its scrolled state.** In the screenshot (page at rest) the left card has a large empty band between the code snippet and the caption because the verdict is `opacity:0` but still takes space [seen, `home-d-light-c0.png`]. The mismatch is visible only after scrolling. The mock "Continue" button renders as an unlabelled dark blob [seen]. Right column is shorter than left so the two proofs do not align at the bottom. This is the first thing a visitor sees.
5. **Two proofs side by side compete.** Equal billing is in the spec, but there is no focal point or hierarchy between the screen and the report, so the eye has nowhere to land. The references each have one hero object.
6. **Repetitive section rhythm.** Centered eyebrow, centered H2, centered grey lead, then a 4-up card row, repeated (Pipelines, Proof, What you get) [seen on mobile montage]. Same vertical cadence and visual weight every time; no chapter has its own idea.
7. **Docs pages look like a template.** `/provenance`, `/developers`, `/rendercheck`: breadcrumb, eyebrow, H1, right-hand "On this page" card plus "Quick info" card [seen]. `/rendercheck` leads with a large black tool panel (`See what your users see`) in a style unlike the rest of the site (heavy black block, small low-contrast helper text), so it reads as pasted-in.
8. **Provenance hero is cramped.** H1 wraps to three lines at 1440 next to a clipped terminal card ("photo.png" cut off at its right edge) [seen]. The page's best asset, the diagram, starts a full screen below and is a flat black-on-white schematic at default stroke weight, not themed to a palette with materials.
9. **No page-to-page continuity.** Route change is a hard swap with a fallback skeleton; no shared element, no transition between "Provenance" in the header and the page. The site feels like separate documents.
10. **Dark mode is an inversion, not a design.** Same layout, near-black bg, cards one step lighter [seen]. Good contrast, no distinct dark material (e.g. no subtle top-edge highlight on cards, no dark-specific shadow).
11. **Mobile.** Spacing and stacking are clean, but the long vertical sequence (13,222 px page at 390) with identical card rows is monotonous, and the pinned/scrubbed demo has no mobile expression at all [seen mobile montage].
12. **Icon and brand mark.** The R-in-brackets mark is small and not used as a motif anywhere else; brand has no recurring graphic device. (The bounding-box corner brackets of the mark are a ready-made device: it is literally an OCR box. Use it.)

None of these needs WebGL to fix.

---------------------------------------------------------------------

## 3. Identity proposal: "Evidence paper"

Concept: RenderCheck is a measuring instrument that reads evidence and reports a verdict with stated limits. The visual language is a lab notebook crossed with a precise tool: warm paper, ink, hairline instruments, one blue "reading" signal, and red reserved for mismatch. Three recurring devices carry the identity: the **bracket corner** (from the logo; used as OCR box corner, focus corner and section marker), the **layer sheet** (a card with a hairline plus contact shadow, the unit of depth), and the **verdict chip** (mono, tinted, always paired with text).

### 3.1 Type

| Role | Proposal | Notes |
|---|---|---|
| Display + UI sans | **Geist Sans variable** (OFL), self-hosted, latin subset, `font-display: swap`, preload only the wght axis file | est. 30 to 45 KB woff2. Replaces the system stack so Windows/Android match macOS. Alternative with a distinct voice: **Instrument Serif** (OFL) for the hero H1 only (est. 20 to 30 KB), paired with Geist for everything else, as Resend does with a serif display. Pick one. Recommendation: Geist alone for P0 (safe), trial Instrument Serif on the home H1 in P1. |
| Mono | Keep **JetBrains Mono Variable** (already shipped, 40 KB latin woff2) | Mono is the "instrument" voice: eyebrows, labels, verdicts. |
| Fallback | Keep current system stack as the `font-family` fallback with `size-adjust` override on the `@font-face` fallback to avoid CLS | Required by the CLS < 0.1 rule. |

Budget: at most two preloaded font files on first paint (Geist wght, JetBrains Mono wght) which is already one more than today; check against the "declared fonts must be used" spec.

Scale (extends the existing token names; values in px/line height):

| Token | Size / LH | Weight | Tracking |
|---|---|---|---|
| display | 68 / 68 at >=1024, 44 / 46 at <640 | 600 | -0.045em |
| h1 | 44 / 48 | 600 | -0.035em |
| h2 | 30 / 36 | 600 | -0.025em |
| h3 | 20 / 28 | 600 | -0.01em |
| body | 16 / 26 | 400 | 0 |
| small | 14 / 22 | 400 | 0 |
| eyebrow (mono) | 12 / 16 | 500 | +0.08em, uppercase |
| code | 13 / 24 | 400 | 0 |

The existing scale is fine. The change is the face, display tracking pulled slightly tighter, and `text-wrap: balance` on headings (the repo already uses it in places). Minimum label size in any scene: 12 px (my prototype uses 10 to 11 px in the box labels; that must be raised to 12 in the real build).

### 3.2 Colour (light / dark), all checked

Contrast values below are computed (WCAG relative luminance) for the pairs I used in the prototype.

| Token | Light | Dark | Use |
|---|---|---|---|
| bg | #F6F5F2 (warm paper) | #0B0B0C | page |
| surface | #FFFFFF | #151517 | cards, sheets |
| sunk | #EFEDE8 | #101011 | inset areas, rendered-screen ground |
| text | #1C1B19 (15.8:1 on bg) | #F2F1EE | |
| muted | #5D5A54 (6.3:1 on bg, 6.9 on surface) | #A3A19B (7.6:1 on bg, 7.1 on surface) | secondary text |
| line | rgba(28,27,25,.12) | rgba(255,255,255,.12) | hairlines |
| line-strong | rgba(28,27,25,.22) | rgba(255,255,255,.24) | instrument outlines |
| signal | #1A4FD6 (6.2:1 on bg) | #8FB0FF (9.2:1) | links, focus, "reading" boxes, active nav. Unchanged role. |
| bad | #B42318 (6.6:1 on white) | #FF9A8F | mismatch verdict only |
| code-bg | #0F141B (always dark) | same | terminal, verdict card; `#FF9A8F` fail text 9.0:1 |

Change from today: the neutral moves from cool #F5F5F7 to warm #F6F5F2 (Linear's reason: "crisp, but less saturated" [read]), signal moves from hsl(221 83% 40%) to a slightly more saturated #1A4FD6 at similar contrast, and a dedicated `bad` token is split from `destructive`. The spec rule "signal colour only for links, focus, primary actions, active nav and verdict chips" must be extended to allow "reading boxes" (they are verdict-adjacent); this needs an openspec delta.

### 3.3 Radius, elevation, material

- Radius: keep exactly three: 8 control, 12 card, full. (Prototype uses 12 for sheets, 8 for inner, pill for CTA.)
- Elevation language (replaces `none`), three steps, all hairline-first:
  - `e0` flat: 0 0 0 1px line.
  - `e1` card: 0 1px 0 rgba(255,255,255,.7) inset, 0 0 0 1px line, 0 2px 6px rgba(28,27,25,.06).
  - `e2` sheet (floating layer): e1 plus 0 18px 40px -18px rgba(28,27,25,.28).
  - Dark: replace the white inset with rgba(255,255,255,.06) and use pure-black shadows at .8 alpha.
  - Rule: shadows are contact shadows (negative spread, low alpha), never glows. This keeps the existing "no glows" principle and still gives depth. The spec statement "depth comes from hairlines, not light" needs rewording to "hairlines first, contact shadow for floating layers only".
- Materials: paper (page), sheet (surface with e1/e2), instrument (code-bg, always dark). No glassmorphism, no blur backdrops (GPU and contrast cost).
- Replace three-dot window chrome with a mono file-tab label ("checkout.spec.ts") and the bracket corner device. Removes the cliché at no cost.

### 3.4 Motion

| Token | Value | Use |
|---|---|---|
| ease-out | cubic-bezier(.22, 1, .36, 1) (existing) | all enter/hover |
| ease-in-out | cubic-bezier(.65, 0, .35, 1) (new, one addition) | camera rotation scrub eases and View Transition cross-fades |
| d-fast | 120 ms | hover, press |
| d-base | 200 ms | state change, chip |
| d-slow | 400 ms | layer settle, route transition, reveal |
| scrub | scroll-linked, no duration | the exploded read, linear in progress with eased per-stage mapping |

Rules: never loop; everything non-essential disappears under `prefers-reduced-motion: reduce` (existing global rule already cuts durations to 0.01 ms, which will not stop scroll-scrubbed transforms driven by JS, so the scene must also branch in JS/CSS as the prototype does); only transform and opacity animate; hover lift max 1 px.

### 3.5 Layout and rhythm

- Break the repeating centred section pattern: alternate left-aligned chapters (eyebrow + H2 + short para on left, artefact on right) with full-bleed instrument strips. 12-col grid, 1120 container, 96 px section gap (unchanged).
- One focal artefact per chapter; the hero artefact is the layered read, the provenance report moves under it as a secondary "second proof" row rather than a twin card.

---------------------------------------------------------------------

## 4. Hero concepts

Common constraints for all three: no new origins (CSP `script-src 'self'`, `img-src 'self' data: blob:`, `font-src 'self'`), no libraries unless self-hosted, hero text content (H1, lead, two CTAs, both proofs' text) visible at first paint with no layout shift, `prefers-reduced-motion` shows the completed state statically, no-JS shows the completed state statically, copy limited to the two real mechanisms and always labelled synthetic where invented.

### Concept A: "The layered read" (recommended)

**What the visitor sees.** A rendered checkout screen sits flat. As they scroll, it lifts apart into three sheets with a slight camera tilt: Pixels (the screenshot as the user sees it), Words read (OCR boxes; a scan line sweeps down; the box around "succesful" turns red), Verdict (the `FAIL · text mismatch` card, expected vs read, rises above). The sheets then settle back flat into a single composite with the red box exactly over the typo. The stage caption tracks "1 Rendered screen / 2 Words read / 3 Verdict".

**Why it earns its place.** The product's core claim is "the DOM was right, the pixels were wrong". Separating pixels from reading from verdict in depth is the literal architecture (screenshot, OCR, assertion). A flat card cannot show that the box and verdict are different layers of evidence.

**Motion spec** (scroll progress p over a 320 svh section, sticky 100 svh stage; mobile 260 svh):
- 0.12 to 0.40 explode: camera `rotateX 0 to 52deg`, `rotateZ 0 to -14deg`, scale 1 to .88; layer Z offsets -90 px / 0 / +110 px. Mobile uses 38 / -8 deg.
- 0.42 to 0.72 scan: line travels 0 to 100% of the read sheet; the one wrong box fades in as it passes.
- 0.70 to 0.84 verdict: card fades from 0, translateY 18 to 0 px.
- 0.86 to 1.00 settle: Z offsets and camera return to 0, so all layers register exactly (this is essential; without it parallax misaligns the box and text, I saw it in the first prototype pass).
- Easing: progress mapping linear per stage, with an ease applied to the camera angles; transitions on the stage chips 200 ms ease-out.
- Total scroll distance about 2.2 viewport heights of pinned content.

**Technique.** HTML + CSS 3D transforms (`perspective`, `preserve-3d`, `translateZ`), driven by one custom property `--p` that a 20-line passive-scroll + rAF script writes. Final build: `@supports (animation-timeline: view())` uses native scroll-driven animations (compositor-friendly), JS writer remains the fallback. Alternatively keep framer-motion's `useScroll` (already in the repo, 31 KB `motion-vendor` chunk) so no new code path is added; the CSS-variable approach avoids React re-renders and is cheaper per frame.

**Added weight.** Prototype single file: 13.7 KB raw / 5.0 KB gzip including all CSS and JS; in the product est. +3 to 5 KB gzip net (CSS + markup for sheets), JS reuse of existing motion hook or +0.6 KB gzip. Zero new requests. No images.

**CPU/GPU.** Measured in the prototype (Chromium headless, 300 scripted scroll frames across the scene): 0 ms long tasks, CLS 0.0004. Each sheet becomes a compositor layer (3 layers). `will-change: transform` set only on the camera. No filters, no blur, no backdrop-filter. Expect fine on mid phones; verify with a throttled-CPU trace in CI (see tests).

**Fallbacks.**
- Reduced motion: scene is replaced by three flat stacked figures in reading order (screen, words read with the red box, verdict card), no pin, no transform. Verified in screenshots (`d1/proto-shots/d-rm.png`, `m-rm.png`).
- No JS: identical flat final state (`d-nojs.png`). The scene is progressive enhancement: the `live` class is added by script.
- Screen readers: the stage is one `role=group` with an accessible name; decorative layers `aria-hidden`; the verdict text exists once as real text. The same facts appear in the existing static assertion block below the scene, so nothing is only in the scene.
- Keyboard: nothing in the scene is focusable, so no trap; the CTAs remain above.

**Constraint check.** CSP: no change. Fonts: mono already self-hosted. CLS: the stage reserves its height (`aspect-ratio`, sticky container height fixed in CSS), measured 0.0004. Targets: the scene has no controls; CTAs 44 px. Contrast: all prototype label pairs computed >= 6.2:1 (box label white on #B42318 6.6:1). One `main`: unchanged. Copy: no em dashes, no "verified", labelled "Synthetic example", expected/read text identical to the current hero. No adoption claims.

**Risk: low to medium.** Medium items: pinned scroll (scroll-jacking feel on trackpads; mitigated because we do not hijack scroll, only use `position: sticky`), Safari 3D rendering quirks with `overflow:hidden` on preserve-3d ancestors (the sheet uses overflow hidden on the child, not the camera), and the real implementation must keep text sharp (3D-transformed text blurs on some GPUs unless settled flat, which our settle step solves at rest).

Prototype: `d1/proto/index.html` (see section 6).

### Concept B: "Survives, changed, lost" (provenance diff as a transition)

**What the visitor sees.** A small image tile labelled `photo.png` with a metadata strip underneath that carries one claim line (the real report headline `ai_claim_in_metadata`). Scroll or press a "resize" step: the tile is re-rendered smaller and re-encoded; the metadata strip either holds (headline survived), mutates (changed) or fades out (lost). Three states switch via real diff vocabulary: `survived`, `changed`, `lost`, matching the `provenance diff` headlines. The conclusion caption always keeps `conclusive: false` and the sentence "a missing claim is not evidence" visible.

**Why it earns its place.** The diff is the feature on `/provenance`; "metadata gets lost on resize/CDN" is exactly what the current diagram describes statically. A transition makes the loss felt in 3 seconds.

**Motion spec.** 3 steps, each 400 ms transform+opacity with ease-out, 600 ms hold; user-driven by a 3-segment control (44 px targets) or scrubbed by scroll in a short 120 svh sticky. The metadata strip transitions via `view-transition-name` shared element between states where supported, otherwise simple opacity.

**Technique.** HTML + CSS; optional same-document View Transition for the strip state change. The pixels are a static, self-hosted PNG/AVIF (est. 8 to 20 KB) or inline SVG. No canvas. If we show an actual resize, use a pre-rendered pair rather than client-side re-encoding.

**Added weight.** est. +2 to 4 KB gzip CSS/JS, +8 to 20 KB for an image pair. CPU/GPU negligible (two DOM states).

**Fallbacks.** Reduced motion: three states shown as a static three-column row. No JS: same static row. Never autoplays.

**Constraint check.** Honesty risk is the main one: the states must be real outputs of `provenance diff` for a documented fixture, regenerated by the same package test that regenerates the sample report (as the current spec does for the read sample). Do not invent diffs. Do not use any word implying authenticity. Do not show a pixel "AI detected" effect (the tool has no pixel classifier).

**Risk: medium** (content integrity and test plumbing, not technology).

### Concept C (own): "The instrument strip" (a persistent, tiny reading device, no 3D)

**What the visitor sees.** A thin mono readout fixed to the top of the page content (not a new landmark, inside the hero/section) that behaves like an instrument: it shows the last "reading" for the section in view (`outcome: ai_claim_in_metadata`, `conclusive: false`, `expected / read`), with bracket corners and a tick-mark scale. As sections scroll, the readout swaps with a 200 ms mono character-wipe. The page header's active item and the readout use the same bracket device.

**Why.** Brand continuity (device from the logo), a premium "measured" feeling at near-zero cost, and it ties each home section to a real output (the CI gate chapter shows an exit-code readout, the Schemas chapter shows a schema file name).

**Technique.** CSS + IntersectionObserver, plain DOM text (screen-reader readable via a polite live region only on user action, not on scroll, to avoid chatter).

**Cost.** est. +1 KB gzip. Negligible CPU. Reduced motion: no wipe, instant swap. No JS: the static section content stands alone.

**Constraint risk: medium.** Risk is clutter and a11y noise (a changing region announcing during scroll); keep it `aria-hidden` and duplicate nothing; do not claim anything not in the section. Visual payoff is smaller than A or B, but it is the cheapest brand-distinctive device.

### Rejected: WebGL hero (a three.js "scene" or Stripe-style gradient)

- Justification test: does it display a RenderCheck mechanism? No. Does it reduce time to understanding? No. Does it fit "lightweight and private"? It adds a GPU context, battery draw (developers report Stripe's own gradient as battery-heavy [read]), a >= ~100 KB gzip floor for three.js (est.), and extra a11y and reduced-motion branches.
- If the owner insists on one WebGL moment later, the only defensible one is a tiny custom fragment shader (Stripe-style, est. 3 to 6 KB, no three.js) as a very low-contrast ground behind the hero H1, paused on `visibilitychange`, static under reduced motion, never on mobile. I do not recommend it; it would be decoration, which the site's own spec warns against.

---------------------------------------------------------------------

## 5. Cost and risk comparison

| Option | Added gzip (est.) | New requests | GPU | Reduced motion / no JS | A11y risk | CSP impact | Value | Risk |
|---|---|---|---|---|---|---|---|---|
| P0 identity (type, palette, elevation, cards) | +35 to 50 KB font, ~0 JS | 1 font | none | n/a | low (contrast re-check) | none | high | low |
| A layered read (CSS 3D, scroll-scrubbed) | +3 to 6 KB | 0 | 3 compositor layers, no loop | flat static fallback | low-medium (labels at 12 px, text sharpness) | none | high | low to medium |
| B survive/changed/lost | +2 to 4 KB plus 8 to 20 KB image pair | 1 (image) | negligible | static row | low | none (img-src self) | high for `/provenance` | medium (content integrity) |
| C instrument strip | +1 KB | 0 | none | instant swap | medium (live region) | none | medium | medium |
| View Transitions between routes | +~1 KB | 0 | brief snapshot layers | not applied | low (must not block focus; honour reduced motion) | none | medium-high (feels like an app) | low |
| WebGL (three.js) | +100 KB or more | 1+ | continuous context | needs separate static render | medium-high | `worker-src`/wasm already allowed, no change needed, but surface grows | low | high |

---------------------------------------------------------------------

## 6. Prototype

Folder: `/private/tmp/claude-501/-Users-anushkaparthiban/ec2fae37-f4fa-4dd1-88fa-f423297bb847/scratchpad/review/design/d1/proto/`
- `index.html` (single file, 13.7 KB raw, 5.0 KB gzip, inline CSS and JS, no external requests) and `mono.woff2` (40 KB, the repo's own JetBrains Mono Variable latin file, copied locally).
- Query parameters for review: `?p=0..1` freezes progress, `?theme=dark`, `?rm=1` forces the reduced-motion layout. Without them it scrubs with scroll.
- Prototype uses the system sans (Geist is not in the repo; adopting it is P0).

Screenshots (`.../d1/proto-shots/`):
- Desktop light at progress 0, .30, .55, .80, 1: `d-light-0.png`, `d-light-30.png`, `d-light-55.png`, `d-light-80.png`, `d-light-100.png`; contact sheets `sheet-d.png`, `sheet-d3.png`.
- Desktop dark: `d-dark-55.png`, `d-dark-100.png`.
- Mobile 390: `m-light-{0,30,55,80,100}.png`, contact sheet `sheet-m.png`.
- Reduced motion: `d-rm.png`, `m-rm.png`. No JS: `d-nojs.png`. Side-by-side: `sheet-fallback.png`.

Measured in the prototype (headless Chromium, scripted 300-frame scroll through the scene): CLS 0.0004 (limit 0.1), 0 ms long tasks. Not measured: real GPU frame rate, Safari, low-end Android; those need a device pass.

Known prototype limitations to fix in the real build: box labels at 10 to 11 px (raise to 12), the intermediate frame at p about .8 shows the verdict card floating above the sheet at an angle (correct but busy; consider holding the camera tilt lower there), the "Words read" layer is a tinted sheet rather than a transparent overlay, and the screen content is a simplified checkout rather than the site's real `ScanDemo` markup.

---------------------------------------------------------------------

## 7. Recommended path (value versus risk)

1. **P0 Identity pass (high value, low risk), about 3 to 4 days.** Geist (or system fallback with size-adjust), warm neutral, elevation e0-e2, remove window-dot chrome in favour of file-tab label plus bracket corner, fix the hero resting state (reserve and fill the verdict area, label the button, align the two proofs), left-align alternate chapters, restyle dark mode as its own material. No effects.
2. **P1 Layered read (Concept A) replacing `ScanDemo` (high value, low to medium risk), about 3 days.** Reuse real copy; add native scroll-timeline progressive enhancement later.
3. **P2 Survives/changed/lost strip on `/provenance` (high value for that page, medium risk), about 2 to 3 days** including the regenerated fixture test.
4. **P3 Route View Transitions (medium-high value, low risk), about 1 day.** Same-document `startViewTransition` in the router; 200 ms cross-fade of main plus a shared-element header underline (`view-transition-name`) for the active nav marker; skip when `prefers-reduced-motion`.
5. **P4 Instrument strip (Concept C), optional.**
6. **Do not do:** WebGL hero, parallax backgrounds, cursor-follow discs, looping gradients, blur glass, smooth-scroll libraries.

Sequence logic: P0 first because it improves every page and is needed for A and B to look right; A second because the reference studies show one strong hero object is where premium reads.

---------------------------------------------------------------------

## 8. Implementation outline (for a staff engineer)

### Files to touch
- `index.css`: new tokens (`--bg`, `--surface`, `--sunk`, `--line`, `--line-strong`, `--bad`, elevation `--e1`, `--e2`, `--ease-inout`), `@font-face` for Geist with an adjusted fallback face, dark overrides, a `.sheet` utility, a reduced-motion block that also disables the scene (not only durations).
- `tailwind.config.js`: wire fontFamily (`sans`, `display`), `boxShadow` e1/e2 (replace the `none` placeholders; keep names that existing classes use), `colors.bad`, optional `ease-inout` timing function.
- `public/fonts/` (or Vite-imported assets): woff2 files; `index.html` `<link rel="preload" as="font" type="font/woff2" crossorigin>` for the Geist wght file, in addition to the mono preload on routes that have code.
- `components/home/HeroStage.tsx`: replace `ScanDemo` with `LayeredRead` (new file `components/home/LayeredRead.tsx` plus `layered-read.css` or a Tailwind layer block). Keep `samples` import for the provenance proof; keep text strings exactly as now ("Payment succesful", "Payment successful", "FAIL · text mismatch").
- `components/home/ScrollKit.tsx`: add `useSceneProgress(ref)` that writes `--p` (or reuse `useScroll` from framer-motion and `useMotionValueEvent` to set the CSS variable, avoiding React state).
- `router.tsx` and a new `src/lib/viewTransition.ts`: wrap navigation in `document.startViewTransition` when available and motion is allowed; name `main` and the nav underline.
- `components/layouts/*` (header): give the active-nav marker a `view-transition-name`.
- Docs pages (`pages/Provenance.tsx`, `pages/Developers.tsx`, `pages/RenderCheck.tsx`): swap `PageHero` visuals to the new tokens; restyle the `/rendercheck` tool panel to the sheet language.
- `components/provenance/ProvenanceDiagrams.tsx`: theme strokes/fills with the new tokens, add the "survived / changed / lost" strip (Concept B) as a fourth figure or inside figure one.
- `openspec/specs/site-design-system/spec.md`: change deltas (see below). `site-home-positioning`: no change in required content, only presentation; keep the "failing assertion directly after headline and CTAs" ordering.

### Spec deltas needed
- Colour tokens requirement: add `bad` and the "reading box" use of signal; keep contrast scenario.
- "Depth comes from hairlines, not light": reword to allow contact shadows on floating layers only.
- Motion requirement: add that scroll-linked scenes are allowed, must be static under reduced motion and without JS, must not hijack scroll, and must not loop.
- Fonts: allow the display face; "declared fonts used" scenario already enforces use.

### Tests to add (existing conventions: Vitest `src/test/*.spec.ts`, Playwright `e2e/`)
1. `src/test/designTokens.spec.ts`: extend contrast table with the new pairs, light and dark (muted/bg, signal/bg, bad/surface, label white-on-bad, code fail text); assert only three radii; assert elevation tokens present; assert no `animation-iteration-count: infinite`.
2. New `src/test/layeredRead.spec.tsx`: renders with `matchMedia(reduce)` true and asserts the flat layout (no `.live`/pin class), the verdict text present exactly once as text, boxes `aria-hidden`, the same strings as the home hero fixtures; renders with scene progress 0 and 1 and asserts `FAIL` text is always in the DOM.
3. Copy gate: run `npm run check:copy`; add the new strings to its scan; assert no em dash in `LayeredRead.tsx`.
4. `e2e/home-scene.spec.ts` (Playwright): at 1440 and 390, (a) CLS < 0.1 while scrolling the whole scene in 3 s steps (reuse site-quality scenario), (b) with `reducedMotion: 'reduce'` assert `getComputedStyle(cam).transform === 'none'` and the sticky stage is `position: static`, (c) with `javaScriptEnabled: false` the verdict is visible, (d) tab order unchanged and no focusable element inside the scene, (e) one `main`, (f) no horizontal overflow at 375 px, (g) request log contains only same-origin URLs, (h) screenshot snapshots at progress 0, .55, 1 using a `?p=` test hook or by setting `--p` directly.
5. `e2e/transitions.spec.ts`: with `startViewTransition` stubbed absent the navigation still completes; with reduced motion it is not called; focus lands on the main heading after navigation.
6. Perf budget test (existing build step or a new script): assert the home route JS gzip increase is under 8 KB over the committed baseline and total font bytes on first paint under 90 KB.
7. Provenance strip: package test that regenerates the `survived`/`changed`/`lost` fixtures from the CLI and fails if the site's JSON differs (same mechanism as the existing sample-report regeneration test).

### Rollout and verification
- Ship P0 and A behind no flag but in separate commits; screenshot diff both themes at 1440 and 390; Lighthouse and a CPU-4x-throttled trace of the scene; test on Safari (3D + sticky) and one low-end Android before merging A.
- Keep the previous `ScanDemo` for one release behind a single constant so a rollback is one line.

---------------------------------------------------------------------

## 9. Where premium comes from, and where an effect earns its place

| Source of premium | Evidence in references | Effect cost | Do it? |
|---|---|---|---|
| Typeface with character, tight display tracking | Resend (serif), Vercel (Geist), Rauno, CSSDA winner | ~40 KB | Yes, P0 |
| Warm neutral, one signal hue, real elevation | Linear refresh write-up, CSSDA winner, Clerk | 0 | Yes, P0 |
| One hero object, product as hero | Linear, Framer, Cron, Supabase, Resend | small | Yes (A) |
| Scroll-scrubbed sticky stage | Apple product pages | small with CSS | Yes (A), only because it shows pixels, reading and verdict as layers |
| Page transitions / shared element | Native app feel (View Transitions) | ~1 KB | Yes (P3) |
| WebGL object or gradient | Stripe, studios | 100 KB+ | No |
| Glass blur, glows, looping motion | Pitch, Raycast | GPU | No |

Honest note on limits of this study: I screenshotted 20 sites and read three write-ups; deep motion-curve specifics for Stripe, Apple and the award sites come from my prior knowledge and are marked [known] where used. The award-site conclusions rest on listing pages and one CSSDA entry seen today, not on a systematic review of winners.
