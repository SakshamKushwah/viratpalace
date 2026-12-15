# Technical Architecture & Implementation Plan: Virat Palace

> **Project:** Virat Palace — Venue Showcase & Booking Management Platform  
> **Location:** Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India  
> **Tagline:** *"Where Every Celebration Becomes a Beautiful Memory."*  
> **Source Artifacts Analyzed:**
> - `prd.md` (Product Requirements Document v1.0.0)
> - `design-preference/virat_palace_design_system.md` (Google Stitch Royal Hospitality Design System)
> - `design-preference/virat_palace_home/code.html` (Google Stitch Home Page Reference)
>
> **Status:** Pre-Implementation Technical Blueprint (No application code generated)

---

## Table of Contents

1. [Resource Analysis & Design Reconciliation](#1-resource-analysis--design-reconciliation)
2. [Identified Gaps, Ambiguities & Architectural Decisions](#2-identified-gaps-ambiguities--architectural-decisions)
3. [Technical Architecture](#3-technical-architecture)
4. [Complete Project Folder Structure](#4-complete-project-folder-structure)
5. [Frontend & Backend Responsibilities](#5-frontend--backend-responsibilities)
6. [Database Collection Planning](#6-database-collection-planning)
7. [API Module Planning (`/api/v1`)](#7-api-module-planning-apiv1)
8. [Reusable UI Components & Screen Inventory](#8-reusable-ui-components--screen-inventory)
9. [Implementation Phases (Phases 1–9)](#9-implementation-phases-phases-19)
10. [Dependencies & Tooling](#10-dependencies--tooling)
11. [Testing Strategy](#11-testing-strategy)

---

## 1. Resource Analysis & Design Reconciliation

### 1.1 Google Stitch Design System Summary (`virat_palace_design_system.md` & `code.html`)
Inspecting `design-preference/` establishes the exact visual foundation that every public page and admin module will inherit:

- **Visual Polarity & Aesthetic:** Editorial light-mode royal Indian hospitality (`#F6F1E8` Ivory ground, `#FFFFFF` Pure White elevated cards, `#17243A` Royal Navy structural anchors, `#C6A15B` Champagne Gold accents). Strictly avoids heavy drop shadows, neon glows, dark-mode marketing clutter, and glassmorphism blur.
- **Exact Color Tokens (to be codified in `client/tailwind.config.js`):**
  - Brand Core: `royal-navy: #17243A`, `champagne-gold: #C6A15B`, `ivory: #F6F1E8`, `pure-white: #FFFFFF`, `gold-text: #775A1A` (WCAG AA darkened gold for text on light backgrounds).
  - Surface & Ink Hierarchy: `light-primary: #17243A`, `light-primary-container: #243147`, `light-secondary: #C6A15B`, `light-secondary-container: #FFEFD7`, `light-on-secondary-container: #412D00`, `light-surface: #F6F1E8`, `light-surface-container-low: #FAF7F2`, `light-surface-container: #FFFFFF`, `light-surface-container-high: #E7E2D9`, `light-on-surface: #17243A`, `light-on-surface-variant: #494740`, `light-outline: #7A7770`, `light-outline-variant: #CAC6BE`, `light-error: #BA1A1A`.
  - Calendar Semantic Tokens: `status-available: #15803D` (Green), `status-booked: #B91C1C` (Red), `status-reserved: #B45309` (Amber for Temporary Hold), `status-blocked: #64748B` (Slate Grey).
- **Typography Stack:**
  - Display / Headings (`display-lg` 56px / `32px` mobile, `headline-lg` 40px / `28px` mobile, `headline-md` 30px, `title-lg` 24px): **Cormorant Garamond** (`500`, `600`, `700`).
  - Body, Subheadings, Labels (`title-md` 18px, `body-lg` 17px, `body-md` 15px, `label-lg` 14px, `label-sm` 12px): **Lato** (`400`, `700`).
  - Booking Codes, Transaction IDs & Tabular Pricing (`mono-md` 13px): **Spline Sans Mono** (`500`).
  - Iconography: **Material Symbols Outlined**.
- **Layout, Shapes & Motion:**
  - `max-w-7xl` (`1280px`) container, `8px` spacing grid, `64px`–`96px` desktop section padding (`40px`–`48px` mobile).
  - Radii: `sm: 6px`, `DEFAULT: 10px`, `md: 12px` (buttons/inputs), `lg: 16px` (cards), `xl: 24px` (featured banners), `full: 9999px` (pills).
  - Motion: `state-change: 150ms ease-out`, `surface-enter: 300ms cubic-bezier(0.2, 0, 0, 1)`, `surface-exit: 200ms cubic-bezier(0.3, 0, 1, 1)` with `prefers-reduced-motion` support.
- **Voice & Terminology Rules:** Use `"Celebration"`, `"Venue"`, `"Lawn & Banquet Hall"`, `"Guest Rooms"`, `"Advance Booking"`. Never refer to Virat Palace as a `"hotel"` or `"resort"`. Format currency as Indian Rupees (`₹1,25,000`) and dates as `DD MMM YYYY`.

### 1.2 Home Page Reference Layout (`code.html`)
The Stitch export defines an 8-band Home Page structure:
1. Sticky Header (`h-20`, `castle` emblem + `VIRAT PALACE` / `Wedding & Guest House`, 7 primary nav links, `Book Your Date` CTA, mobile hamburger drawer).
2. Full-bleed Hero with Royal Navy scrim (`bg-royal-navy/70`), tagline pill, `display-lg` H1, dual CTAs (`Check Availability`, `Explore Venue`), followed by a 4-column **Venue Credentials Strip** (Guest capacity, Rooms, Parking, Exclusivity).
3. **About Virat Palace** 2-column split (4:3 courtyard image + editorial narrative + 2 highlight cards + `Meet the Owner & Story` tertiary button).
4. **Featured Spaces (Glimpses of Virat Palace)** 4-column card grid on `#FAF7F2` surface.
5. **Celebrations We Host (Events)** 3-column action card grid (`Book Now` + `View Details` footers).
6. **Property Amenities** 6-card icon grid with `light-secondary-container` icon badges.
7. **Why Families Trust Us** Royal Navy (`#17243A`) anchor section with `#243147` cards and Champagne Gold icons.
8. **Guest Stories (Testimonials)** + **Ready to Reserve Quick Action Banner** + **4-Column Royal Navy Footer**.

---

## 2. Identified Gaps, Ambiguities & Architectural Decisions

The following gaps and conflicts between `prd.md`, `design-preference/`, and production requirements must be recognized before coding begins:

| # | Gap / Discrepancy Identified | Impact | Architectural Decision / Resolution |
| :--- | :--- | :--- | :--- |
| **1** | **Stitch Mockup Contains Placeholder Jaipur Data & Sample Figures:** `code.html` displays `"Rajwada Palace Road, Jaipur 302001"`, `"+91 98290 45120"`, `"celebrations@viratpalace.in"`, `"Up to 800 Guests"`, `"18 Luxury Suites"`, `"120+ Car Parking"`, and `"500 chairs"`. | Violates `prd.md` rule prohibiting invented business details and contradicts actual venue location (**Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India**). | **Zero hardcoded business data in React.** All specs, contacts, capacities, visiting hours, and pricing render dynamically from `GET /api/v1/settings/public`, `events`, and `amenities`, defaulting to `"To be configured by owner"` when unset. |
| **2** | **Stitch External Google Image URLs (`lh3.googleusercontent.com/aida/...`):** `code.html` uses temporary Stitch CDN links. | Links may expire, fail CORS/CSP, or misrepresent the real property. | All venue photography is served exclusively from **Cloudinary** (`gallery`, `events`, `amenities`, `settings`). Unpopulated sections render clean architectural SVG/Ivory placeholders until the owner uploads photos. |
| **3** | **Missing Stitch Sub-pages & Component Sticker Sheets:** `virat_palace_design_system.md` references `@components/badge.html`, `button.html`, `card.html`, `typography.html`, which were not included in the ZIP; only the Home page HTML exists. | 11 public pages and 12 admin modules lack direct HTML mockups. | Derive all component primitives (`Button`, `Card`, `Badge`, `Typography`) directly from the Tailwind classes and `data-component-id` markup inside `code.html` and tokens in `virat_palace_design_system.md`. |
| **4** | **Calendar Booked Color Conflict:** `prd.md` Sec 3.6 mentions Royal Navy for Booked, while Stitch Design System & `code.html` (line 666) explicitly specify **Green (`#15803D`) Available, Red (`#B91C1C`) Booked, Amber (`#B45309`) Temporary Hold, Slate (`#64748B`) Blocked**. | Inconsistent calendar legend could confuse users. | Adopt Stitch's exact semantic tokens (`#15803D`, `#B91C1C`, `#B45309`, `#64748B`) for calendar states, keeping Royal Navy `#17243A` for selected date range highlights. |
| **5** | **Typography & CSS Stack Variance:** `prd.md` Sec 17.3 suggests `Plus Jakarta Sans`/`Inter`, whereas Stitch specifies **Lato** + **Cormorant Garamond** + **Spline Sans Mono**. | Font mismatch across pages. | Standardize on Stitch's typography (`Cormorant Garamond` + `Lato` + `Spline Sans Mono`). |
| **6** | **Testimonials Section in Stitch vs. PRD:** `code.html` includes a 3-card Testimonials section with invented names, while `prd.md` defines no `testimonials` collection or admin screen. | Risk of shipping fake reviews. | Exclude hardcoded fake reviews. Add an optional `testimonials` array inside `settings` (empty by default; section hidden on Home Page unless owner adds verified family reviews in Settings). |
| **7** | **Home Page Quick Availability Bar:** `prd.md` Sec 3.1 requires a Quick Availability Bar on Home Page; `code.html` omits it. | Missing PRD conversion widget on Home. | Insert a clean Ivory/White elevated Quick Availability Bar directly beneath the Hero Credentials Strip that links pre-filled dates/event into `/booking`. |
| **8** | **Cross-Domain HTTP-Only Cookies (Vercel + Render/Railway):** Frontend on `*.vercel.app` and Backend on `*.onrender.com` are cross-site, causing browsers (especially Safari/iOS) to block `SameSite=Lax` cookies. | Owner admin login would fail in production if domains differ. | Support environment-driven cookie attributes (`COOKIE_SAME_SITE`, `COOKIE_DOMAIN`) and **recommend** mapping a custom subdomain (e.g., `viratpalace.in` + `api.viratpalace.in`) so cookies remain first-party `SameSite=Lax; Secure; HttpOnly`. |
| **9** | **Razorpay Refund Flow & Late Webhook Policy:** `prd.md` flags `expired_conflict` when payment arrives after hold expiry and another booking took the dates, and mentions cancellation refunds. | Unclear if refunds are automated via Razorpay Refund API or initiated manually by owner. | Implement `POST /api/v1/payments/:id/refund` (calling Razorpay Refund API or recording manual refund) triggered explicitly by the owner from Payment Management, while auto-flagging `expired_conflict` payments with instant owner email alert. |
| **10** | **Admin Inquiries / Contact Form vs. Schedule a Meeting:** `prd.md` lists Contact Us page + Schedule a Meeting, without a separate generic contact-form DB table. | Visitors wanting a quick text inquiry without picking a meeting slot need clear routing. | Contact Us displays configurable Phone, WhatsApp, Email, Address, Google Maps, and direct CTAs to `/schedule-meeting` and `/booking` (no unrequested `messages` collection unless later added). |
| **11** | **Unconfigured Pricing Behavior:** Initial system has no hardcoded rates (`basePrice: null`, `isAdvanceConfigured: false`). | Online checkout cannot charge `₹0`. | If an Event's `basePrice` or global `advancePercentage` is unconfigured, `/pricing/calculate` returns `422` (`PRICING_NOT_CONFIGURED`) and `/booking` disables Razorpay hold creation for that event while prompting the customer to **Schedule a Meeting**. |

---

## 3. Technical Architecture

### 3.1 Architecture Pattern
- **Frontend:** Single-Page Application (**React 18 + Vite**) using **React Router v6** with route-level `React.lazy` code splitting so the public website bundle never ships Admin Dashboard code to public visitors.
- **Backend:** Layered Modular REST Monolith (**Node.js + Express.js**) structured as `Routes → Middleware (Auth / RateLimit / Zod Validate / Upload) → Controllers → Domain Services → Mongoose Models`.
- **Database:** **MongoDB Atlas (Replica Set)**—mandatory to support multi-document **ACID transactions** (`client.startSession()` / `session.withTransaction()`) for atomic date locking across `bookings`, `availability`, and `payments`.

### 3.2 System Topology & Data Flow
```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         FRONTEND (Vercel — HTTPS)                         │
│  React 18 + Vite + Tailwind CSS (Stitch Tokens) + React Router + Axios    │
│  ├── Public Bundle (12 Pages + Razorpay Checkout JS)                      │
│  └── Lazy-Loaded Admin Bundle (Login, Reset, 12 Management Modules)       │
└───────────────────┬───────────────────────────────────┬───────────────────┘
                    │ REST /api/v1 (JSON + Cookies)     │ Razorpay Modal
                    ▼                                   ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                   BACKEND API (Render / Railway — HTTPS)                  │
│  Express.js + Helmet + CORS + Express-Rate-Limit + Zod + Pino Logger      │
│  ├── Raw Body Parser (/api/v1/webhooks/razorpay ONLY)                     │
│  ├── JSON Parser + Cookie Parser + NoSQL Sanitizer                        │
│  ├── Auth & RBAC Guard (JWT Access/Refresh HTTP-Only Cookies)             │
│  ├── Multer + Magic-Byte File Validator (Images -> Cloudinary)            │
│  ├── Domain Services (Pricing, Availability Lock, Payment, Meeting, Mail) │
│  └── Background Job: Hold Expiry Sweeper (every 60s)                      │
└───┬───────────────────────┬──────────────────────────┬──────────────────┘
    │                       │                          │
    ▼                       ▼                          ▼
┌────────────────┐   ┌──────────────┐   ┌───────────────────────────────────┐
│ MongoDB Atlas  │   │  Cloudinary  │   │ External Gateways                 │
│ (11 Collections│   │  (CDN & Auto │   │ • Razorpay Orders / Verify / Hook │
│  ACID Txns)    │   │   f_auto/q)  │   │ • Nodemailer SMTP                 │
└────────────────┘   └──────────────┘   └───────────────────────────────────┘
```

### 3.3 Core Architectural Flows
1. **Transactional Booking Hold Flow:** Customer submits validated booking form → `availabilityService` clears any expired holds in range `[startDate, endDate]`, checks for remaining conflicts, and inserts `temporary_hold` documents in `availability` (enforced by unique `date` index) alongside a `pending_hold` document in `bookings` inside one MongoDB transaction → returns `bookingCode`, `holdExpiresAt`, and server-calculated `pricing`.
2. **Payment Verification & Idempotent Webhook Reconciliation:**
   - Primary Path: `POST /api/v1/payments/create-order` creates Razorpay order in paise (`advanceAmount * 100`). Customer pays via Razorpay Checkout JS → `POST /api/v1/payments/verify` verifies `HMAC-SHA256` signature via `crypto.timingSafeEqual`, flips `payments.status = "captured"`, `bookings.status = "confirmed"`, and `availability.status = "booked"` transactionally, then dispatches emails asynchronously.
   - Fallback/Async Path: `POST /api/v1/webhooks/razorpay` verifies raw body `X-Razorpay-Signature` and deduplicates by `x-razorpay-event-id` to confirm interrupted checkouts or record failures.
3. **Auth & Token Refresh Flow:** Axios `apiClient` attaches `withCredentials: true`. On `401` from an expired `accessToken`, a single-flight interceptor calls `POST /api/v1/auth/refresh` (queuing concurrent requests) and retries once before redirecting to `/admin/login`.

---

## 4. Complete Project Folder Structure

```text
virat_palace/
├── prd.md                                  # Existing PRD (Read-only)
├── design-preference/                      # Existing Stitch exports (Read-only)
├── implementation_plan.md                  # This architecture document
├── .gitignore
├── package.json                            # Optional root workspace scripts (dev, test, lint)
│
├── client/                                 # Frontend Application (React + Vite + Tailwind)
│   ├── index.html                          # Google Fonts (Cormorant Garamond, Lato, Spline Sans Mono, Material Symbols)
│   ├── package.json
│   ├── vite.config.js                      # Build chunking, proxy /api -> localhost:5000 in dev
│   ├── tailwind.config.js                  # Exact Stitch theme tokens
│   ├── postcss.config.js
│   ├── .env.example                        # VITE_API_BASE_URL, VITE_APP_NAME
│   ├── public/
│   │   ├── robots.txt
│   │   └── favicon.svg
│   ├── tests/                              # Frontend Unit & Component Tests (Vitest + RTL)
│   │   ├── setup.js
│   │   ├── components/
│   │   │   ├── AvailabilityCalendar.test.jsx
│   │   │   └── PriceBreakdownCard.test.jsx
│   │   └── pages/
│   │       └── BookingPage.test.jsx
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                         # RouterProvider + Context providers + ErrorBoundary
│       ├── index.css                       # Tailwind directives + reduced-motion + tabular-nums helpers
│       ├── config/
│       │   ├── api.js                      # Endpoint path constants & Axios configuration
│       │   └── constants.js                # Enums (9 gallery categories, 10 amenity categories, status styles)
│       ├── context/
│       │   ├── AuthContext.jsx             # Owner session state, login/logout/refresh hydration
│       │   └── SettingsContext.jsx         # Global public settings hydration (contacts, address, policies)
│       ├── hooks/
│       │   ├── useAvailability.js          # Monthly calendar fetch & date-range validation
│       │   ├── useBookingCountdown.js      # Live MM:SS hold expiry timer
│       │   ├── useDebounce.js
│       │   └── useDocumentMeta.js          # Dynamic SEO title, meta description & JSON-LD
│       ├── layouts/
│       │   ├── PublicLayout.jsx            # Sticky Header + Main + Royal Navy Footer
│       │   └── AdminLayout.jsx             # Collapsible Sidebar + Topbar + Protected Outlet
│       ├── services/
│       │   ├── apiClient.js                # Axios instance, credentials, 401 refresh queue, error normalization
│       │   ├── authService.js
│       │   ├── publicService.js            # Settings, events, gallery, amenities, pricing/calculate
│       │   ├── availabilityService.js
│       │   ├── bookingService.js
│       │   ├── paymentService.js
│       │   ├── meetingService.js
│       │   └── adminService.js             # Analytics, customers, audit logs, CRUD endpoints
│       ├── utils/
│       │   ├── formatCurrency.js           # INR ₹ formatter + "To be configured by owner" helper
│       │   ├── formatDate.js               # DD MMM YYYY & YYYY-MM-DD IST helpers
│       │   ├── sanitizeText.js
│       │   └── loadRazorpay.js             # Idempotent Razorpay Checkout script loader
│       ├── validations/
│       │   ├── bookingSchema.js            # Client-side Zod schema mirroring backend
│       │   └── meetingSchema.js
│       ├── components/
│       │   ├── common/
│       │   │   ├── Button.jsx              # Primary, Secondary, Tertiary, Icon variants (Stitch)
│       │   │   ├── Card.jsx                # Elevated, Action, Interactive variants (Stitch)
│       │   │   ├── Badge.jsx               # Status pills (Available, Booked, Hold, Blocked) & numeric badges
│       │   │   ├── Modal.jsx               # Focus-trapped accessible modal
│       │   │   ├── Input.jsx / Select.jsx / Textarea.jsx
│       │   │   ├── Loader.jsx              # Skeletons & Spinner
│       │   │   ├── EmptyState.jsx
│       │   │   ├── ConfigurableValue.jsx   # Renders value or dignified "To be configured by owner" badge
│       │   │   ├── ProtectedRoute.jsx      # Guards /admin/* routes
│       │   │   └── ToastProvider.jsx
│       │   ├── navigation/
│       │   │   ├── Navbar.jsx              # Desktop nav + mobile slide-over drawer
│       │   │   ├── Footer.jsx
│       │   │   └── AdminSidebar.jsx
│       │   ├── calendar/
│       │   │   ├── AvailabilityCalendar.jsx
│       │   │   └── CalendarLegend.jsx
│       │   ├── gallery/
│       │   │   ├── GalleryGrid.jsx
│       │   │   └── LightboxModal.jsx       # Keyboard + swipe lightbox
│       │   ├── booking/
│       │   │   ├── QuickAvailabilityBar.jsx
│       │   │   ├── PriceBreakdownCard.jsx
│       │   │   ├── HoldCountdownTimer.jsx
│       │   │   └── BookingReceiptCard.jsx
│       │   └── admin/
│       │       ├── KpiCard.jsx
│       │       ├── DataTable.jsx
│       │       ├── ImageUploader.jsx       # Multi-file preview + size/type check
│       │       ├── RichPolicyEditor.jsx
│       │       └── PriceSimulator.jsx
│       └── pages/
│           ├── public/                     # 12 Public Pages + 404
│           │   ├── HomePage.jsx
│           │   ├── AboutPage.jsx
│           │   ├── GalleryPage.jsx
│           │   ├── FacilitiesPage.jsx
│           │   ├── EventsPricingPage.jsx
│           │   ├── BookingPage.jsx
│           │   ├── OwnerProfilePage.jsx
│           │   ├── ScheduleMeetingPage.jsx
│           │   ├── ContactPage.jsx
│           │   ├── PrivacyPolicyPage.jsx
│           │   ├── TermsPage.jsx
│           │   ├── CancellationPolicyPage.jsx
│           │   └── NotFoundPage.jsx
│           └── admin/                      # Auth + 12 Dashboard Screens
│               ├── AdminLoginPage.jsx
│               ├── ForgotPasswordPage.jsx
│               ├── ResetPasswordPage.jsx
│               ├── DashboardOverviewPage.jsx
│               ├── BookingsManagementPage.jsx
│               ├── BookingCalendarAdminPage.jsx
│               ├── PricingManagementPage.jsx
│               ├── GalleryManagementPage.jsx
│               ├── FacilitiesManagementPage.jsx
│               ├── MeetingsManagementPage.jsx
│               ├── PaymentsManagementPage.jsx
│               ├── CustomersDirectoryPage.jsx
│               ├── WebsiteSettingsPage.jsx
│               ├── OwnerProfileAdminPage.jsx
│               └── AuditLogsPage.jsx
│
└── server/                                 # Backend API (Node.js + Express + Mongoose)
    ├── package.json
    ├── .env.example
    ├── src/
    │   ├── server.js                       # Bootstraps DB, starts Express server, registers hold-expiry cron/interval
    │   ├── app.js                          # Express pipeline: raw webhook route, Helmet, CORS, rate-limit, /api/v1
    │   ├── config/
    │   │   ├── env.js                      # Zod-validated environment variables (fail-fast on boot)
    │   │   ├── db.js                       # MongoDB Atlas connection + sanitizeFilter config
    │   │   ├── cloudinary.js               # Cloudinary v2 SDK instance
    │   │   ├── razorpay.js                 # Razorpay SDK instance
    │   │   ├── mailer.js                   # Nodemailer SMTP transporter + verify helper
    │   │   └── logger.js                   # Structured Pino logger
    │   ├── models/                         # 11 Mongoose Models
    │   │   ├── User.js
    │   │   ├── Event.js
    │   │   ├── PricingRule.js
    │   │   ├── Amenity.js
    │   │   ├── GalleryImage.js
    │   │   ├── Booking.js
    │   │   ├── Availability.js
    │   │   ├── Payment.js
    │   │   ├── Meeting.js
    │   │   ├── Setting.js
    │   │   └── AuditLog.js
    │   ├── validations/                    # Zod Request Schemas
    │   │   ├── authValidation.js
    │   │   ├── eventValidation.js
    │   │   ├── galleryValidation.js
    │   │   ├── amenityValidation.js
    │   │   ├── pricingValidation.js
    │   │   ├── availabilityValidation.js
    │   │   ├── bookingValidation.js
    │   │   ├── paymentValidation.js
    │   │   ├── meetingValidation.js
    │   │   └── settingsValidation.js
    │   ├── middleware/
    │   │   ├── authMiddleware.js           # Verify accessToken cookie + owner role guard
    │   │   ├── validateMiddleware.js       # Zod parser for body, query, params
    │   │   ├── uploadMiddleware.js         # Multer memoryStorage + MIME & magic-byte validator
    │   │   ├── sanitizeMiddleware.js       # NoSQL operator ($/.) stripping
    │   │   ├── rateLimitMiddleware.js      # Tiered rate limiters
    │   │   └── errorMiddleware.js          # AppError class + global JSON error handler
    │   ├── services/                       # Core Business Logic Layer
    │   │   ├── authService.js
    │   │   ├── pricingService.js           # Authoritative day-by-day rate & breakdown engine
    │   │   ├── availabilityService.js      # Transactional locks, block/unblock, expired hold cleanup
    │   │   ├── bookingService.js           # Hold creation, manual bookings, status transitions, code gen
    │   │   ├── paymentService.js           # Razorpay order, timingSafeEqual verify, webhook idempotency
    │   │   ├── meetingService.js           # Slot availability, overlap guard, approve/reject/reschedule
    │   │   ├── cloudinaryService.js        # Stream upload with transformations & destroy
    │   │   ├── emailService.js             # Branded HTML templates + non-blocking SMTP dispatch
    │   │   ├── analyticsService.js         # KPI & customer directory MongoDB aggregations
    │   │   └── auditService.js             # Sanitized audit log persistence
    │   ├── controllers/                    # Thin HTTP handlers (parse req -> call service -> send response)
    │   │   ├── authController.js
    │   │   ├── eventController.js
    │   │   ├── galleryController.js
    │   │   ├── amenityController.js
    │   │   ├── pricingController.js
    │   │   ├── availabilityController.js
    │   │   ├── bookingController.js
    │   │   ├── paymentController.js
    │   │   ├── webhookController.js
    │   │   ├── meetingController.js
    │   │   ├── settingsController.js
    │   │   └── adminController.js
    │   ├── routes/
    │   │   ├── index.js                    # Mounts all /api/v1 sub-routers
    │   │   ├── authRoutes.js
    │   │   ├── eventRoutes.js
    │   │   ├── galleryRoutes.js
    │   │   ├── amenityRoutes.js
    │   │   ├── pricingRoutes.js
    │   │   ├── availabilityRoutes.js
    │   │   ├── bookingRoutes.js
    │   │   ├── paymentRoutes.js
    │   │   ├── webhookRoutes.js
    │   │   ├── meetingRoutes.js
    │   │   ├── settingsRoutes.js
    │   │   └── adminRoutes.js
    │   ├── utils/
    │   │   ├── apiResponse.js              # Standardized success/error envelope builders
    │   │   ├── AppError.js                 # Typed operational error with HTTP status & error code
    │   │   ├── dateUtils.js                # IST date normalization, inclusive date enumeration
    │   │   ├── cryptoUtils.js              # HMAC verification, token hashing
    │   │   └── emailTemplates.js           # Royal Navy / Champagne Gold / Ivory HTML builders
    │   ├── jobs/
    │   │   └── expireHoldsJob.js           # Periodic interval releasing expired holds
    │   └── seeds/
    │       └── seedInitialData.js          # CLI script: creates owner, 8 unpriced events, default settings
    └── tests/                              # Backend Unit & Integration Tests (Vitest / Supertest)
        ├── setup.js                        # MongoDB Memory Replica Set harness
        ├── unit/
        │   ├── pricingService.test.js
        │   └── cryptoUtils.test.js
        └── integration/
            ├── auth.test.js
            ├── bookingConflict.test.js
            ├── paymentWebhook.test.js
            └── meetingConflict.test.js
```

---

## 5. Frontend & Backend Responsibilities

| Concern | Frontend Responsibility (`client/`) | Backend Responsibility (`server/`) |
| :--- | :--- | :--- |
| **Pricing & Discounts** | Requests live estimate via `POST /pricing/calculate`; displays itemized breakdown & INR formatting; disables checkout if unconfigured. | **Single source of truth.** Evaluates event base rates, weekday/weekend/seasonal/special rules, amenities, discounts, and taxes; ignores any client-submitted prices. |
| **Date Availability** | Renders monthly calendar with color-coded statuses; prevents selecting disabled dates or spanning unavailable ranges in UI. | Enforces unique `availability.date` locks inside MongoDB ACID transactions; lazily and periodically expires stale holds. |
| **Booking & Hold** | Guides 4-step workflow, collects validated form fields, displays live hold countdown timer. | Generates unique `VP-YYYY-XXXX` booking code, locks dates for `bookingHoldMinutes`, enforces state transitions. |
| **Payments (Razorpay)** | Loads Razorpay Checkout JS dynamically using public `razorpayKeyId`; posts signature payload to `/payments/verify`. | Holds `RAZORPAY_KEY_SECRET` & `RAZORPAY_WEBHOOK_SECRET`; creates orders in paise; performs `timingSafeEqual` HMAC verification & idempotent webhook reconciliation. |
| **Media (Cloudinary)** | Validates file size (`<= 5 MB`) and image preview before upload; renders responsive transformed URLs. | Validates MIME + magic bytes via Multer; uploads to categorized Cloudinary folders; deletes Cloudinary assets on record removal. |
| **Authentication** | Maintains `AuthContext` via `/auth/me`; handles silent refresh on `401`; protects `/admin/*` routes. | Issues/rotates `httpOnly`, `Secure` JWT cookies; hashes passwords (`bcryptjs`); handles forgot/reset password tokens; blocks any public registration. |
| **Configuration & SEO** | Hydrates `SettingsContext` once on app load; renders `"To be configured by owner"` fallback cleanly; sets per-route SEO meta & JSON-LD. | Stores singleton `settings`; exposes safe `/settings/public` projection without exposing internal/admin metadata. |

---

## 6. Database Collection Planning

MongoDB Atlas Replica Set with Mongoose `timestamps: true` on all 11 collections:

| Collection | Primary Purpose | Key Fields & References | Critical Indexes |
| :--- | :--- | :--- | :--- |
| **`users`** | Owner account(s) | `name`, `email`, `passwordHash` (`select: false`), `role` (`"owner"`), `phone`, `bio`, `avatar`, `refreshTokenHash`, `passwordResetTokenHash`, `passwordResetExpiresAt` | `{ email: 1 }` unique |
| **`events`** | Supported celebration types | `name`, `slug`, `description`, `basePrice` (`null` initially), `isPriceConfigured`, `defaultCapacity`, `includedHighlights[]`, `coverImage`, `displayOrder`, `isActive` | `{ slug: 1 }` unique; `{ isActive: 1, displayOrder: 1 }` |
| **`pricingRules`** | Dynamic date & discount adjustments | `name`, `ruleType` (`weekday_weekend`, `seasonal`, `special_date`, `discount`), `eventIds[]` (ref `events`), `adjustmentType`, `value`, `daysOfWeek[]`, `startDate`, `endDate`, `minDays`, `priority`, `isStackable`, `isPubliclyVisible`, `isActive` | `{ isActive: 1, ruleType: 1, startDate: 1, endDate: 1 }` |
| **`amenities`** | Facilities & inventory items | `name`, `slug`, `category` (10 PRD categories), `description`, `quantity`, `unitLabel`, `images[]`, `availabilityStatus`, `chargeType` (`included`, `flat`, `per_day`, `per_unit`), `additionalCharge`, `isSelectableInBooking`, `isActive` | `{ slug: 1 }` unique; `{ isActive: 1, category: 1, displayOrder: 1 }` |
| **`gallery`** | Categorized venue photos | `title`, `caption`, `altText`, `category` (9 strict categories), `imageUrl`, `publicId`, `width`, `height`, `isFeatured`, `displayOrder`, `isActive`, `uploadedBy` (ref `users`) | `{ publicId: 1 }` unique; `{ category: 1, isActive: 1, displayOrder: 1 }` |
| **`bookings`** | Customer & manual bookings | `bookingCode`, `source` (`online`, `owner_manual`), `customer{}`, `eventId` (ref `events`), `startDate`, `endDate`, `totalDays`, `expectedGuests`, `selectedAmenities[]`, `pricing{ dailyBreakdown, baseSubtotal, amenitiesTotal, discountAmount, taxAmount, isCustomQuotation, totalAmount, advanceAmount, amountPaid, remainingBalance }`, `status`, `paymentStatus`, `holdExpiresAt` | `{ bookingCode: 1 }` unique; `{ status: 1, holdExpiresAt: 1 }`; `{ startDate: 1, endDate: 1 }`; `{ "customer.email": 1 }`; `{ "customer.mobile": 1 }` |
| **`availability`** | Atomic date-lock ledger | `date` (`YYYY-MM-DD`), `status` (`booked`, `temporary_hold`, `blocked`), `bookingId` (ref `bookings`), `holdExpiresAt`, `blockReason`, `updatedBy` | **`{ date: 1 }` UNIQUE** (concurrency lock); `{ bookingId: 1 }`; `{ status: 1, holdExpiresAt: 1 }` |
| **`payments`** | Payment & refund transactions | `bookingId` (ref `bookings`), `bookingCode`, `paymentMode`, `paymentType`, `amount`, `currency`, `razorpayOrderId`, `razorpayPaymentId`, `razorpaySignature`, `status`, `failureReason`, `webhookEventsProcessed[]`, `paidAt`, `recordedBy` | `{ bookingId: 1, createdAt: -1 }`; `{ razorpayOrderId: 1 }` sparse unique; `{ razorpayPaymentId: 1 }` sparse unique |
| **`meetings`** | Owner visit appointments | `meetingCode`, `customerName`, `phone`, `email`, `preferredDate`, `preferredTimeSlot`, `scheduledDate`, `scheduledTimeSlot`, `purpose`, `message`, `status`, `rescheduleHistory[]` | `{ meetingCode: 1 }` unique; partial unique `{ scheduledDate: 1, scheduledTimeSlot: 1 }` where `status: "approved"` |
| **`settings`** | Singleton venue & policy config | `key: "main"`, `venueName`, `tagline`, `address{}` (fixed `Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India`), `contact{}`, `ownerPublicProfile{}`, `venueSpecs{}`, `bookingConfig{}`, `legalPolicies{}` | `{ key: 1 }` unique |
| **`auditLogs`** | Immutable activity & security log | `actorId`, `actorType`, `action`, `entityType`, `entityId`, `summary`, `metadata`, `ipAddress`, `userAgent` | `{ createdAt: -1 }`; `{ entityType: 1, entityId: 1 }`; `{ action: 1 }` |

> **Customer Records Design Note:** `GET /api/v1/admin/customers` aggregates distinct customers dynamically across `bookings` and `meetings` (grouped by normalized phone/email) via MongoDB aggregation pipeline, avoiding stale duplicate customer documents.

---

## 7. API Module Planning (`/api/v1`)

All endpoints return `{ success, message, data, meta? }` on success and `{ success: false, message, error: { code, details? } }` on error.

| Module & Base Path | Public Endpoints | Owner-Protected Endpoints (`requireOwner`) | Key Middleware & Notes |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /health` | — | Checks DB `readyState` |
| **Auth** (`/auth`) | `POST /login`, `POST /refresh`, `POST /forgot-password`, `POST /reset-password` | `POST /logout`, `GET /me`, `PATCH /change-password` | Strict rate limit on `login`, `forgot-password`, `reset-password` |
| **Events** (`/events`) | `GET /` (active events) | `GET /admin`, `POST /`, `PATCH /:id`, `DELETE /:id` | Multipart cover image optional; prevents deleting event with active bookings |
| **Gallery** (`/gallery`) | `GET /` (`category`, `featured`, `page`, `limit`) | `GET /admin`, `POST /`, `PATCH /:id`, `DELETE /:id` | Multer up to 10 images (`5 MB` each), magic-byte check, Cloudinary sync |
| **Amenities** (`/amenities`) | `GET /` (`category`, `selectableOnly`) | `GET /admin`, `POST /`, `PATCH /:id`, `DELETE /:id` | Supports multi-image upload + dynamic charge config |
| **Pricing** (`/pricing`) | `GET /rules/public`, `POST /calculate` | `GET /rules`, `POST /rules`, `PATCH /rules/:id`, `DELETE /rules/:id` | `/calculate` returns `422 PRICING_NOT_CONFIGURED` if base/advance unset |
| **Availability** (`/availability`) | `GET /?month=YYYY-MM`, `GET /check` | `POST /block`, `POST /unblock` | Lazily purges expired holds before returning status map |
| **Bookings** (`/bookings`) | `POST /hold`, `GET /status/:bookingCode` | `GET /`, `GET /:id`, `POST /manual`, `PATCH /:id/status`, `PATCH /:id/quotation` | `POST /hold` rate-limited; runs inside MongoDB transaction (`409` on conflict) |
| **Payments** (`/payments`) | `POST /create-order`, `POST /verify` | `GET /`, `POST /offline`, `POST /:id/refund` | `verify` validates HMAC + transactionally confirms booking & availability |
| **Webhooks** (`/webhooks`) | `POST /razorpay` (HMAC signature verified) | — | Mounted with `express.raw({ type: "application/json" })` **before** `express.json()` |
| **Meetings** (`/meetings`) | `GET /available-slots`, `POST /` | `GET /`, `PATCH /:id/approve`, `PATCH /:id/reject`, `PATCH /:id/reschedule` | `POST /` rate-limited; `approve` & `reschedule` enforce slot conflict guard (`409`) |
| **Settings & Admin** (`/settings`, `/admin`) | `GET /settings/public` | `GET /settings`, `PATCH /settings`, `PATCH /settings/owner-photo`, `GET /admin/analytics`, `GET /admin/customers`, `GET /admin/audit-logs` | Every mutation writes an entry to `auditLogs` |

---

## 8. Reusable UI Components & Screen Inventory

### 8.1 Reusable UI Components (Stitch-Aligned)
- **Layout & Navigation:** `PublicLayout`, `AdminLayout`, `Navbar` (with active gold underline & mobile drawer), `Footer`, `AdminSidebar`.
- **Core Primitives:**
  - `Button` (`primary` Royal Navy, `secondary` Champagne Gold with `#17243A` text, `tertiary` Ivory/White bordered, `danger` Crimson, `icon` 44×44px target).
  - `Card` (`elevated`, `action` with bordered footer actions, `interactive` hover border/transform).
  - `Badge` (semantic availability status dots + numeric count pills).
  - `Modal` (ESC close, backdrop click, focus trap, `300ms` surface-enter transition).
  - `ConfigurableValue` (renders value when configured, or tasteful `"To be configured by owner"` fallback—prevents dead `tel:`/`mailto:`/`wa.me` links).
- **Domain Widgets:**
  - `AvailabilityCalendar` + `CalendarLegend` (keyboard accessible grid, single/range selection, blocks invalid spans).
  - `QuickAvailabilityBar` (Home page date + event launcher into `/booking`).
  - `PriceBreakdownCard` (expandable daily breakdown, add-ons, discount, advance vs. balance).
  - `HoldCountdownTimer` (live timer synced to server `holdExpiresAt`, handles expiration cleanly).
  - `LightboxModal` (Gallery full-screen image viewer with arrow keys & swipe).
  - `ImageUploader` (Admin drag-drop/multi-select with client `<= 5 MB` and MIME check).

### 8.2 Complete Screen Inventory (27 Routes)
- **Public Routes (13):** `/` (Home), `/about`, `/gallery`, `/facilities`, `/events-pricing`, `/booking`, `/owner-profile`, `/schedule-meeting`, `/contact`, `/privacy-policy`, `/terms-and-conditions`, `/cancellation-refund-policy`, `*` (404 Not Found).
- **Admin Auth Routes (3):** `/admin/login`, `/admin/forgot-password`, `/admin/reset-password`.
- **Protected Owner Dashboard Routes (12):** `/admin` (Overview & Analytics), `/admin/bookings`, `/admin/calendar`, `/admin/pricing`, `/admin/gallery`, `/admin/facilities`, `/admin/meetings`, `/admin/payments`, `/admin/customers`, `/admin/settings`, `/admin/profile`, `/admin/audit-logs`.

---

## 9. Implementation Phases (Phases 1–9)

### Phase 1: Project Initialization and Configuration
- Initialize `client/` (React + Vite + Tailwind CSS + React Router + Axios + Zod) and `server/` (Node.js + Express + Mongoose + Zod + Pino).
- Configure `.gitignore`, `.env.example` templates for both apps, ESLint/Prettier formatting, Vite API dev proxy, and root scripts.
- Verify MongoDB Atlas Replica Set connection, Cloudinary SDK init, Razorpay SDK init, and Nodemailer SMTP verification.

### Phase 2: Frontend Design System and Reusable Components
- Codify all Stitch tokens (`colors`, `fontFamily`, `fontSize`, `spacing`, `borderRadius`, `transitionDuration`) in `client/tailwind.config.js` and load Google Fonts + Material Symbols in `client/index.html`.
- Build `PublicLayout`, `Navbar` (with mobile drawer), `Footer`, and core Stitch primitives (`Button`, `Card`, `Badge`, `Modal`, form controls, `Loader`, `EmptyState`, `ConfigurableValue`, `ToastProvider`).
- Build `SettingsContext` and `apiClient` (Axios with `withCredentials: true` and error normalizer).

### Phase 3: Public Website Pages
- Implement all 12 public pages + `NotFoundPage` matching the Stitch Royal Hospitality aesthetic:
  - Home Page (Hero, Credentials Strip, Quick Availability Bar, About teaser, Featured Gallery, Events grid, Facilities grid, Royal Navy Promise band, Optional Owner-configured Testimonials, CTA Banner).
  - About, Photo Gallery (9 categories + `LightboxModal`), Facilities & Amenities (10 categories + add-on indicator), Events & Pricing (8 event types + interactive Price Estimator), Owner Profile, Contact Us (Yaduvansh Nagar, Shikohabad + configurable Google Maps), and the 3 Legal Policy pages.
- Wire dynamic SEO (`useDocumentMeta` + JSON-LD `EventVenue`) and ensure all unconfigured business data safely displays `"To be configured by owner"`.

### Phase 4: Backend API and MongoDB Integration
- Implement all 11 Mongoose models with strict validations, enums, and unique/compound/partial indexes.
- Implement `seedInitialData.js` (idempotent CLI script seeding initial owner user from env, 8 event shells with `basePrice: null`, and singleton `settings`).
- Build core middleware (`validateMiddleware`, `sanitizeMiddleware`, `uploadMiddleware` with magic-byte check, `rateLimitMiddleware`, `errorMiddleware`) and `auditService`.
- Implement Events, Gallery (with Cloudinary upload/destroy), Amenities, Pricing Rules, and Settings CRUD APIs + `/api/v1/health`.

### Phase 5: Owner Authentication and Admin Dashboard
- Implement `authService` & `authRoutes` (`login`, `logout`, `refresh`, `me`, `forgot-password`, `reset-password`, `change-password`) using `bcryptjs` and HTTP-only JWT cookies.
- Wire Axios 401 refresh interceptor and `ProtectedRoute` + `AuthContext`.
- Build `AdminLayout`, `AdminSidebar`, and core Admin screens: Login/Password Reset, Overview & Analytics, Pricing Management (with `PriceSimulator`), Gallery Management, Facilities Management, Website Settings (5 tabs), Owner Profile Management, Customer Records, and Audit Logs.

### Phase 6: Booking and Availability System
- Implement `pricingService` (authoritative day-by-day calculation), `availabilityService` (transactional locks + lazy expiry + `expireHoldsJob` every 60s), and `bookingService` (`POST /bookings/hold`, `POST /bookings/manual`, status transitions, custom quotations).
- Build public `AvailabilityCalendar` + 4-step `/booking` workflow (Customer Booking Form, `PriceBreakdownCard`, `HoldCountdownTimer`, `BookingReceiptCard`).
- Build Admin `/admin/bookings` (table, detail drawer, manual booking modal, custom quotation editor, status actions) and `/admin/calendar` (block/unblock dates & click-to-inspect).

### Phase 7: Razorpay Payment Integration
- Implement `paymentService`: `create-order`, `verify` (`timingSafeEqual` HMAC + transactional booking confirmation), `POST /webhooks/razorpay` (raw body signature verification + event ID idempotency + expired-hold conflict detection), offline payment recording, and owner-initiated refund support.
- Integrate `loadRazorpay.js` and Razorpay Checkout modal on `/booking` with retry handling and booking status lookup (`/bookings/status/:bookingCode`).
- Build Admin `/admin/payments` transaction ledger and reconciliation views.

### Phase 8: Meeting Scheduling and Email Notifications
- **Status: Completed & Verified (2026-12-15)**
- Implement `meetingService` / `meetingController` (configured daily slots, real-time `available-slots`, overlap conflict prevention via partial unique index, approve/reject/reschedule workflows).
- Build public `/schedule-meeting` page and Admin `/admin/meetings` management page.
- Implement `emailService` + branded HTML email templates (`emailTemplates.js`) covering all 8 customer and 5 owner notification triggers.
- Integrate Cloudinary `v2` image uploads (`virat-palace/gallery`, `virat-palace/amenities`, `virat-palace/profile`, `virat-palace/events`) with Multer magic-byte checks, asset deletion cleanup, and reusable admin `ImageUploadField`.
- **Verification Summary:**
  - Cloudinary live Admin API `ping`, dedicated test-folder (`virat-palace/verification-temp`) temporary upload/verify, and asset deletion (`404` confirmed) — **PASS**.
  - SMTP live authentication and single owner test email (`250 2.0.0 OK`) — **PASS**.
  - Test-environment isolation guard (`env.isolation.test.js`), backend integration tests (`5/5` files, `25/25` tests passing), and frontend production build (`0` errors) — **PASS**.
  - Phase 9 deployment not yet started.

### Phase 9: Security, Testing and Deployment
- **Batches 9A & 9B Status: Completed & Verified (2026-12-15) | Batches 9C & 9D Status: Pending Owner Approval**
- Security hardening completed (`server/src/app.js`, `env.js`, `db.js`, `server.js`): Helmet CSP covering Cloudinary & Razorpay Checkout, multi-origin CORS allowlist, connection pooling (`maxPoolSize: 10`), and global fatal rejection/exception cleanup.
- SEO & deployment blueprints prepared locally without touching cloud hosts: `client/public/favicon.svg`, `client/public/sitemap.xml`, OpenGraph meta tags in `client/index.html`, Vercel first-party `/api/v1` proxy & security headers (`client/vercel.json`), Render Starter blueprint (`render.yaml`), and `DEPLOYMENT_GUIDE.md`.
- Verification results: `30/30` backend integration & security tests passing (`server/tests/`), `6/6` frontend unit/component tests passing (`client/tests/`), `68/68` backend JS syntax checks clean, `vite build` (`0` errors, `0` secrets/live-keys in `client/dist`), and mobile (`360px`) / tablet (`768px`) / desktop (`1280px`) responsive + keyboard focus audit clean.
- **Pending Owner Approval (Batches 9C & 9D):** Initialize private GitHub repository, provision Render Starter (`$7/mo`) & Vercel, configure MongoDB Atlas network access/backups, register Razorpay Test Mode webhook, and execute post-deploy HTTPS smoke checks (Razorpay remains strictly in Test Mode).

---

## 10. Dependencies & Tooling

### 10.1 Frontend (`client/package.json`)
| Package | Purpose |
| :--- | :--- |
| `react`, `react-dom` | Core UI runtime (v18+) |
| `react-router-dom` | Public & protected `/admin/*` client routing (v6+) |
| `axios` | HTTP client with `withCredentials` and refresh interceptors |
| `zod` | Client-side form validation aligned with backend schemas |
| `lucide-react` *(optional fallback)* / Google Material Symbols | Crisp UI icons (Material Symbols loaded per Stitch spec) |
| **Dev:** `vite`, `@vitejs/plugin-react`, `tailwindcss`, `postcss`, `autoprefixer`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `eslint` | Build tooling, Tailwind styling, unit/component testing |

### 10.2 Backend (`server/package.json`)
| Package | Purpose |
| :--- | :--- |
| `express` | REST API server |
| `mongoose` | MongoDB Atlas ODM + ACID transaction support |
| `zod` | Strict schema validation & payload stripping |
| `jsonwebtoken`, `cookie-parser`, `bcryptjs` | JWT authentication via HTTP-only cookies & password hashing |
| `razorpay` | Official Razorpay Node SDK |
| `cloudinary`, `multer`, `file-type` | Secure memory-buffered upload, magic-byte check & CDN storage |
| `nodemailer` | SMTP transactional emails |
| `helmet`, `cors`, `express-rate-limit` | HTTP security headers, origin allowlist, abuse protection |
| `pino`, `pino-http` | High-performance structured logging |
| `dotenv` | Local environment loading |
| **Dev:** `nodemon`, `vitest`, `supertest`, `mongodb-memory-server`, `eslint` | Local dev reload & isolated Replica Set integration tests |

---

## 11. Testing Strategy

### 11.1 Automated Backend Tests (`server/tests/` — Vitest + Supertest + `MongoMemoryReplSet`)
1. **Unit Tests:**
   - `pricingService`: Single-day, multi-day, priority stacking (`special_date > seasonal > weekday_weekend`), amenity charge types (`flat`, `per_day`, `per_unit`), discount clamping (`>= 0`), and `422` error on unconfigured prices.
   - `cryptoUtils`: Valid vs. tampered Razorpay checkout signatures and webhook HMAC signatures.
2. **Concurrency & Double-Booking Integration Tests:**
   - Fire `Promise.all` with two simultaneous `POST /api/v1/bookings/hold` requests for overlapping date ranges → assert exactly **one `201`** and **one `409`**, and `availability` holds only one record per date.
   - Verify expired holds automatically release dates and allow subsequent bookings.
   - Verify owner manual block fails (`409`) on confirmed/held dates.
3. **Payment & Webhook Idempotency Tests:**
   - Tampered signature on `POST /payments/verify` returns `400` and keeps booking `pending_hold`.
   - `payment.failed` webhook marks payment `failed` without confirming booking.
   - Replaying identical `payment.captured` webhook payload twice with same `x-razorpay-event-id` confirms booking once, sends email once, and creates no duplicate payment records.
   - Late `payment.captured` after hold expiry when dates were taken by another booking flags `expired_conflict` and `refund_required` without double-booking.
4. **Authentication, RBAC & Meeting Conflict Tests:**
   - Verify unauthenticated calls to all `/admin/*` and mutation routes return `401`.
   - Verify password reset token expiry/single-use and refresh token invalidation.
   - Verify approving two meetings for the same `(scheduledDate, scheduledTimeSlot)` returns `409`.

### 11.2 Frontend & End-to-End Verification (`client/tests/` + Manual QA)
- **Component Tests (Vitest + React Testing Library):**
  - `AvailabilityCalendar`: Prevents selecting booked/blocked/held dates and rejects range spans containing unavailable dates.
  - `PriceBreakdownCard` & `ConfigurableValue`: Displays `"To be configured by owner"` cleanly without `NaN` or `undefined` when prices/contacts are unset.
  - `BookingPage`: Form Zod validation errors (invalid Indian mobile, email, unchecked policy consent).
- **Responsive, Accessibility & Build Verification:**
  - Viewport smoke check at `360px` (mobile), `768px` (tablet), and `1280px` (desktop) confirming zero horizontal scroll and `>= 44px` touch targets.
  - Keyboard-only navigation across `Navbar`, `AvailabilityCalendar`, and `LightboxModal`.
  - Production `vite build` bundle inspection confirming zero occurrence of `RAZORPAY_KEY_SECRET`, `JWT_*`, or `SMTP_PASS`.
