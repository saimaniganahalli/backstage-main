# ALOI Labs

Generated from the current project, including edits awaiting autosave. Return to the [theme index](../themes.md). Install the selected fonts and icons using the setup below; assets are acquired separately from their official sources.

## Font and icon setup

Follow [asset installation](../assets.md) when implementing this theme. Download and configure the selected free assets from their official sources; no font files or icon artwork are bundled. Weights below are the authored requests: load matching static faces or a variable range and report any unavailable weight. Register the exact family aliases below, or map the role tokens to the loader’s actual family.

| Selected font | Roles | Weights | Family stack | Setup |
| --- | --- | --- | --- | --- |
| <code>Geist</code> (free) | display | 500, 600 | <code>"Geist", sans-serif</code> | Download and load [Geist](https://fonts.google.com/specimen/Geist) in the app. |
| <code>Geist</code> (free) | body | 500, 600 | <code>"Sidebar Geist", sans-serif</code> | Download and load [Geist](https://vercel.com/font) in the app. |
| <code>Geist Mono</code> (free) | data | 500, 600 | <code>"Sidebar Geist Mono", monospace</code> | Download and load [Geist Mono](https://vercel.com/font) in the app. |

### Icons

Selected: [Lucide](https://lucide.dev/guide/react/getting-started), outlined. Install and wire the selected free pack (React: <code>lucide-react</code>); reuse it if already installed. Use the official adapter for other frameworks.

Preserve icon size, color, weight, style, and accessible names. Match the selected style only where the pack supports it; Lucide’s official pack supplies outlines, so report a filled-style gap rather than claiming exact filled artwork. Keep existing package versions and add only missing packages using the receiving project’s package manager.

## Foundations

These foundations describe the captured theme resolved by the bundled GraphicalProvider. The name below is document.theme.name, an internal style identity used by the components; displayName is the project’s visible name. Preserve it and the provider’s resolved --theme-name even when they differ from each other or from the project’s display name. Use document.name for visible labels.

```json
{
  "name": "Atlas",
  "text": {
    "l": {
      "size": 21,
      "lineHeight": 28
    },
    "m": {
      "size": 14,
      "lineHeight": 21
    },
    "s": {
      "size": 12,
      "lineHeight": 18
    },
    "xl": {
      "size": 32,
      "lineHeight": 35
    },
    "xs": {
      "size": 11,
      "lineHeight": 14
    },
    "xxl": {
      "size": 42,
      "lineHeight": 46
    },
    "xxs": {
      "size": 9,
      "lineHeight": 12
    }
  },
  "fonts": {
    "body": {
      "family": "\"Sidebar Geist\", sans-serif",
      "weights": {
        "heavy": 600,
        "medium": 600,
        "regular": 500
      }
    },
    "data": {
      "family": "\"Sidebar Geist Mono\", monospace",
      "weights": {
        "heavy": 600,
        "medium": 600,
        "regular": 500
      }
    },
    "display": {
      "family": "\"Geist\", sans-serif",
      "weights": {
        "heavy": 600,
        "medium": 600,
        "regular": 500
      }
    }
  },
  "border": {
    "l": 0,
    "m": 0,
    "s": 0,
    "none": 0
  },
  "radius": {
    "l": 19,
    "m": 15,
    "s": 11,
    "xl": 28,
    "xs": 4,
    "full": 9999,
    "zero": 0
  },
  "shadows": {
    "l": {
      "x": 0,
      "y": 16,
      "blur": 48,
      "color": {
        "dark": "neutral-1",
        "light": "neutral-10"
      },
      "spread": 0,
      "opacity": 0
    },
    "m": {
      "x": 0,
      "y": 8,
      "blur": 24,
      "color": {
        "dark": "neutral-1",
        "light": "neutral-10"
      },
      "spread": 0,
      "opacity": 12
    },
    "s": {
      "x": 0,
      "y": 2,
      "blur": 4,
      "color": {
        "dark": "neutral-1",
        "light": "neutral-10"
      },
      "spread": 0,
      "opacity": 0
    }
  },
  "spacing": {
    "l": 17,
    "m": 11,
    "s": 8,
    "xl": 22,
    "xs": 6,
    "xxl": 34,
    "xxs": 3,
    "zero": 0
  },
  "animation": {
    "large": {
      "easing": [
        0.22,
        1,
        0.36,
        1
      ],
      "duration": 360
    },
    "easing": [
      0.16,
      1,
      0.3,
      1
    ],
    "duration": 200,
    "popupScale": 0.96,
    "pressDistance": 1
  },
  "iconStyle": "outlined",
  "iconFamily": "Lucide",
  "iconWeight": 300,
  "neutralTone": "warm",
  "buttonRadius": "s",
  "colorEmphasis": 84.3505859375,
  "letterSpacing": {
    "l": 0.01,
    "m": 0,
    "s": -0.01,
    "xl": 0.02,
    "xs": -0.02
  },
  "primaryForeground": {
    "dark": "neutral-2",
    "light": "neutral-2"
  },
  "adjustmentBaseline": {
    "text": {
      "l": {
        "size": 21.055,
        "lineHeight": 28.074
      },
      "m": {
        "size": 14.037,
        "lineHeight": 21.055
      },
      "s": {
        "size": 12.282,
        "lineHeight": 17.546
      },
      "xl": {
        "size": 31.583,
        "lineHeight": 35.092
      },
      "xs": {
        "size": 10.528,
        "lineHeight": 14.037
      },
      "xxl": {
        "size": 42.11,
        "lineHeight": 45.62
      },
      "xxs": {
        "size": 8.773,
        "lineHeight": 12.282
      }
    },
    "textM": 14.037,
    "spacing": {
      "l": 16.75,
      "m": 11.166,
      "s": 8.375,
      "xl": 22.334,
      "xs": 5.584,
      "xxl": 33.5,
      "xxs": 2.792,
      "zero": 0
    },
    "version": 1,
    "character": {
      "border": {
        "l": 0,
        "m": 0,
        "s": 0,
        "none": 0
      },
      "radius": {
        "l": 19.21,
        "m": 14.75,
        "s": 10.75,
        "xl": 27.66,
        "xs": 4,
        "full": 9999,
        "zero": 0
      },
      "profile": "atlas",
      "weights": {
        "body": {
          "heavy": 600,
          "medium": 600,
          "regular": 500
        },
        "data": {
          "heavy": 600,
          "medium": 600,
          "regular": 500
        },
        "display": {
          "heavy": 600,
          "medium": 600,
          "regular": 500
        }
      },
      "buttonRadius": "s",
      "colorEmphasis": 84.3505859375
    }
  },
  "primaryActionColor": "neutral-10",
  "displayName": "ALOI Labs"
}
```

## light CSS variables

GraphicalProvider already defines these variables for this mode and carries them into portalled components. Use this table to verify the integration. Preserve its internal --theme-name value; do not rename it to match the project title. Keep application styles linked to these variables.

| Variable | Value |
| --- | --- |
| `--theme-name` | Felt |
| `--theme-icon-family` | Lucide |
| `--theme-icon-style` | outlined |
| `--theme-hugeicons-variant` | stroke-standard |
| `--theme-icon-weight` | 300 |
| `--theme-icon-stroke-width` | 1.5 |
| `--theme-icon-thin-display` | none |
| `--theme-icon-light-display` | inline |
| `--theme-icon-regular-display` | none |
| `--theme-icon-bold-display` | none |
| `--toolbar-divider-bleed` | 0 |
| `--focus-ring-outline` | initial |
| `--icon-stroke-width` | var(--theme-icon-stroke-width, 2.5) |
| `--icon-light-display` | var(--theme-icon-light-display, none) |
| `--icon-regular-display` | var(--theme-icon-regular-display, none) |
| `--icon-bold-display` | var(--theme-icon-bold-display, inline) |
| `--motion-duration` | 200ms |
| `--motion-easing` | cubic-bezier(0.16, 1, 0.3, 1) |
| `--motion-type` | easing |
| `--motion-visual-duration` | 0.2 |
| `--motion-bounce` | 0.2 |
| `--motion-enabled` | 1 |
| `--motion-small-iterations` | infinite |
| `--motion-large-duration` | 360ms |
| `--motion-large-easing` | cubic-bezier(0.22, 1, 0.36, 1) |
| `--motion-large-type` | easing |
| `--motion-large-visual-duration` | 0.36 |
| `--motion-large-bounce` | 0.2 |
| `--motion-large-iterations` | infinite |
| `--motion-popup-scale` | 0.96 |
| `--motion-press-distance` | 1px |
| `--option-badge-background` | #e82cf2 |
| `--option-badge-foreground` | #fcfbfa |
| `--navigation-active-foreground` | #fcfbfa |
| `--emphasis-chart-fill` | #e82cf233 |
| `--emphasis-balance-background` | #abff5a |
| `--emphasis-rewards-background` | #f5f4f1 |
| `--emphasis-icon-background` | #f5f4f1 |
| `--emphasis-icon-foreground` | #000000 |
| `--emphasis-type-background` | #f5f4f1 |
| `--emphasis-type-foreground` | #000000 |
| `--navigation-active-background` | #e82cf2 |
| `--surface-raised-image` | none |
| `--surface-raised-shadow` | 0 0 0 0 transparent |
| `--surface-recessed-image` | none |
| `--surface-recessed-shadow` | 0 0 0 0 transparent |
| `--space-zero` | 0px |
| `--space-xxs` | 3px |
| `--space-xs` | 6px |
| `--space-s` | 8px |
| `--space-m` | 11px |
| `--space-l` | 17px |
| `--space-xl` | 22px |
| `--space-xxl` | 34px |
| `--tracking-xs` | -0.02em |
| `--tracking-s` | -0.01em |
| `--tracking-m` | 0em |
| `--tracking-l` | 0.01em |
| `--tracking-xl` | 0.02em |
| `--size-xxs` | 9px |
| `--line-xxs` | 12px |
| `--letter-spacing-xxs` | 0.02em |
| `--display-size-xxs` | 9px |
| `--display-line-xxs` | 12px |
| `--display-letter-spacing-xxs` | 0.02em |
| `--size-xs` | 11px |
| `--line-xs` | 14px |
| `--letter-spacing-xs` | 0.01em |
| `--display-size-xs` | 11px |
| `--display-line-xs` | 14px |
| `--display-letter-spacing-xs` | 0.01em |
| `--size-s` | 12px |
| `--line-s` | 18px |
| `--letter-spacing-s` | 0.01em |
| `--display-size-s` | 12px |
| `--display-line-s` | 18px |
| `--display-letter-spacing-s` | 0.01em |
| `--size-m` | 14px |
| `--line-m` | 21px |
| `--letter-spacing-m` | 0em |
| `--display-size-m` | 14px |
| `--display-line-m` | 21px |
| `--display-letter-spacing-m` | 0em |
| `--size-l` | 21px |
| `--line-l` | 28px |
| `--letter-spacing-l` | -0.01em |
| `--display-size-l` | 21px |
| `--display-line-l` | 28px |
| `--display-letter-spacing-l` | -0.01em |
| `--size-xl` | 32px |
| `--line-xl` | 35px |
| `--letter-spacing-xl` | -0.01em |
| `--display-size-xl` | 32px |
| `--display-line-xl` | 35px |
| `--display-letter-spacing-xl` | -0.01em |
| `--size-xxl` | 42px |
| `--line-xxl` | 46px |
| `--letter-spacing-xxl` | -0.02em |
| `--display-size-xxl` | 42px |
| `--display-line-xxl` | 46px |
| `--display-letter-spacing-xxl` | -0.02em |
| `--radius-zero` | 0px |
| `--radius-xs` | 4px |
| `--radius-s` | 11px |
| `--radius-m` | 15px |
| `--radius-l` | 19px |
| `--radius-xl` | 28px |
| `--radius-full` | 9999px |
| `--border-none` | 0px |
| `--border-s` | 0px |
| `--border-m` | 0px |
| `--border-l` | 0px |
| `--border-default-color` | #eae7e133 |
| `--border-shadow-none` | 0 0 0 0 transparent |
| `--border-shadow-s` | 0 0 0 0 transparent |
| `--border-shadow-m` | 0 0 0 0 transparent |
| `--border-shadow-l` | 0 0 0 0 transparent |
| `--font-body` | "Sidebar Geist", sans-serif |
| `--weight-body-regular` | 500 |
| `--weight-body-medium` | 600 |
| `--weight-body-heavy` | 600 |
| `--font-display` | "Geist", sans-serif |
| `--weight-display-regular` | 500 |
| `--weight-display-medium` | 600 |
| `--weight-display-heavy` | 600 |
| `--font-data` | "Sidebar Geist Mono", monospace |
| `--weight-data-regular` | 500 |
| `--weight-data-medium` | 600 |
| `--weight-data-heavy` | 600 |
| `--color-none` | transparent |
| `--color-1` | #e82cf2 |
| `--color-1-translucent` | #e82cf266 |
| `--color-1-transparent` | #e82cf233 |
| `--color-2` | #5100c0 |
| `--color-2-translucent` | #5100c066 |
| `--color-2-transparent` | #5100c033 |
| `--color-3` | #e9d5ff |
| `--color-3-translucent` | #e9d5ff66 |
| `--color-3-transparent` | #e9d5ff33 |
| `--color-4` | #abff5a |
| `--color-4-translucent` | #abff5a66 |
| `--color-4-transparent` | #abff5a33 |
| `--neutral-1` | #ffffff |
| `--neutral-1-translucent` | #ffffff66 |
| `--neutral-1-transparent` | #ffffff33 |
| `--neutral-2` | #fcfbfa |
| `--neutral-2-translucent` | #fcfbfa66 |
| `--neutral-2-transparent` | #fcfbfa33 |
| `--neutral-3` | #f5f4f1 |
| `--neutral-3-translucent` | #f5f4f166 |
| `--neutral-3-transparent` | #f5f4f133 |
| `--neutral-4` | #eae7e1 |
| `--neutral-4-translucent` | #eae7e166 |
| `--neutral-4-transparent` | #eae7e133 |
| `--neutral-5` | #d3cdc0 |
| `--neutral-5-translucent` | #d3cdc066 |
| `--neutral-5-transparent` | #d3cdc033 |
| `--neutral-6` | #a6a195 |
| `--neutral-6-translucent` | #a6a19566 |
| `--neutral-6-transparent` | #a6a19533 |
| `--neutral-7` | #827d71 |
| `--neutral-7-translucent` | #827d7166 |
| `--neutral-7-transparent` | #827d7133 |
| `--neutral-8` | #5a554a |
| `--neutral-8-translucent` | #5a554a66 |
| `--neutral-8-transparent` | #5a554a33 |
| `--neutral-9` | #383329 |
| `--neutral-9-translucent` | #38332966 |
| `--neutral-9-transparent` | #38332933 |
| `--neutral-10` | #000000 |
| `--neutral-10-translucent` | #00000066 |
| `--neutral-10-transparent` | #00000033 |
| `--success` | oklch(0.58 0.1182 167.48) |
| `--success-translucent` | oklch(0.58 0.1182 167.48 / 0.4) |
| `--success-transparent` | oklch(0.58 0.1182 167.48 / 0.2) |
| `--warning` | #ffea00 |
| `--warning-translucent` | #ffea0066 |
| `--warning-transparent` | #ffea0033 |
| `--error` | #fc032d |
| `--error-translucent` | #fc032d66 |
| `--error-transparent` | #fc032d33 |
| `--on-color-1` | #fcfbfa |
| `--on-color-2` | #ffffff |
| `--on-color-3` | #000000 |
| `--on-color-4` | #000000 |
| `--on-success` | #000000 |
| `--on-warning` | #000000 |
| `--on-error` | #000000 |
| `--on-neutral-1` | #000000 |
| `--on-neutral-2` | #000000 |
| `--on-neutral-3` | #000000 |
| `--on-neutral-4` | #000000 |
| `--on-neutral-5` | #000000 |
| `--on-neutral-6` | #000000 |
| `--on-neutral-7` | #000000 |
| `--on-neutral-8` | #ffffff |
| `--on-neutral-9` | #ffffff |
| `--on-neutral-10` | #ffffff |
| `--shadow-none` | none |
| `--shadow-s` | 0px 2px 4px 0px #00000000 |
| `--shadow-m` | 0px 2px 6px 0px #0000000d, 0px 8px 24px 0px #00000013 |
| `--shadow-l` | 0px 16px 48px 0px #00000000 |
| `--cte-canvas` | #ffffff |
| `--cte-surface` | #fcfbfa |
| `--cte-surface-muted` | #f5f4f1 |
| `--cte-text` | #000000 |
| `--cte-text-muted` | #827d71 |
| `--cte-border` | #eae7e133 |
| `--cte-accent` | #e82cf2 |
| `--cte-accent-text` | #fcfbfa |
| `--cte-danger` | #fc032d |
| `--cte-focus` | #e82cf2 |
| `--cte-font` | "Sidebar Geist", sans-serif |
| `--cte-font-size` | 12px |
| `--cte-font-weight` | 500 |
| `--cte-line-height` | 18px |
| `--cte-letter-spacing` | 0.01em |
| `--cte-detail-font-size` | 11px |
| `--cte-detail-line-height` | 14px |
| `--cte-detail-letter-spacing` | 0.01em |

## dark CSS variables

GraphicalProvider already defines these variables for this mode and carries them into portalled components. Use this table to verify the integration. Preserve its internal --theme-name value; do not rename it to match the project title. Keep application styles linked to these variables.

| Variable | Value |
| --- | --- |
| `--theme-name` | Felt |
| `--theme-icon-family` | Lucide |
| `--theme-icon-style` | outlined |
| `--theme-hugeicons-variant` | stroke-standard |
| `--theme-icon-weight` | 300 |
| `--theme-icon-stroke-width` | 1.5 |
| `--theme-icon-thin-display` | none |
| `--theme-icon-light-display` | inline |
| `--theme-icon-regular-display` | none |
| `--theme-icon-bold-display` | none |
| `--toolbar-divider-bleed` | 0 |
| `--focus-ring-outline` | initial |
| `--icon-stroke-width` | var(--theme-icon-stroke-width, 2.5) |
| `--icon-light-display` | var(--theme-icon-light-display, none) |
| `--icon-regular-display` | var(--theme-icon-regular-display, none) |
| `--icon-bold-display` | var(--theme-icon-bold-display, inline) |
| `--motion-duration` | 200ms |
| `--motion-easing` | cubic-bezier(0.16, 1, 0.3, 1) |
| `--motion-type` | easing |
| `--motion-visual-duration` | 0.2 |
| `--motion-bounce` | 0.2 |
| `--motion-enabled` | 1 |
| `--motion-small-iterations` | infinite |
| `--motion-large-duration` | 360ms |
| `--motion-large-easing` | cubic-bezier(0.22, 1, 0.36, 1) |
| `--motion-large-type` | easing |
| `--motion-large-visual-duration` | 0.36 |
| `--motion-large-bounce` | 0.2 |
| `--motion-large-iterations` | infinite |
| `--motion-popup-scale` | 0.96 |
| `--motion-press-distance` | 1px |
| `--option-badge-background` | #e82cf2 |
| `--option-badge-foreground` | #fcfbfa |
| `--navigation-active-foreground` | #fcfbfa |
| `--emphasis-chart-fill` | #e82cf233 |
| `--emphasis-balance-background` | #abff5a |
| `--emphasis-rewards-background` | #2f2a21 |
| `--emphasis-icon-background` | #2f2a21 |
| `--emphasis-icon-foreground` | #ffffff |
| `--emphasis-type-background` | #2f2a21 |
| `--emphasis-type-foreground` | #ffffff |
| `--navigation-active-background` | #e82cf2 |
| `--surface-raised-image` | none |
| `--surface-raised-shadow` | 0 0 0 0 transparent |
| `--surface-recessed-image` | none |
| `--surface-recessed-shadow` | 0 0 0 0 transparent |
| `--space-zero` | 0px |
| `--space-xxs` | 3px |
| `--space-xs` | 6px |
| `--space-s` | 8px |
| `--space-m` | 11px |
| `--space-l` | 17px |
| `--space-xl` | 22px |
| `--space-xxl` | 34px |
| `--tracking-xs` | -0.02em |
| `--tracking-s` | -0.01em |
| `--tracking-m` | 0em |
| `--tracking-l` | 0.01em |
| `--tracking-xl` | 0.02em |
| `--size-xxs` | 9px |
| `--line-xxs` | 12px |
| `--letter-spacing-xxs` | 0.02em |
| `--display-size-xxs` | 9px |
| `--display-line-xxs` | 12px |
| `--display-letter-spacing-xxs` | 0.02em |
| `--size-xs` | 11px |
| `--line-xs` | 14px |
| `--letter-spacing-xs` | 0.01em |
| `--display-size-xs` | 11px |
| `--display-line-xs` | 14px |
| `--display-letter-spacing-xs` | 0.01em |
| `--size-s` | 12px |
| `--line-s` | 18px |
| `--letter-spacing-s` | 0.01em |
| `--display-size-s` | 12px |
| `--display-line-s` | 18px |
| `--display-letter-spacing-s` | 0.01em |
| `--size-m` | 14px |
| `--line-m` | 21px |
| `--letter-spacing-m` | 0em |
| `--display-size-m` | 14px |
| `--display-line-m` | 21px |
| `--display-letter-spacing-m` | 0em |
| `--size-l` | 21px |
| `--line-l` | 28px |
| `--letter-spacing-l` | -0.01em |
| `--display-size-l` | 21px |
| `--display-line-l` | 28px |
| `--display-letter-spacing-l` | -0.01em |
| `--size-xl` | 32px |
| `--line-xl` | 35px |
| `--letter-spacing-xl` | -0.01em |
| `--display-size-xl` | 32px |
| `--display-line-xl` | 35px |
| `--display-letter-spacing-xl` | -0.01em |
| `--size-xxl` | 42px |
| `--line-xxl` | 46px |
| `--letter-spacing-xxl` | -0.02em |
| `--display-size-xxl` | 42px |
| `--display-line-xxl` | 46px |
| `--display-letter-spacing-xxl` | -0.02em |
| `--radius-zero` | 0px |
| `--radius-xs` | 4px |
| `--radius-s` | 11px |
| `--radius-m` | 15px |
| `--radius-l` | 19px |
| `--radius-xl` | 28px |
| `--radius-full` | 9999px |
| `--border-none` | 0px |
| `--border-s` | 0px |
| `--border-m` | 0px |
| `--border-l` | 0px |
| `--border-default-color` | #423d3333 |
| `--border-shadow-none` | 0 0 0 0 transparent |
| `--border-shadow-s` | 0 0 0 0 transparent |
| `--border-shadow-m` | 0 0 0 0 transparent |
| `--border-shadow-l` | 0 0 0 0 transparent |
| `--font-body` | "Sidebar Geist", sans-serif |
| `--weight-body-regular` | 500 |
| `--weight-body-medium` | 600 |
| `--weight-body-heavy` | 600 |
| `--font-display` | "Geist", sans-serif |
| `--weight-display-regular` | 500 |
| `--weight-display-medium` | 600 |
| `--weight-display-heavy` | 600 |
| `--font-data` | "Sidebar Geist Mono", monospace |
| `--weight-data-regular` | 500 |
| `--weight-data-medium` | 600 |
| `--weight-data-heavy` | 600 |
| `--color-none` | transparent |
| `--color-1` | #e82cf2 |
| `--color-1-translucent` | #e82cf266 |
| `--color-1-transparent` | #e82cf233 |
| `--color-2` | #5100c0 |
| `--color-2-translucent` | #5100c066 |
| `--color-2-transparent` | #5100c033 |
| `--color-3` | #e9d5ff |
| `--color-3-translucent` | #e9d5ff66 |
| `--color-3-transparent` | #e9d5ff33 |
| `--color-4` | #abff5a |
| `--color-4-translucent` | #abff5a66 |
| `--color-4-transparent` | #abff5a33 |
| `--neutral-1` | #000000 |
| `--neutral-1-translucent` | #00000066 |
| `--neutral-1-transparent` | #00000033 |
| `--neutral-2` | #241f16 |
| `--neutral-2-translucent` | #241f1666 |
| `--neutral-2-transparent` | #241f1633 |
| `--neutral-3` | #2f2a21 |
| `--neutral-3-translucent` | #2f2a2166 |
| `--neutral-3-transparent` | #2f2a2133 |
| `--neutral-4` | #423d33 |
| `--neutral-4-translucent` | #423d3366 |
| `--neutral-4-transparent` | #423d3333 |
| `--neutral-5` | #5b564b |
| `--neutral-5-translucent` | #5b564b66 |
| `--neutral-5-transparent` | #5b564b33 |
| `--neutral-6` | #888377 |
| `--neutral-6-translucent` | #88837766 |
| `--neutral-6-transparent` | #88837733 |
| `--neutral-7` | #b1ab9f |
| `--neutral-7-translucent` | #b1ab9f66 |
| `--neutral-7-transparent` | #b1ab9f33 |
| `--neutral-8` | #d5cfc3 |
| `--neutral-8-translucent` | #d5cfc366 |
| `--neutral-8-transparent` | #d5cfc333 |
| `--neutral-9` | #f5f4f1 |
| `--neutral-9-translucent` | #f5f4f166 |
| `--neutral-9-transparent` | #f5f4f133 |
| `--neutral-10` | #ffffff |
| `--neutral-10-translucent` | #ffffff66 |
| `--neutral-10-transparent` | #ffffff33 |
| `--success` | #00906c |
| `--success-translucent` | #00906c66 |
| `--success-transparent` | #00906c33 |
| `--warning` | #ffea00 |
| `--warning-translucent` | #ffea0066 |
| `--warning-transparent` | #ffea0033 |
| `--error` | #fc032d |
| `--error-translucent` | #fc032d66 |
| `--error-transparent` | #fc032d33 |
| `--on-color-1` | #241f16 |
| `--on-color-2` | #ffffff |
| `--on-color-3` | #000000 |
| `--on-color-4` | #000000 |
| `--on-success` | #000000 |
| `--on-warning` | #000000 |
| `--on-error` | #000000 |
| `--on-neutral-1` | #ffffff |
| `--on-neutral-2` | #ffffff |
| `--on-neutral-3` | #ffffff |
| `--on-neutral-4` | #ffffff |
| `--on-neutral-5` | #ffffff |
| `--on-neutral-6` | #000000 |
| `--on-neutral-7` | #000000 |
| `--on-neutral-8` | #000000 |
| `--on-neutral-9` | #000000 |
| `--on-neutral-10` | #000000 |
| `--shadow-none` | none |
| `--shadow-s` | 0px 2px 4px 0px #00000000 |
| `--shadow-m` | 0px 2px 6px 0px #0000000d, 0px 8px 24px 0px #00000013 |
| `--shadow-l` | 0px 16px 48px 0px #00000000 |
| `--cte-canvas` | #000000 |
| `--cte-surface` | #241f16 |
| `--cte-surface-muted` | #2f2a21 |
| `--cte-text` | #ffffff |
| `--cte-text-muted` | #b1ab9f |
| `--cte-border` | #423d3333 |
| `--cte-accent` | #e82cf2 |
| `--cte-accent-text` | #241f16 |
| `--cte-danger` | #fc032d |
| `--cte-focus` | #e82cf2 |
| `--cte-font` | "Sidebar Geist", sans-serif |
| `--cte-font-size` | 12px |
| `--cte-font-weight` | 500 |
| `--cte-line-height` | 18px |
| `--cte-letter-spacing` | 0.01em |
| `--cte-detail-font-size` | 11px |
| `--cte-detail-line-height` | 14px |
| `--cte-detail-letter-spacing` | 0.01em |

## Authored component assignments

These are project edits. The [component reference](aloi-labs-components.md) includes the effective assignments with defaults and shared parts resolved.

```json
{
  "componentTokens": {
    "button:ghost:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "button:danger:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "input:default:rest": {
      "paddingX": "m",
      "background": "neutral-3",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "button:outline:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "button:primary:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "select:default:rest": {
      "paddingX": "m",
      "background": "neutral-3",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "button:secondary:rest": {
      "paddingX": "l",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "combobox:default:rest": {
      "paddingX": "m",
      "background": "neutral-3",
      "paddingTop": "s",
      "paddingBottom": "s"
    },
    "menu:default:part:option:rest": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "slider:default:part:thumb:rest": {
      "controlSize": "l"
    },
    "slider:default:part:track:rest": {
      "controlSize": "xl"
    },
    "switch:default:part:control:rest": {
      "controlSize": "xl"
    },
    "combobox:default:part:option:rest": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "menu:default:part:option:selected": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "otp-field:default:part:input:rest": {
      "paddingX": "s",
      "paddingTop": "xs",
      "paddingLeft": "s",
      "paddingRight": "s",
      "paddingBottom": "xs"
    },
    "checkbox:default:part:control:rest": {
      "controlSize": "l"
    },
    "autocomplete:default:part:input:rest": {
      "paddingX": "s",
      "paddingTop": "s",
      "paddingLeft": "s",
      "paddingRight": "s",
      "paddingBottom": "s"
    },
    "autocomplete:default:part:option:rest": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "combobox:default:part:option:selected": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    },
    "autocomplete:default:part:popover:rest": {
      "radius": "s"
    },
    "autocomplete:default:part:option:selected": {
      "paddingX": "xs",
      "paddingTop": "xs",
      "paddingLeft": "xs",
      "paddingRight": "xs",
      "paddingBottom": "xs"
    }
  },
  "componentVariants": {}
}
```
