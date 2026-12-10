import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],

  // Compiles every hover: variant to @media (hover: hover), so touch never gets stuck hovers.
  future: { hoverOnlyWhenSupported: true },

  theme: {
    extend: {
      colors: {
        // New "Nothing Telemetry" tokens
        canvas: 'var(--canvas)',
        line: {
          DEFAULT: 'var(--line)',
          strong: 'var(--line-strong)',
        },
        ink: {
          DEFAULT: 'var(--text)',
          2: 'var(--text-2)',
          muted: 'var(--text-muted)',
          'muted-aa': 'var(--text-muted-aa)',
        },
        signal: {
          DEFAULT: 'var(--signal)',
          hover: 'var(--signal-hover)',
          subtle: 'var(--signal-subtle)',
          text: 'var(--signal-text)',
        },
        activity: {
          mcq: 'var(--activity-mcq)',
          video: 'var(--activity-video)',
          notes: 'var(--activity-notes)',
          revision: 'var(--activity-revision)',
        },
        data: {
          correct: 'var(--data-correct)',
          wrong: 'var(--data-wrong)',
          warn: 'var(--data-warn)',
          skipped: 'var(--data-skipped)',
        },

        // Existing token aliases (kept working for current components)
        background: 'var(--color-background)',
        surface: {
          DEFAULT: 'var(--color-surface)',
          1: 'var(--surface-1)',
          2: 'var(--surface-2)',
          hover: 'var(--surface-hover)',
          elevated: 'var(--color-surface-elevated)',
          muted: 'var(--color-surface-muted)',
          subtle: 'var(--color-surface-subtle)',
        },
        border: {
          DEFAULT: 'var(--color-border)',
          subtle: 'var(--color-border-subtle)',
          strong: 'var(--color-border-strong)',
        },
        text: {
          primary: 'var(--color-text-primary)',
          secondary: 'var(--color-text-secondary)',
          muted: 'var(--color-text-muted)',
          inverse: 'var(--color-text-inverse)',
        },
        primary: {
          DEFAULT: 'var(--color-primary)',
          hover: 'var(--color-primary-hover)',
          active: 'var(--color-primary-active)',
          subtle: 'var(--color-primary-subtle)',
          foreground: 'var(--color-primary-foreground)',
        },
        accent: {
          DEFAULT: 'var(--color-accent)',
          subtle: 'var(--color-accent-subtle)',
          foreground: 'var(--color-accent-foreground)',
        },
        success: {
          DEFAULT: 'var(--color-success)',
          subtle: 'var(--color-success-subtle)',
          foreground: 'var(--color-success-foreground)',
        },
        warning: {
          DEFAULT: 'var(--color-warning)',
          subtle: 'var(--color-warning-subtle)',
          foreground: 'var(--color-warning-foreground)',
        },
        danger: {
          DEFAULT: 'var(--color-danger)',
          subtle: 'var(--color-danger-subtle)',
          foreground: 'var(--color-danger-foreground)',
        },
        info: {
          DEFAULT: 'var(--color-info)',
          subtle: 'var(--color-info-subtle)',
          foreground: 'var(--color-info-foreground)',
        },
      },

      fontFamily: {
        sans: ['var(--font-body)'],
        heading: ['var(--font-body)'],
        mono: ['var(--font-mono)'],
        dot: ['var(--font-dot)'],
        numeric: ['var(--font-mono)'],
      },

      borderRadius: {
        none: '0px',
        card: 'var(--radius-card)',
        panel: 'var(--radius-panel)',
        xs: 'var(--radius-xs)',
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
        full: '9999px',
      },

      boxShadow: {
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
        inner: 'inset 0 1px 2px 0 rgb(0 0 0 / 0.15)',
      },

      transitionTimingFunction: {
        out: 'var(--ease-out)',
        'in-out': 'var(--ease-in-out)',
        drawer: 'var(--ease-drawer)',
        page: 'var(--ease-page)',
        standard: 'var(--motion-ease)',
      },

      transitionDuration: {
        press: 'var(--dur-press)',
        hover: 'var(--dur-hover)',
        tab: 'var(--dur-tab)',
        page: 'var(--dur-page)',
        fast: 'var(--motion-fast)',
        standard: 'var(--motion-standard)',
        slow: 'var(--motion-slow)',
      },

      maxWidth: { content: 'var(--content-max)' },
      minHeight: { tap: 'var(--tap-min)' },
      minWidth: { tap: 'var(--tap-min)' },
    },
  },
  plugins: [
    function ({
      addVariant,
    }: {
      addVariant: (name: string, definition: string) => void;
    }) {
      addVariant('pointer-coarse', '@media (pointer: coarse)');
    },
  ],
};

export default config;
