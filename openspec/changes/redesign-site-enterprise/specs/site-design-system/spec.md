# site-design-system Specification

## Purpose

Defines the tokens and shared components that every page of getrendercheck.com is built from, so that pages look like one product and cannot drift from it unnoticed.

## ADDED Requirements

### Requirement: Single type and spacing scale
The site SHALL define one type scale, one spacing scale and three radii as tokens, and shared components SHALL use only those tokens.

#### Scenario: Type scale defined
- **WHEN** the token file is read
- **THEN** it defines display, h1, h2, h3, body, small, eyebrow and code sizes with line heights and weights

#### Scenario: Radii limited
- **WHEN** the shared components are scanned for radius classes
- **THEN** only the three defined radii appear

#### Scenario: No arbitrary text sizes in pages
- **WHEN** the page files are scanned for arbitrary pixel or rem text sizes
- **THEN** none is found outside an explicit allow-list in the test

### Requirement: Colour tokens meet contrast
Every text and background token pair used for text SHALL meet 4.5 to 1 for normal text and 3 to 1 for large text, in light and dark themes. The signal colour SHALL be used for links, focus, primary actions, the active navigation marker and verdict chips only.

#### Scenario: Token pairs meet contrast
- **WHEN** the contrast of each documented text and background pair is computed from the tokens in both themes
- **THEN** every pair meets its threshold

#### Scenario: Pending text colour is dark enough
- **WHEN** the pending status colour is used for text
- **THEN** it meets 4.5 to 1 on its background

### Requirement: One code block component
All code and terminal output on the site SHALL be rendered by the shared `CodeBlock`. It SHALL provide an output variant, a visible cue when content scrolls sideways, a copy control with a 44 px target, and a stable accessible name. Pages SHALL NOT define their own code block.

#### Scenario: No local code blocks
- **WHEN** the page files are scanned for hand-built code block components
- **THEN** none is found

#### Scenario: Scroll cue present
- **WHEN** a code block is wider than its container
- **THEN** the block shows an edge fade and is keyboard focusable with an accessible name

#### Scenario: Copy control size
- **WHEN** the copy control of a code block is measured
- **THEN** it is at least 44 px high

### Requirement: Output colouring never decides a verdict
The output tokenizer SHALL colour only fixed vocabulary of the report formats and comment lines. It SHALL NOT read or colour text taken from image metadata, and its result SHALL NOT change any text.

#### Scenario: Verdict words coloured
- **WHEN** sample output containing an outcome or a headline is tokenized
- **THEN** that word is marked with its verdict class and the joined text equals the input

#### Scenario: Untrusted text left plain
- **WHEN** output contains a JSON-encoded untrusted metadata line
- **THEN** that line is left uncoloured

### Requirement: Shared page components
The site SHALL provide `PageHero`, `Card` and `RouteFallback`. The Provenance and Developers pages SHALL open with `PageHero`. The route fallback SHALL render inside the page layout with a minimum height, and SHALL be used by every lazy route.

#### Scenario: Hero on docs pages
- **WHEN** the Provenance and Developers pages are rendered
- **THEN** each opens with the hero containing an eyebrow, one level-one heading, a lead and at most two actions

#### Scenario: Fallback keeps layout
- **WHEN** a lazy route is pending
- **THEN** the fallback is rendered inside the layout container with a minimum height

#### Scenario: Version from the build
- **WHEN** a page shows a package version
- **THEN** the value comes from the build-time version module and equals the package version

### Requirement: Motion is limited
The site SHALL define three durations and one easing curve, SHALL NOT loop any animation, and SHALL make hero content visible at first paint.

#### Scenario: No looping animation
- **WHEN** the stylesheet and Tailwind config are scanned
- **THEN** no animation with infinite iteration is defined

#### Scenario: Reduced motion respected
- **WHEN** the reduced-motion preference is on
- **THEN** transitions and smooth scrolling are disabled

### Requirement: Architecture diagrams that show the real mechanism
The `/provenance` page SHALL contain three inline SVG diagrams: where metadata is lost along an image path, how the three surfaces share one reader and report, and how untrusted text is kept out of the summary. Each SHALL have a title, a description and a text alternative, work in both themes, and show only behaviour the tool has.

#### Scenario: Three diagrams present
- **WHEN** the Provenance page is rendered
- **THEN** it contains three SVG diagrams, each with a title, a description and a text alternative

#### Scenario: Diagrams state only real behaviour
- **WHEN** each diagram label is compared with the list of behaviours in the specs
- **THEN** every label names a reader, a diff, a surface, a sanitiser or a field that exists in the code

#### Scenario: Diagrams fit small screens
- **WHEN** the page is loaded at 375 px
- **THEN** the diagrams cause no horizontal page overflow and their text stays readable
