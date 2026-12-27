// tailwind.config.js
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "./*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./hooks/**/*.{js,ts,jsx,tsx}",
    "./app/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Desktop screens that are tall as well as wide: the pinned home stages scale up here so they
      // do not sit in a mostly empty viewport. Added after the width screens so they win on conflict.
      screens: {
        tall: { raw: '(min-width: 1024px) and (min-height: 1000px)' },
        xtall: { raw: '(min-width: 1024px) and (min-height: 1200px)' },
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--bg))",
        foreground: "hsl(var(--text))",
        surface: "hsl(var(--surface))",
        'text-muted': "hsl(var(--text-muted))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
          text: "hsl(var(--destructive-text))",
        },
        // The one accent hue. Links, focus and verdict chips only.
        signal: {
          DEFAULT: "hsl(var(--signal))",
          foreground: "hsl(var(--signal-foreground))",
          tint: "hsl(var(--signal) / 0.1)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
          2: "hsl(var(--accent-2))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        status: {
          live: {
            DEFAULT: "hsl(var(--status-live))",
            bg: "hsl(var(--status-live) / 0.1)",
            border: "hsl(var(--status-live) / 0.3)",
          },
          beta: {
            DEFAULT: "hsl(var(--status-beta))",
            bg: "hsl(var(--status-beta) / 0.1)",
            border: "hsl(var(--status-beta) / 0.3)",
          },
          planned: {
            DEFAULT: "hsl(var(--status-planned))",
            bg: "hsl(var(--status-planned) / 0.1)",
            border: "hsl(var(--status-planned) / 0.3)",
          },
          "evidence-pending": {
            DEFAULT: "hsl(var(--status-evidence-pending))",
            text: "hsl(var(--status-evidence-pending-text))",
            bg: "hsl(var(--status-evidence-pending) / 0.1)",
            border: "hsl(var(--status-evidence-pending) / 0.3)",
          },
        },
        code: {
          bg: "hsl(var(--code-bg))",
          border: "hsl(var(--code-border))",
          text: "hsl(var(--code-text))",
          comment: "hsl(var(--code-comment))",
          prompt: "hsl(var(--code-prompt))",
          verdict: "hsl(var(--code-verdict))",
          good: "hsl(var(--code-good))",
          bad: "hsl(var(--code-bad))",
          change: "hsl(var(--code-change))",
          flag: "hsl(var(--code-flag))",
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'Helvetica Neue', 'system-ui', 'sans-serif'],
        display: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Display', 'Helvetica Neue', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono Variable', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      // Type scale: size, line height, weight and tracking in one name (text-h1, text-small, ...).
      // 56/60, 40/44, 28/34, 20/28, 16/26, 14/22, 12/16, 13/24.
      fontSize: {
        display: ['3.5rem', { lineHeight: '3.75rem', fontWeight: '600', letterSpacing: '-0.03em' }],
        h1: ['2.5rem', { lineHeight: '2.75rem', fontWeight: '600', letterSpacing: '-0.03em' }],
        h2: ['1.75rem', { lineHeight: '2.125rem', fontWeight: '600', letterSpacing: '-0.02em' }],
        h3: ['1.25rem', { lineHeight: '1.75rem', fontWeight: '600' }],
        body: ['1rem', { lineHeight: '1.625rem', fontWeight: '400' }],
        small: ['0.875rem', { lineHeight: '1.375rem', fontWeight: '400' }],
        eyebrow: ['0.75rem', { lineHeight: '1rem', fontWeight: '500', letterSpacing: '0.08em' }],
        code: ['0.8125rem', { lineHeight: '1.5rem', fontWeight: '400' }],
      },
      // Spacing steps 4, 8, 12, 16, 24, 32, 48, 64, 96 are Tailwind 1, 2, 3, 4, 6, 8, 12, 16, 24.
      spacing: {
        section: 'var(--space-section)',
      },
      maxWidth: {
        container: '1120px',
        prose: '68ch',
      },
      transitionDuration: {
        fast: 'var(--duration-fast)',
        base: 'var(--duration-base)',
        slow: 'var(--duration-slow)',
      },
      transitionTimingFunction: {
        DEFAULT: 'var(--ease)',
      },
      borderRadius: {
        // The three radii of the design system. The older steps below stay until every page has moved over.
        control: "var(--radius-control)",
        card: "var(--radius-card)",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xl: "calc(var(--radius) + 4px)",
        '2xl': "calc(var(--radius) + 8px)",
      },
      boxShadow: {
        'glow': '0 0 24px var(--glow-color), 0 0 48px var(--glow-color)',
        'glow-sm': '0 0 12px var(--glow-color)',
        'glow-lg': '0 0 40px var(--glow-color), 0 0 80px var(--glow-color)',
        // Depth comes from hairline borders, not shadows. Kept as names so existing classes still resolve.
        'elevation-1': 'none',
        'elevation-2': 'none',
        'elevation-3': 'none',
        'elevation-4': 'none',
        'card': 'none',
        'card-hover': 'none',
        'sm': 'none',
        'DEFAULT': 'none',
        'md': 'none',
        'lg': '0 1px 2px rgba(0, 0, 0, 0.04)',
        'xl': '0 1px 2px rgba(0, 0, 0, 0.04)',
        '2xl': '0 1px 2px rgba(0, 0, 0, 0.04)',
      },
      keyframes: {
        "slide-in": {
          "0%": { transform: "translateX(100%)", opacity: "0" },
          "100%": { transform: "translateX(0)", opacity: "1" },
        },
        "slide-up": {
          "0%": { transform: "translateY(100%)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "scale-in": {
          "0%": { opacity: "0", transform: "scale(0.95)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
      },
      animation: {
        "slide-in": "slide-in 0.4s cubic-bezier(0.23, 1, 0.320, 1)",
        "slide-up": "slide-up 0.4s cubic-bezier(0.23, 1, 0.320, 1)",
        "fade-up": "fade-up 0.5s cubic-bezier(0.23, 1, 0.320, 1)",
        "fade-in": "fade-in 0.4s ease-out",
        "scale-in": "scale-in 0.4s cubic-bezier(0.23, 1, 0.320, 1)",
      },
    },
  },
  darkMode: "class",
  plugins: [],
}
