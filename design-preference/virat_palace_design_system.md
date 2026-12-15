---
name: "Virat Palace — Royal Hospitality Design System"
description: "Luxury Indian royal hospitality design system pairing Royal Navy Blue, Champagne Gold, and warm Ivory with Cormorant Garamond and Lato."
---

## Overview

Virat Palace is a dedicated luxury Indian marriage home and guest house platform built around warmth, trust, and regal hospitality. The visual language avoids generic booking-template clutter in favor of generous ivory whitespace, crisp pure-white elevated cards, deep Royal Navy Blue structural anchors, and restrained Champagne Gold accents. Every surface is designed to feel welcoming, calm, and effortless to read for families of all age groups—from elders reviewing venue facilities to couples planning multi-day wedding celebrations.

- **Design Style:** Editorial luxury hospitality with clean architectural framing, subtle ambient elevation, and zero visual noise (no heavy gradients, no glassmorphism blur, no decorative clutter).
- **Theme Polarity:** Light mode primary (`#F6F1E8` Ivory ground, `#FFFFFF` Pure White cards, `#17243A` Royal Navy Blue ink and primary actions).

## Colors

The palette preserves the four core brand colors verbatim: **Royal Navy Blue** (`#17243A`), **Champagne Gold** (`#C6A15B`), **Ivory** (`#F6F1E8`), and **Pure White** (`#FFFFFF`). Royal Navy Blue anchors headers, primary actions, and primary typography; Champagne Gold highlights prestigious moments, dividers, and secondary accents (paired with dark navy ink `#17243A` for WCAG AA contrast); Ivory creates a warm, breathable canvas; Pure White lifts interactive cards and booking modules. Semantic calendar states use green (`#15803D`), red (`#B91C1C`), amber (`#B45309`), and slate grey (`#64748B`) exclusively for date availability status.

```yaml
colors:
  royal-navy: "#17243A"
  champagne-gold: "#C6A15B"
  ivory: "#F6F1E8"
  pure-white: "#FFFFFF"
  gold-text: "#775A1A"
  status-available: "#15803D"
  status-booked: "#B91C1C"
  status-reserved: "#B45309"
  status-blocked: "#64748B"
  light:
    primary: "#17243A"
    on-primary: "#FFFFFF"
    primary-container: "#243147"
    on-primary-container: "#FFFFFF"
    secondary: "#C6A15B"
    on-secondary: "#17243A"
    secondary-container: "#FFEFD7"
    on-secondary-container: "#412D00"
    surface: "#F6F1E8"
    surface-container-low: "#FAF7F2"
    surface-container: "#FFFFFF"
    surface-container-high: "#E7E2D9"
    on-surface: "#17243A"
    on-surface-variant: "#494740"
    outline: "#7A7770"
    outline-variant: "#CAC6BE"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
```

## Typography

**Cormorant Garamond** brings editorial Indian palace poise to display and section headings, while **Lato** provides open, friendly legibility for body copy, forms, and calendar controls across all age groups. **Spline Sans Mono** is reserved for booking IDs, transaction references, and tabular pricing figures. Every display and headline level above `32px` includes a `-mobile` counterpart.

```yaml
typography:
  display-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 64px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 48px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Cormorant Garamond"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Cormorant Garamond"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 38px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Cormorant Garamond"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: 0px
  title-md:
    fontFamily: "Lato"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Lato"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.4px
  label-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.6px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

The public website uses a **Fixed-Max-Width Grid** (`max-w-7xl` / `1280px` container) with generous vertical section breathing room (`64px`–`96px` on desktop, `40px`–`48px` on mobile) and a strict `8px` spacing base. Multi-column editorial and card grids (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`) collapse cleanly to single-column stacks on mobile so touch targets and calendars remain spacious and legible.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 64px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established through **Tonal Layers** (Pure White `#FFFFFF` cards resting on Ivory `#F6F1E8` sections) paired with whisper-soft **Ambient Shadows** (`0 8px 30px rgba(23, 36, 58, 0.06)`) and fine `1px` `outline-variant` (`#CAC6BE`) borders where cards need crisp definition. Heavy drop shadows, neon glows, and backdrop-blur glassmorphism are strictly avoided.

## Shapes

Architectural warmth is expressed through refined, generous corner radii: `12px` (`md`) for interactive buttons and inputs, `16px` (`lg`) for content and facility cards, `24px` (`xl`) for featured hero/testimonial containers, and `9999px` (`full`) for status pills and category filter chips.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are unhurried, graceful, and restrained—never flashy or distracting. Interactive controls respond smoothly on hover (`150ms`), while photography cards and modal previews ease in gently (`300ms`). Only `transform`, `opacity`, and color properties animate, honoring `prefers-reduced-motion`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 300ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of Voice:** Warm, dignified, and reassuring—like a gracious palace host speaking to a family planning their milestone celebration. Avoids corporate SaaS jargon or pushy sales urgency.
- **Capitalisation:** Title Case for navigation, section headings, and primary buttons (`Book Your Date`, `Explore Venue`); Sentence case for descriptions, form labels, and helper text.
- **Terminology:** Use "Celebration", "Venue", "Lawn & Banquet Hall", "Guest Rooms", and "Advance Booking". Never refer to Virat Palace as a "hotel" or "resort".
- **Action Labels:** Clear, outcome-driven verbs (`Book Your Date`, `Check Availability`, `Schedule a Meeting`, `Request Custom Quote`).
- **Numbers & Dates:** Indian Rupee (`₹`) with tabular numerals and Indian comma formatting where applicable (`₹1,25,000`), and clear `DD MMM YYYY` date formats.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
