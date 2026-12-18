---
name: "SyncPrep — Bento Gamified Exam Prep"
description: "Clean modern Bento-Grid UI blending sleek minimalism with tactile gamification for TOEIC and University Exit Exam preparation with real-time cross-device study sync."
---

## Overview

SyncPrep is a responsive, gamified English exam preparation platform built for university students and professionals targeting TOEIC and University Exit Exams across Listening, Reading, Grammar, and Writing. The interface pairs a calm off-white canvas with high-contrast Matte Black and Vibrant Acid Yellow Bento cards, creating an energetic yet focused study environment that synchronizes study time seamlessly between Desktop and Mobile.

## Colors

The palette replaces the white base with a rich dark **Night** (`#191C20`) canvas and elevated dark surfaces (`#22262C`), layered with **Holly** (`#184F61`), **Wish** (`#5B8498`), **Reindeer** (`#B7A596`), and **Christmas** (`#96291C`) from the reference palette.

- **Canvas & Surfaces:** Deep Midnight Charcoal (`#191C20`) forms the primary canvas, while elevated slate-charcoal (`#22262C`) and Deep Petrol Teal (`#184F61`) distinguish Bento cards and active modules.
- **Warm Taupe & Steel Blue Accents:** Reindeer (`#B7A596`) and Wish (`#5B8498`) style highlight cards, secondary text, and data visualizations.
- **Crimson CTA:** Christmas (`#96291C`) drives primary CTAs, active navigation circles, streak pills, and active play triggers, paired with crisp White (`#FFFFFF`) text.

```yaml
colors:
  acid-yellow: "#FCE8B8"
  acid-yellow-soft: "#FFF6DE"
  on-acid-yellow: "#191C20"
  berry: "#96291C"
  berry-soft: "#AD3324"
  on-berry: "#FFFFFF"
  slate-mid: "#5B8498"
  slate-deep: "#184F61"
  matte-black: "#184F61"
  on-matte-black: "#FFFFFF"
  olive-dark-start: "#184F61"
  olive-dark-end: "#273842"
  canvas-bg: "#191C20"
  card-surface: "#22262C"
  on-card-surface: "#F3F4F6"
  text-secondary: "#B7A596"
  dark-muted: "#C9D4DC"
  neutral-subtle: "#2D343D"
  outline-subtle: "#36404A"
  sync-green: "#22C55E"
  sync-green-tint: "#133824"
  on-sync-green-tint: "#86EFAC"
  error-red: "#96291C"
  error-tint: "#3D1512"
  on-error-tint: "#FCA5A5"
```

## Typography

**Plus Jakarta Sans** serves as the unified typeface across headlines, UI labels, body copy, and tabular metrics, ensuring geometric clarity and crisp legibility on both 1440px desktop Bento grids and 390px mobile screens. **Spline Sans Mono** is available for compact code or keyboard shortcuts if needed.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.02em
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: -0.01em
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.01em
  metric-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.02em
  metric-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.01em
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0em
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0em
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.02em
```

## Layout & Spacing

Desktop screens (`1440px`) use a slim left icon-only sidebar (`76px`) paired with a 12-column Bento grid inside a spacious main canvas (`24px` outer padding, `20px` grid gaps). Mobile screens (`390px`) stack Bento cards in a single or 2-column compact rhythm with `16px` horizontal padding and reserve bottom clearance (`96px`) for the floating pill navigation bar.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  4xl: 48px
```

## Elevation & Depth

Cards rely on clean tonal contrast against the `#F5F6F8` canvas (`#FFFFFF` white cards and `#141517` dark cards) paired with ultra-soft ambient shadows (`0 8px 24px rgba(20, 21, 23, 0.04)`) rather than heavy borders. Floating glassmorphic pills on dark hero visuals use translucent dark/light fills with subtle backdrop blur.

## Shapes

Large rounded Bento cards use `24px` to `28px` corner radii. All interactive pills, search inputs, filter tabs, status badges, and primary action buttons use full pill radii (`9999px`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 16px
  md: 16px
  lg: 20px
  xl: 24px
  2xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel crisp and tactile. Button presses and card hovers respond within `150ms` using `ease-out` curves on `transform`, `opacity`, and background color.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Copy is encouraging, concise, and action-oriented. Use sentence case for descriptions and title case for module titles. Format all study durations (`18:45`, `24h 15m`, `+5m 20s`) and scores (`765 / 990`, `84%`) with `tabular-nums`. Keep labels scannable so every Bento card communicates its core metric or action at a glance.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
