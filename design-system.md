---
name: "Tallymark Design System"
description: "Tactile, olive-and-slate financial design system for boutique B2B agencies and consultancies managing invoicing, AR aging, and automated dunning."
---

## Overview

Tallymark is a B2B invoicing and accounts receivable platform built for boutique agencies, studios, and consultancies. Its visual language balances editorial warmth with financial precision: grounded olive-slate surfaces, crisp 1px borders with subtle tactile depth, and monospaced tabular figures that make ledgers, aging charts, and invoice totals effortless to scan.

The design style is **Tactile Modernist**—calm, paper-inspired light surfaces (`#F9FAF6`) paired with deep pine-olive primary actions (`#293711`) and burnt coral accents (`#A73918`) reserved for overdue alerts and high-priority dunning states.

## Colors

The palette is anchored by a deep olive-pine primary for trust and financial authority, paired with a warm coral-terracotta secondary accent for overdue balances and urgent actions. Neutral surfaces carry a subtle warm-sage undertone so data tables and split-screen invoice previews feel like fine ledger paper rather than sterile spreadsheets.

- **Primary (`#293711` / `#3F4E26`):** Used for primary CTAs (`New Invoice`, `Send Invoice`, `Pay Now`), active navigation indicators, and key financial highlights.
- **Secondary (`#A73918`):** Reserved for urgent overdue states, dunning triggers, and high-visibility accents.
- **Semantic Status Tokens:** `success` (`#1F5E3B`) for paid/settled invoices, `warning` (`#8A5A00`) for due-soon/partial states, and `error` (`#BA1A1A`) for overdue/void states. Never use status colors decoratively.

```yaml
colors:
  success: "#1F5E3B"
  on-success: "#FFFFFF"
  success-container: "#D4F0DE"
  on-success-container: "#0B381F"
  warning: "#8A5A00"
  on-warning: "#FFFFFF"
  warning-container: "#FDE7B8"
  on-warning-container: "#4D3000"
  light:
    primary: "#293711"
    on-primary: "#FFFFFF"
    primary-container: "#3F4E26"
    on-primary-container: "#E5F8C1"
    secondary: "#A73918"
    on-secondary: "#FFFFFF"
    secondary-container: "#FFDBD1"
    on-secondary-container: "#601500"
    tertiary: "#472843"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#FFD7F4"
    on-tertiary-container: "#2D112A"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F9FAF6"
    on-background: "#1A1C1A"
    surface: "#F9FAF6"
    surface-dim: "#D9DAD7"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F4F0"
    surface-container: "#EDEEEA"
    surface-container-high: "#E7E9E5"
    surface-container-highest: "#E2E3DF"
    on-surface: "#1A1C1A"
    surface-variant: "#E2E4D6"
    on-surface-variant: "#45483E"
    outline: "#76786D"
    outline-variant: "#C6C8BA"
    inverse-surface: "#2E312F"
    inverse-on-surface: "#F0F1ED"
    inverse-primary: "#BBCD9A"
  dark:
    primary: "#BBCD9A"
    on-primary: "#27350F"
    primary-container: "#3F4E26"
    on-primary-container: "#E5F8C1"
    secondary: "#FFB5A0"
    on-secondary: "#601500"
    secondary-container: "#8A2403"
    on-secondary-container: "#FFDBD1"
    tertiary: "#E6B9DB"
    on-tertiary: "#452640"
    tertiary-container: "#603E5A"
    on-tertiary-container: "#FFD7F4"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#111412"
    on-background: "#E2E3DF"
    surface: "#111412"
    surface-dim: "#111412"
    surface-bright: "#373A37"
    surface-container-lowest: "#0C0F0D"
    surface-container-low: "#1A1C1A"
    surface-container: "#1E201E"
    surface-container-high: "#282B28"
    surface-container-highest: "#333533"
    on-surface: "#E2E3DF"
    surface-variant: "#45483E"
    on-surface-variant: "#C6C8BA"
    outline: "#8F9286"
    outline-variant: "#45483E"
    inverse-surface: "#E2E3DF"
    inverse-on-surface: "#2E312F"
    inverse-primary: "#546439"
```

## Typography

Tallymark pairs **Outfit** for geometric, confident headings and KPI figures with **Work Sans** for crisp, readable UI labels and table cells, and **Space Mono** for invoice numbers, PO codes, and tabular currency amounts.

Every currency value, percentage, date, and invoice ID uses `tabular-nums` so columns align vertically without jitter.

```yaml
typography:
  display-lg:
    fontFamily: "Outfit"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 42px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Outfit"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Outfit"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Outfit"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Work Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.1px
  body-md:
    fontFamily: "Work Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Work Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Work Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Work Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Space Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Space Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses a **Fixed Left Sidebar Rail (`240px`)** paired with a fluid main canvas (`max-w-[1440px]`) on desktop (`1280px+`), collapsing the rail behind a drawer toggle on mobile (`390px`).

A strict **4px/8px spacing scale** governs all padding, card gutters, and table row heights. Balanced financial density keeps `24px` internal card padding and `48px` table row heights so numbers breathe without wasting vertical space.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 32px
```

## Elevation & Depth

Tallymark uses **Tactile Rounded** elevation: flat tonal layering (`surface` → `surface-container-lowest` `#FFFFFF` for cards) combined with crisp `1px` `outline-variant` borders and a subtle `1px` bottom shadow lip (`0 1px 0 0 rgba(26, 28, 26, 0.06)`) on interactive cards and buttons. Heavy blurred drop shadows and glassmorphism (`backdrop-blur`) are prohibited.

## Shapes

Corners are purposeful and restrained: `10px` on cards and panels, `8px` on buttons and form inputs, `4px` on status badges and inline tags, and `9999px` only on circular avatars or dot indicators.

```yaml
rounded:
  xs: 4px
  sm: 6px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate. Button presses, row hovers, and filter switches resolve in `120ms` (`ease-out`), while drawers and modals enter in `220ms` with a decelerating curve. Nothing loops or bounces.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Clear, composed, and matter-of-fact. Avoid marketing buzzwords; let numbers and statuses speak plainly.
- **Capitalisation:** Title Case for navigation items, page titles, and primary CTAs (`Export CSV`, `New Invoice`). Sentence case for descriptions, table subtitles, and empty states.
- **Terminology:** Use `Client` (not Customer), `Invoice` (not Bill), `Credit Note`, `Outstanding AR`, `Overdue`, `Net 15 / Net 30`, and `Dunning`.
- **Numbers & Dates:** Format currency with two decimals or clean whole-dollar KPIs (`$142,850` / `$4,200.00`), dates as `Dec 15, 2026`, and invoice IDs as `INV-2026-0412`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
