# Product Requirements Document (PRD): Virat Palace

> **Document Version:** 1.0.0  
> **Project Name:** Virat Palace — Venue Showcase & Booking Management Platform  
> **Location:** Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India  
> **Tagline:** *"Where Every Celebration Becomes a Beautiful Memory."*  
> **Status:** Approved Blueprint for Implementation  
> **Note on Business Data:** All venue-specific commercial values (rates, advance percentages, contact phone numbers, email addresses, visiting hours, bank/tax details, and exact map coordinates) are intentionally marked as **"To be configured by owner"** and must be managed dynamically via the Owner Admin Dashboard and database settings—never hardcoded in frontend or backend source files.

---

## Table of Contents

1. [Project Overview & Executive Summary](#1-project-overview--executive-summary)
2. [Technology Stack & System Architecture](#2-technology-stack--system-architecture)
3. [Website Pages & Functional Requirements](#3-website-pages--functional-requirements)
4. [Gallery Management](#4-gallery-management)
5. [Facilities and Inventory Management](#5-facilities-and-inventory-management)
6. [Events and Pricing Management](#6-events-and-pricing-management)
7. [Booking and Availability System](#7-booking-and-availability-system)
8. [Customer Booking Form & Price Breakdown](#8-customer-booking-form--price-breakdown)
9. [Razorpay Payment Integration](#9-razorpay-payment-integration)
10. [Owner Authentication and Admin Dashboard](#10-owner-authentication-and-admin-dashboard)
11. [Schedule a Meeting](#11-schedule-a-meeting)
12. [Owner Profile and Contact](#12-owner-profile-and-contact)
13. [Email Notifications](#13-email-notifications)
14. [Database Design](#14-database-design)
15. [Backend API Structure (`/api/v1`)](#15-backend-api-structure-apiv1)
16. [Security and Production Requirements](#16-security-and-production-requirements)
17. [UI/UX Requirements & Design System](#17-uiux-requirements--design-system)
18. [Recommended Project Structure](#18-recommended-project-structure)
19. [Development Roadmap](#19-development-roadmap)
20. [Acceptance Criteria](#20-acceptance-criteria)

---

## 1. Project Overview & Executive Summary

### 1.1 Purpose
**Virat Palace** is a premier marriage home and multi-purpose event venue located in **Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India**. This project delivers a bespoke, mobile-first public web platform paired with a secure, full-featured owner management dashboard.

The platform bridges traditional Indian hospitality with modern digital convenience by enabling prospective families and event organizers to:
- Explore the venue's architecture, halls, lawns, rooms, and facilities through curated photography.
- View supported event categories and transparent, dynamically calculated pricing.
- Inspect real-time monthly date availability for single-day or multi-day celebrations.
- Submit booking requests, place temporary holds, and pay advance booking amounts securely online via Razorpay.
- Schedule in-person venue visits or consultations with the owner.

Simultaneously, the venue owner receives an authenticated private command center to control every operational aspect: calendar blocks, manual/walk-in bookings, dynamic pricing rules, inventory and facility listings, gallery media, meeting approvals, payment tracking, customer records, website configuration, and audit trails.

### 1.2 Target Personas
1. **Event Host / Family Decision-Maker (Primary Public User):** Parents, brides, grooms, and family elders in Shikohabad and nearby districts evaluating venues on mobile phones or desktops. Needs effortless navigation, clear imagery, trustworthy availability data, transparent pricing breakdowns, and simple booking/meeting flows.
2. **Corporate / Social Event Organizer:** Planners booking corporate gatherings, anniversaries, or milestone birthdays needing multi-day availability checks, itemized facility add-ons, and custom quotations.
3. **Venue Owner / Administrator (Single-Tenant Admin Role):** The owner of Virat Palace managing day-to-day inquiries, preventing double bookings between online and offline inquiries, updating seasonal/auspicious-date pricing, and overseeing payments.

### 1.3 Core Business Rules
- **Single-Venue Authority:** All date availability, pricing calculations, payment verifications, and booking confirmations are enforced server-side. Frontend calculations are strictly advisory previews; the backend is the single source of truth.
- **No Unconfigured Hardcoded Business Data:** Every configurable figure (prices, GST/taxes, advance percentage, hold expiry minutes, owner bio, phone, WhatsApp, email, visiting hours, policies) defaults to `"To be configured by owner"` or safe non-commercial placeholders until updated in the Owner Dashboard.
- **Zero Public Admin Registration:** Only the owner account(s) provisioned by a secure seed script or existing owner administration may log into `/admin`.

---

## 2. Technology Stack & System Architecture

### 2.1 Approved Technology Stack
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend Framework** | React.js (v18+) with Vite | Fast SPA bundling, component-driven UI |
| **Routing** | React Router (v6+) | Public pages, protected `/admin/*` routes, 404 handling |
| **Styling** | Tailwind CSS (v3+) | Custom theme tokens, mobile-first responsive utilities |
| **HTTP Client** | Axios | Interceptors, `withCredentials: true` for HTTP-only cookies, error normalization |
| **Backend Runtime** | Node.js (LTS v20+) & Express.js | RESTful `/api/v1` API server, middleware pipeline |
| **Database** | MongoDB Atlas with Mongoose (v8+) | Document persistence, ACID transactions for date locking, schema validation |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`) + HTTP-Only Cookies + `bcryptjs` | Stateless/refreshable secure owner sessions |
| **Payment Gateway** | Razorpay (`razorpay` Node SDK + Checkout JS) | Online advance payments, signature verification, webhooks |
| **Media Storage** | Cloudinary (`cloudinary` v2 SDK + `multer`) | Image upload, optimization (`f_auto,q_auto`), CDN delivery |
| **Email Service** | Nodemailer with SMTP | Transactional notifications for bookings, meetings, password resets |
| **Validation** | Zod (shared patterns / backend middleware + frontend form validation) | Strict schema validation and type coercion |
| **Security Middleware** | `helmet`, `cors`, `express-rate-limit`, custom NoSQL/XSS sanitization | Hardening HTTP headers, brute-force protection, origin control |
| **Deployment** | Vercel (Frontend) & Render or Railway (Backend) | Managed TLS/HTTPS, environment isolation, CI/CD |

### 2.2 High-Level Architecture Diagram
```text
┌─────────────────────────────────────────────────────────────────────────┐
│                          CLIENT (Vercel / Browser)                      │
│  React.js + Vite + Tailwind CSS + React Router + Axios                  │
│  ┌──────────────────────────────┐  ┌─────────────────────────────────┐  │
│  │ Public Website (12 Pages)    │  │ Owner Admin Dashboard (/admin)  │  │
│  │ • Gallery, Pricing, Calendar │  │ • Bookings, Calendar, Pricing   │  │
│  │ • Booking Flow & Razorpay JS │  │ • Gallery, Amenities, Meetings  │  │
│  └──────────────┬───────────────┘  └────────────────┬────────────────┘  │
└─────────────────┼───────────────────────────────────┼───────────────────┘
                  │ HTTPS (JSON + HTTP-Only Cookies)  │
                  ▼                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    BACKEND API (Render / Railway - Express)             │
│  Helmet │ CORS │ Rate Limiter │ Zod Validator │ Auth Guard │ Audit Log  │
│  /api/v1/*                                                              │
│  ├── Auth & Owner Profile          ├── Pricing Engine                   │
│  ├── Gallery & Amenities           ├── Availability & Booking Engine    │
│  ├── Razorpay Orders & Webhooks    └── Meeting Scheduler & Mailer       │
└───┬──────────────────────┬───────────────────────┬────────────────────┘
    │                      │                       │
    ▼                      ▼                       ▼
┌──────────────┐   ┌───────────────┐   ┌──────────────────────────────────┐
│ MongoDB Atlas│   │  Cloudinary   │   │ External Services                │
│ (Replica Set │   │  (CDN & Image │   │ • Razorpay API & Webhooks        │
│ Transactions)│   │  Transforms)  │   │ • SMTP Server (Nodemailer)       │
└──────────────┘   └───────────────┘   └──────────────────────────────────┘
```

---

## 3. Website Pages & Functional Requirements

All public pages share a persistent **Header** (brand emblem/logo, concise single-row navigation, primary `"Check Availability"` / `"Book Now"` CTA, mobile slide-over drawer) and **Footer** (venue address, quick links, legal links, contact/WhatsApp summary, tagline, copyright).

### 3.1 Home Page (`/`)
- **Purpose:** Create an unforgettable first impression of royal Indian hospitality and guide visitors immediately toward exploring the venue, checking dates, or scheduling a visit.
- **Sections & Functional Requirements:**
  1. **Hero Section:** Full-bleed responsive showcase image(s) from featured `Exterior` / `Interior Hall` gallery items, overlay displaying **"Virat Palace"**, tagline *"Where Every Celebration Becomes a Beautiful Memory."*, location badge (*Yaduvansh Nagar, Shikohabad, UP*), and two primary CTAs: `"Check Availability & Book"` (`/booking`) and `"Schedule a Visit"` (`/schedule-meeting`).
  2. **Quick Availability Bar:** Interactive date-range picker widget (Start Date, End Date, Event Type) that checks availability in real time via API or routes directly to `/booking` with pre-filled parameters.
  3. **About Highlights:** Brief editorial overview with key venue highlights (guest capacity, lawn/hall flexibility, parking, rooms — dynamically sourced from `settings` / `amenities`).
  4. **Signature Events Carousel/Grid:** Cards for Marriage, Engagement, Ring Ceremony, Birthday, Corporate Events, etc., sourced from `events` collection with starting price indicator (or `"To be configured by owner"` / `"Custom Quote"` if unconfigured).
  5. **Curated Photo Gallery Preview:** Grid of featured photos across categories with link to `/gallery`.
  6. **Facilities & Amenities Snapshot:** Highlight cards (AC Banquet Hall, Lush Lawn, Guest Rooms, Dedicated Kitchen, Parking, etc.) linked to `/facilities`.
  7. **Meet the Owner Teaser:** Brief introduction card with owner photo, name, and link to `/owner-profile` and `/schedule-meeting`.
  8. **Final Call-to-Action Banner:** Direct prompts to call/WhatsApp, check calendar, or schedule a meeting.
- **States:** Skeleton loaders while fetching dynamic settings/featured items; graceful fallback UI if optional sections have zero records yet.

### 3.2 About Virat Palace (`/about`)
- **Purpose:** Communicate the venue's heritage, hospitality philosophy, spatial layout, and suitability for grand weddings and intimate family celebrations.
- **Sections & Functional Requirements:**
  1. **Story & Vision:** Rich text content editable via Owner Website Settings (`settings.aboutContent`).
  2. **Venue Specifications:** Hall capacity, lawn capacity, total area, number of guest rooms, parking capacity (all configurable in `settings`; defaults to `"To be configured by owner"`).
  3. **Why Choose Virat Palace:** Value pillars (prime Yaduvansh Nagar connectivity, transparent pricing, customizable decor & catering support, dedicated owner oversight).
  4. **Location Advantage:** Accessibility notes for Shikohabad railway/highway routes (editable in settings) + link to `/contact`.

### 3.3 Photo Gallery (`/gallery`)
- **Purpose:** Showcase the physical spaces of Virat Palace cleanly without clutter.
- **Functional Requirements:**
  1. **Category Filter Bar:** Tabs/pills for `All` plus the 9 fixed categories: `Exterior`, `Interior Hall`, `Stage`, `Rooms`, `Kitchen`, `Lawn and Garden`, `Furniture`, `Decoration`, `Other`. Only active images are displayed; empty categories remain cleanly hidden or display a polite empty state.
  2. **Responsive Masonry/Grid Layout:** Optimized Cloudinary thumbnails (`w_800,f_auto,q_auto`) with lazy loading (`loading="lazy"`).
  3. **Lightbox Viewer:** Clicking any photo opens a full-screen accessible modal with high-res image, title/caption, category badge, keyboard navigation (`Left`/`Right`/`Esc`), and swipe support on touch screens.
  4. **Pagination / Load More:** Paginated API loading (`page`, `limit`) to preserve fast mobile load times.

### 3.4 Facilities and Amenities (`/facilities`)
- **Purpose:** Provide full transparency on available venue infrastructure, furnishings, and optional add-on inventory.
- **Functional Requirements:**
  1. **Dynamic Facility Cards:** Loaded from active records in the `amenities` collection.
  2. **Displayed Attributes:** Item/facility name, category badge, description, available quantity (e.g., `"200 Units"` or `"Included"`), primary thumbnail (with optional mini-gallery modal), availability badge, and pricing label (`"Included in Venue"` or `"+ ₹X (optional add-on)"` / `"Charges to be configured by owner"`).
  3. **Filter & Search:** Filter by facility type (`Furniture`, `Rooms`, `Kitchen Equipment`, `Cooling & Power`, `Parking`, `Other`) or by `Included` vs `Paid Add-On`.
  4. **CTA Integration:** Quick button to proceed to `/booking` to select optional add-ons.

### 3.5 Events and Pricing (`/events-pricing`)
- **Purpose:** Detail all celebrations hosted at Virat Palace and explain how pricing is structured.
- **Functional Requirements:**
  1. **Event Type Showcase:** Cards/tabs for `Marriage`, `Engagement`, `Birthday`, `Anniversary`, `Ring Ceremony`, `Corporate Events`, `Family Functions`, `Other Events` (all active records from `events`).
  2. **Dynamic Pricing Transparency:**
     - Displays configured base price (or `"To be configured by owner"` if not yet set).
     - Clearly explains weekday vs. weekend adjustments, peak season / auspicious-date rules, and optional add-on charges fetched from active `pricingRules` (only public-visible rules).
     - Clarifies what is included in base booking vs. optional facilities.
  3. **Interactive Price Estimator Widget:** Allows visitor to pick Event Type, Start/End Dates, and optional Add-ons to request a live backend estimate (`POST /api/v1/pricing/calculate`) before entering personal details.
  4. **Custom Quotation Note:** Explains that multi-event packages or bespoke requirements can be discussed via `/schedule-meeting` or booking request notes.

### 3.6 Booking and Availability Calendar (`/booking`)
- **Purpose:** Core conversion page where customers inspect real-time date availability, select event dates, review exact pricing, and complete advance payment.
- **Functional Requirements:**
  1. **Monthly Availability Calendar:**
     - Month/year switcher (prevents navigating to past months; supports configurable advance booking window, e.g., up to 18 months ahead).
     - Clear color-coded legend:
       - **Available** (Ivory/White with subtle border, selectable)
       - **Booked** (Royal Navy fill / disabled)
       - **Temporary Hold** (Amber/Gold warning state with `"Hold in progress"` tooltip, disabled until expiry or release)
       - **Blocked** (Muted Slate/Gray with `"Unavailable"` label, disabled)
     - Single-day click or two-click date-range selection (automatically validates that every date in the selected range `[startDate, endDate]` is `Available`—blocks spanning across `Booked`/`Blocked`/`Temporary Hold` dates are prevented with clear feedback).
  2. **Multi-Step Guided Booking Flow:**
     - Step 1: Select Event Type & Dates (with live availability validation).
     - Step 2: Select Optional Facilities/Add-ons & Review Live Backend Price Breakdown.
     - Step 3: Enter Customer Details (Section 8) & Acknowledge Terms/Cancellation Policy.
     - Step 4: Hold Created (Countdown Timer displayed) -> Razorpay Advance Payment Checkout -> Booking Confirmation Receipt Screen.

### 3.7 Owner Profile (`/owner-profile`)
- **Purpose:** Build personal trust—crucial in Indian wedding venue decisions—by introducing the venue owner directly.
- **Functional Requirements:**
  - Displays Owner Photograph (Cloudinary URL or tasteful royal monogram placeholder), Full Name, Role/Title, Short Biography, Direct Phone, Email, WhatsApp Chat CTA, Visiting Hours, and Venue Address.
  - Every field reads dynamically from `settings` / public owner profile endpoint; any unconfigured field displays `"To be configured by owner"` (or hides optional links gracefully without broken `tel:`/`mailto:`/`wa.me` links).
  - Direct CTA button: `"Schedule a Meeting with the Owner"` linking to `/schedule-meeting`.

### 3.8 Schedule a Meeting (`/schedule-meeting`)
- **Purpose:** Let prospective clients book an in-person tour or consultation with the owner without phone tag.
- **Functional Requirements:**
  - Displays owner visiting hours and location summary.
  - Date picker + dynamic Time Slot selector that fetches already-occupied slots for the chosen date from `GET /api/v1/meetings/available-slots?date=YYYY-MM-DD`, disabling unavailable slots in real time.
  - Form submission creates a pending meeting request, triggers email notifications to customer & owner, and displays a confirmation reference number.

### 3.9 Contact Us (`/contact`)
- **Purpose:** Provide all direct communication channels and directions to Virat Palace in Yaduvansh Nagar, Shikohabad.
- **Functional Requirements:**
  - Displays complete venue address (`Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India` + configurable street/landmark/PIN), Phone, Email, WhatsApp link, and Visiting Hours (all configurable; `"To be configured by owner"` when unset).
  - Interactive Google Maps embed (rendered via configured `googleMapsEmbedUrl` or lat/lng coordinates; displays clean placeholder message `"Map coordinates to be configured by owner"` if unset).
  - Quick inquiry / callback CTA directing to `/schedule-meeting` or `/booking`.

### 3.10 Privacy Policy (`/privacy-policy`)
- **Purpose:** Legal compliance and customer data transparency (personal details, payment transaction references via Razorpay, cookies).
- **Functional Requirements:**
  - Renders structured, readable legal text managed via `settings.legalPolicies.privacyPolicy` (with sensible default template referencing Virat Palace, Razorpay, Nodemailer, and configurable contact email).
  - Displays `"Last Updated"` timestamp from the database.

### 3.11 Terms and Conditions (`/terms-and-conditions`)
- **Purpose:** Define rules for venue usage, sound/curfew regulations, damage liability, booking confirmation criteria, and balance settlement.
- **Functional Requirements:**
  - Renders dynamic Markdown/rich content from `settings.legalPolicies.termsAndConditions` with `"Last Updated"` date.
  - Linked directly inside the Customer Booking Form acceptance checkbox.

### 3.12 Cancellation and Refund Policy (`/cancellation-refund-policy`)
- **Purpose:** Clearly state advance payment refund windows, rescheduling terms, force majeure, and Razorpay refund processing timelines.
- **Functional Requirements:**
  - Renders dynamic content from `settings.legalPolicies.cancellationPolicy` (defaulting to configurable tier placeholders marked `"To be configured by owner"` until customized).
  - Linked inside the Customer Booking Form and booking confirmation emails.

---

## 4. Gallery Management

### 4.1 Categories (Strict Enum)
Every gallery image MUST belong to exactly one of the following categories:
1. `Exterior`
2. `Interior Hall`
3. `Stage`
4. `Rooms`
5. `Kitchen`
6. `Lawn and Garden`
7. `Furniture`
8. `Decoration`
9. `Other`

### 4.2 Owner Capabilities
- **Upload:** Single or batch image upload (up to 10 images per request) via Admin Dashboard (`multipart/form-data`).
- **Edit Metadata:** Update `title`, `caption`, `altText`, `category`, `displayOrder`, `isFeatured` (shown on Home Page), and `isActive` (soft-hide without deleting).
- **Delete:** Removes record from MongoDB **and** destroys the corresponding asset in Cloudinary (`cloudinary.uploader.destroy(publicId)`), logging the action in `auditLogs`.

### 4.3 Cloudinary Integration & Validation Rules
- **Allowed MIME Types:** `image/jpeg`, `image/png`, `image/webp`.
- **File Size Limit:** Maximum `5 MB` per file (enforced in `multer` and frontend pre-check).
- **Server Validation:** Validate file magic bytes/signature (not solely file extension) before uploading to Cloudinary.
- **Cloudinary Storage Folder:** `virat_palace/gallery/<category_slug>`
- **Optimization:** Apply automatic format and quality transformations (`fetch_format: "auto"`, `quality: "auto"`) and limit max dimensions (e.g., `c_limit,w_2048,h_2048`) on upload or via delivery URLs, generating thumbnail URLs (`w_600,c_fill,g_auto,f_auto,q_auto`) for fast grids.

---

## 5. Facilities and Inventory Management

### 5.1 Supported Facility & Inventory Types
Owner can dynamically create, edit, deactivate, or delete any facility or inventory item, including:
- `Sofas`
- `Chairs`
- `Tables`
- `Blankets`
- `Mattresses`
- `Kitchen Equipment`
- `Rooms`
- `AC and Fans`
- `Parking`
- `Other facilities`

### 5.2 Facility Record Requirements
Each item in the `amenities` collection must support:
- **Name & Description:** Clear display name (e.g., `"Royal Banquet Chairs"`, `"AC Guest Rooms"`) and detailed description.
- **Category:** Grouping label (e.g., `Furniture`, `Rooms`, `Kitchen Equipment`, `Cooling & Utilities`, `Parking`, `Other`).
- **Quantity:** Non-negative integer representing stock/capacity (e.g., `500`, `12`), plus optional `unitLabel` (e.g., `"chairs"`, `"rooms"`, `"cars"`).
- **Images:** One or more Cloudinary image objects (`url`, `publicId`, `altText`), validated using the same image upload rules as Gallery.
- **Availability Status:** `available` | `limited` | `unavailable` (plus `isActive` toggle to hide from public site).
- **Optional Additional Charges:**
  - `chargeType`: `"included"` (no extra fee), `"flat"` (one-time per booking), `"per_day"` (multiplied by booking days), `"per_unit"` (multiplied by requested quantity up to max stock).
  - `additionalCharge`: Numeric INR amount (`>= 0`, default `0` / `"To be configured by owner"`).
  - `isSelectableInBooking`: Boolean indicating whether customers can select this item as an add-on during booking.

---

## 6. Events and Pricing Management

### 6.1 Supported Event Categories
System must support these core event types (stored in `events` collection, seeded initially and configurable by owner):
1. `Marriage`
2. `Engagement`
3. `Birthday`
4. `Anniversary`
5. `Ring Ceremony`
6. `Corporate Events`
7. `Family Functions`
8. `Other Events`

### 6.2 Dynamic Pricing Controls (Admin-Configured)
**No actual business prices may be hardcoded.** Every event starts with `basePrice: null` / `isPriceConfigured: false` until the owner sets values in the dashboard. When `isPriceConfigured` is `false`, the public UI displays `"To be configured by owner"` / `"Contact for Pricing"` and disables instant online checkout for that unconfigured event until priced (while still allowing meeting requests).

The owner must be able to configure:
1. **Base Event Pricing:** Base per-day rate (or package rate) per event type, plus default capacity and included amenities summary.
2. **Weekday & Weekend Pricing:** Rules targeting specific days of the week (e.g., Friday–Sunday surcharge or Monday–Thursday discount), expressed as fixed INR adjustment or percentage modifier.
3. **Seasonal Pricing:** Rules with `startDate` and `endDate` (e.g., peak wedding season Nov–Feb or off-season months) applying a fixed or percentage adjustment.
4. **Special Date Pricing:** High-priority rules for specific auspicious wedding dates (*Sawa* dates) or public holidays.
5. **Additional Facility Charges:** Derived dynamically from selected `amenities` (`flat`, `per_day`, or `per_unit * qty`).
6. **Discounts:**
   - Rule-based discounts (e.g., multi-day discount for bookings `>= 2` days, or seasonal promo).
   - Owner-applied manual discount (flat INR or percentage) on specific bookings or custom quotations.
7. **Custom Quotations:** Owner can create or adjust a booking's quoted total directly (override amount + quotation notes) for bespoke multi-day or negotiated packages, which locks the price breakdown for that customer booking.
8. **Advance & Tax Configuration (in `settings`):**
   - Advance payment rule: percentage of total (e.g., `25%` or `30%`, marked `"To be configured by owner"` initially) or fixed minimum advance.
   - Optional GST/Tax percentage (default `0` / configurable by owner).

### 6.3 Server-Side Price Calculation Algorithm
When `POST /api/v1/pricing/calculate` or booking creation runs, the backend executes a deterministic day-by-day calculation:
1. Validate `eventId` is active and has `basePrice !== null` (otherwise return `422 Unprocessable Entity` with clear message that pricing is not yet configured).
2. Enumerate every calendar date `d` from `startDate` through `endDate` inclusive (`totalDays >= 1`).
3. For each date `d`:
   - Start with `event.basePrice`.
   - Evaluate active `pricingRules` matching `(eventId or ALL)` and date `d` in strict precedence or additive order (configurable `stackable` flag; highest priority `special_date` > `seasonal` > `weekday_weekend`):
     - Compute day modifier (`+` or `-` fixed INR or percentage of base).
   - Record itemized `dailyBreakdown[] = { date, basePrice, appliedRules[], dayTotal }`.
4. Sum `baseSubtotal = sum(dailyBreakdown.dayTotal)`.
5. Calculate `additionalChargesTotal` from validated `selectedAmenities[]` (`flat`, `per_day * totalDays`, or `per_unit * requestedQty`).
6. Apply eligible automatic/promo discounts (`discountAmount`), clamped so total never goes below `0`.
7. Apply configured tax if enabled (`taxAmount`).
8. Compute `totalAmount = max(0, baseSubtotal + additionalChargesTotal - discountAmount + taxAmount)` (rounded to nearest whole INR).
9. Compute `advanceAmount` per configured advance rule (`round(totalAmount * advancePercentage / 100)` or configured fixed advance, capped at `totalAmount`).
10. Compute `remainingBalance = totalAmount - advanceAmount`.

---

## 7. Booking and Availability System

### 7.1 Calendar Statuses
Every date in the venue calendar resolves to one of four statuses:
| Status | Meaning | Public Behavior |
| :--- | :--- | :--- |
| **Available** | No active booking, hold, or manual block | Selectable for single or multi-day booking |
| **Booked** | Confirmed booking (online or owner manual) | Disabled; cannot be selected |
| **Temporary Hold** | Customer initiated checkout; hold not yet expired | Disabled; shows temporary hold indicator until expired or paid |
| **Blocked** | Owner manually blocked date (maintenance, personal, offline hold) | Disabled; shows unavailable |

### 7.2 Core Functional Requirements
- **Single-Day & Multi-Day Bookings:** Customers can select 1 day (`startDate === endDate`) or consecutive date ranges (`endDate > startDate`, up to configurable max days e.g. 10 days).
- **Real-Time Availability Checking:** Calendar queries `GET /api/v1/availability?month=YYYY-MM` and booking validation re-checks exact dates immediately prior to hold creation and payment verification.
- **Double-Booking Prevention (Concurrency Safety):**
  - Maintain an `availability` collection with one document per booked/held/blocked calendar date where **`date` (YYYY-MM-DD UTC normalized) has a `UNIQUE` index**.
  - Creating a hold or manual booking executes inside a **MongoDB ACID Transaction** (`session.withTransaction`):
    1. Query `availability` for all dates in `[startDate, endDate]`.
    2. First purge/release any expired `temporary_hold` locks (`holdExpiresAt <= now`) atomically.
    3. If any date still exists with status `booked`, `blocked`, or active `temporary_hold`, abort transaction and return `409 Conflict`.
    4. Otherwise, insert/upsert the date lock documents for every date in `[startDate, endDate]` with `status: "temporary_hold"` (or `"booked"` for owner-confirmed manual bookings) and `bookingId`.
  - Because `availability.date` is unique, concurrent requests for overlapping dates are serialized by MongoDB and the second request fails cleanly with `409 Conflict`.
- **Temporary Booking Holds with Expiry:**
  - Hold duration is configurable in `settings.bookingHoldMinutes` (default `15` minutes).
  - Both lazy cleanup (on every availability check / hold attempt) **and** a periodic backend cleanup job (every 60 seconds via `setInterval` / node scheduler) transition expired `pending_hold` bookings to `expired` and release their `availability` date locks.
- **Owner Manual Booking Creation:**
  - Owner can create bookings from Admin Dashboard for walk-in/phone customers, specifying custom price/quotation, offline advance collected (cash/UPI/bank transfer), and setting status directly to `confirmed` or `pending_hold`.
- **Booking Status Lifecycle:**
  - `pending_hold` — Temporary hold created; awaiting Razorpay payment before `holdExpiresAt`.
  - `payment_failed` — Razorpay payment attempt failed; hold may be retried if within `holdExpiresAt`, otherwise transitions to `expired`.
  - `confirmed` — Advance payment verified (via Razorpay or owner manual confirmation); dates locked as `booked`.
  - `rejected` — Owner rejected a pending/unconfirmed request; dates released.
  - `cancelled` — Booking cancelled by owner or per customer request; dates released, refund status tracked if applicable.
  - `expired` — Hold window elapsed without verified payment; dates automatically released.
  - `completed` — Event dates have passed and booking concluded (optional auto or manual closeout).

### 7.3 End-to-End Booking Workflow (10 Steps)
1. Customer selects **Event Type** (e.g., `Marriage`).
2. Customer selects **Event Dates** (single day or date range) and optional facilities.
3. System checks **real-time availability** (`GET /api/v1/availability/check`).
4. Backend **calculates the authoritative price** (`POST /api/v1/pricing/calculate`).
5. Customer enters **personal details** and event requirements in the Booking Form.
6. Backend validates payload, runs transactional date lock, and creates a **Temporary Booking Hold** (`status: pending_hold`, `holdExpiresAt = now + N mins`).
7. Customer clicks **"Pay Advance"** -> backend creates Razorpay Order -> customer completes payment in **Razorpay Checkout Modal**.
8. Frontend posts `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature` to backend; **backend verifies HMAC signature** inside a transaction.
9. **Booking becomes `confirmed`** (and `availability` dates switch from `temporary_hold` to `booked`) **only after successful backend verification** (or confirmed webhook).
10. **Email notifications** are dispatched via Nodemailer to both the customer and the owner.

---

## 8. Customer Booking Form & Price Breakdown

### 8.1 Form Fields & Validation Rules
| Field | Input Type | Required | Validation Rules (Zod) |
| :--- | :--- | :--- | :--- |
| **Full Name** | Text | Yes | Trim, min 2 chars, max 100 chars, valid letters/spaces/punctuation |
| **Mobile Number** | Tel | Yes | Indian 10-digit mobile (`^[6-9]\d{9}$`, optional `+91` prefix normalized) |
| **Email** | Email | Yes | Valid email format, lowercase, max 150 chars |
| **Event Type** | Select | Yes | Valid active `eventId` ObjectId |
| **Event Start Date** | Date | Yes | `YYYY-MM-DD`, today or future date (`>= today` in IST) |
| **Event End Date** | Date | Yes | `YYYY-MM-DD`, `>= eventStartDate`, max range limit (configurable, e.g., 15 days) |
| **Expected Number of Guests** | Number | Yes | Positive integer (`>= 1`, `<= maxVenueCapacity` warning/limit) |
| **Additional Requirements** | Checkboxes + Qty + Text | No | Array of `{ amenityId, quantity }` + optional notes (`max 1000 chars`) |
| **Optional Message** | Textarea | No | Max 1000 chars, sanitized plain text |
| **Policy Consent** | Checkbox | Yes | Must be `true` (acknowledges Terms & Cancellation Policy) |

### 8.2 Price Breakdown Display
Before creating a hold and on the checkout summary panel, display an itemized card:
- **Event & Dates Summary:** Event name, Start Date – End Date (`N` Days)
- **Base Event Price:** `₹X` (with expandable daily breakdown showing any weekday/weekend/seasonal/special-date adjustments)
- **Additional Facility Charges:** `₹Y` (itemized list of selected amenities)
- **Discount Applied:** `- ₹Z` (if applicable)
- **Taxes / GST:** `₹T` (if configured > 0)
- **Total Amount:** `₹Total`
- **Advance Payable Now:** `₹Advance` (e.g., `X%` of Total)
- **Remaining Balance (Payable at Venue / Before Event):** `₹Balance`

---

## 9. Razorpay Payment Integration

### 9.1 Security & Order Lifecycle
1. **Backend Order Creation (`POST /api/v1/payments/create-order`):**
   - Requires valid `bookingId` in `pending_hold` or `payment_failed` state whose `holdExpiresAt > now`.
   - Re-verifies no existing `captured` payment exists for this booking.
   - Calls `razorpay.orders.create({ amount: advanceAmount * 100, currency: "INR", receipt: bookingCode, notes: { bookingId, bookingCode } })`.
   - Creates/updates a `payments` record with `status: "created"`, `razorpayOrderId`, and `amount`.
   - Returns ONLY `{ razorpayKeyId, orderId, amountInPaise, currency, bookingCode, prefill }` to frontend. **`RAZORPAY_KEY_SECRET` is NEVER sent to or stored in the frontend.**

2. **Backend Signature Verification (`POST /api/v1/payments/verify`):**
   - Receives `{ bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature }`.
   - Computes `expectedSignature = crypto.createHmac("sha256", RAZORPAY_KEY_SECRET).update(razorpay_order_id + "|" + razorpay_payment_id).digest("hex")`.
   - Compares using `crypto.timingSafeEqual`. Invalid signature immediately rejects with `400 Bad Request`, logs security audit event, and does **not** confirm booking.
   - Inside a MongoDB transaction:
     - Checks idempotency: if `payments` already shows `captured` for `razorpay_payment_id`, returns `200 OK` without duplicating updates or emails.
     - Checks if booking hold is still valid or dates are still held by this `bookingId`.
     - Updates `payments.status = "captured"`, stores `razorpayPaymentId`, `razorpaySignature`, `method`, `paidAt`.
     - Updates `bookings.status = "confirmed"`, `bookings.paymentStatus = "advance_paid"`, `bookings.amountPaid = advanceAmount`, `bookings.remainingBalance = totalAmount - advanceAmount`.
     - Updates all matching `availability` documents from `temporary_hold` to `booked` and removes `holdExpiresAt`.
   - Triggers confirmation emails asynchronously after transaction commit.

3. **Razorpay Webhook Handler (`POST /api/v1/webhooks/razorpay`):**
   - Must receive **raw unparsed request body** (`express.raw({ type: "application/json" })`) on this route before global JSON parsing.
   - Verifies `X-Razorpay-Signature` header against `RAZORPAY_WEBHOOK_SECRET` using HMAC-SHA256 + `timingSafeEqual`.
   - Prevents duplicate processing via unique `webhookEventId` (`x-razorpay-event-id`) stored in `payments.webhookEventsProcessed[]` / dedicated check.
   - Handles events:
     - `payment.captured`: Reconciles and confirms booking if client-side `/verify` call was interrupted (e.g., user closed browser right after UPI payment).
     - `payment.failed`: Marks payment attempt `failed`, records `failureReason`, sets booking `paymentStatus = "failed"` (does NOT confirm booking).
     - `refund.processed`: Records refund amount and status in `payments` and `bookings`.

4. **Edge Cases & Resilience:**
   - **Failed Payment:** Booking stays unconfirmed (`payment_failed`); customer can retry payment with a new/reused Razorpay order as long as `holdExpiresAt > now`.
   - **Payment After Hold Expiry:** If a webhook/verification arrives after `holdExpiresAt` elapsed:
     - Inside transaction, verify whether the booking's dates are still free (`Available`).
     - If dates are still free, recover the hold, confirm the booking, and log recovery in `auditLogs`.
     - If dates were already booked by another customer after expiry, mark payment as `captured_hold_expired_refund_required`, flag booking as `expired_conflict`, alert the owner immediately via email/dashboard alert to initiate a Razorpay refund, and NEVER double-book the calendar.

---

## 10. Owner Authentication and Admin Dashboard

### 10.1 Owner Authentication Requirements
- **Strict Private Access:** No public registration route (`/register` or `/signup` does NOT exist).
- **Initial Provisioning:** One-time CLI seed script (`npm run seed:owner`) creates the initial owner account using environment variables (`SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD`, `SEED_OWNER_NAME`).
- **Password Security:** Hashed with `bcryptjs` (cost factor `12`). Minimum password policy: 10+ chars, mixed case, number, special character.
- **JWT + HTTP-Only Cookies:**
  - `accessToken` cookie: short-lived JWT (e.g., `15m` or `1h`), `httpOnly: true`, `secure: true` (in production), `sameSite: "lax"` (or `"none"` with `secure: true` when frontend/backend are on separate Vercel/Render domains—configurable via env).
  - `refreshToken` cookie: longer-lived JWT (e.g., `7d`), stored hashed in `users.refreshTokenHash`, rotated on `/auth/refresh` and invalidated on `/auth/logout`.
- **Authentication Flows:**
  - `POST /api/v1/auth/login` (rate-limited, logs login attempt in `auditLogs`).
  - `POST /api/v1/auth/logout` (clears cookies, revokes refresh token).
  - `POST /api/v1/auth/refresh` (issues fresh access token).
  - `GET /api/v1/auth/me` (returns authenticated owner profile).
  - `POST /api/v1/auth/forgot-password` (generates 32-byte crypto random token, stores SHA-256 hash + 15-min expiry in `users`, emails reset link via Nodemailer; always returns generic `200` message to prevent email enumeration).
  - `POST /api/v1/auth/reset-password` (validates token hash & expiry, updates password hash, invalidates active refresh tokens, logs audit event).

### 10.2 Admin Dashboard Modules (`/admin/*`)
1. **Overview & Analytics (`/admin`):**
   - KPI Cards: Total Confirmed Bookings, Pending Holds/Requests, Upcoming Events (next 30 days), Total Advance Collected, Outstanding Balances, Pending Meetings.
   - Upcoming Events Timeline & Quick Action Alerts (expiring quotes, pending meetings, refund-flagged conflicts).
   - Monthly Booking & Revenue Summary Chart.
2. **Booking Management (`/admin/bookings`):**
   - Searchable, filterable table (by status, event type, date range, payment status, booking code/phone).
   - Detail Drawer/Page: Customer info, event dates, itemized breakdown, payment history, custom quotation editor, manual status controls (Confirm, Reject, Cancel, Mark Balance Paid Offline, Create Manual Booking).
3. **Booking Calendar (`/admin/calendar`):**
   - Interactive monthly grid showing bookings, holds, and owner blocks.
   - Click any date or drag/select range to: Block dates (with reason), Unblock dates, View booking details, or Create Manual Booking.
4. **Pricing Management (`/admin/pricing`):**
   - Tabs for: Event Base Prices, Pricing Rules (Weekday/Weekend, Seasonal, Special Dates, Discounts), Advance & Tax Rules.
   - Price Simulator widget allowing owner to test any date range before publishing changes.
5. **Gallery Management (`/admin/gallery`):**
   - Upload photos, assign categories, drag/input display order, toggle `Featured` / `Active`, edit captions, delete images.
6. **Facilities & Inventory Management (`/admin/facilities`):**
   - CRUD interface for all amenities/inventory items, stock quantities, additional charges, photos, and active status.
7. **Meeting Management (`/admin/meetings`):**
   - Filterable list/calendar of customer appointment requests.
   - One-click **Approve**, **Reject** (with reason), or **Reschedule** (pick new date/time slot + message), automatically checking slot conflicts and emailing the customer.
8. **Payment Management (`/admin/payments`):**
   - Full transaction ledger (Razorpay online + Owner-recorded offline cash/UPI/bank payments).
   - View Razorpay Order ID, Payment ID, status, failure reasons, webhook reconciliation state, and record remaining balance payments or refunds.
9. **Customer Records (`/admin/customers`):**
   - Aggregated customer directory compiled from bookings & meetings (Name, Phone, Email, Total Bookings, Total Spend, Last Interaction), searchable with booking history drawer.
10. **Website Settings (`/admin/settings`):**
    - Tabbed configuration panel for:
      - Venue Info & Address (Yaduvansh Nagar, Shikohabad, landmark, PIN, Google Maps embed/URL)
      - Contact & Visiting Hours (Phone, Email, WhatsApp, Visiting Hours)
      - Home & About Content (Tagline, Hero summary, About story, Capacities)
      - Booking & Payment Rules (Advance %, Hold duration mins, Tax %, Max booking window months)
      - Legal Policies (Privacy Policy, Terms & Conditions, Cancellation & Refund Policy)
11. **Profile Management (`/admin/profile`):**
    - Update Owner Name, Title, Photo (Cloudinary), Short Biography, Public Contact preferences, and Change Password.
12. **Audit Logs (`/admin/audit-logs`):**
    - Read-only, filterable chronological trail showing Actor, Action Type, Target Collection/ID, Summary, Before/After snapshots (sanitized), IP Address, and Timestamp.

---

## 11. Schedule a Meeting

### 11.1 Customer Request Fields
| Field | Validation | Notes |
| :--- | :--- | :--- |
| **Customer Name** | Required, 2–100 chars | Trimmed |
| **Phone** | Required, 10-digit Indian mobile | Normalized |
| **Email** | Required, valid email | Used for confirmation & updates |
| **Preferred Date** | Required, `YYYY-MM-DD >= today` | Must fall within configured visiting days (if restricted) |
| **Preferred Time Slot** | Required, enum/string (e.g., `"10:00 AM - 11:00 AM"`) | Validated against configured available slots in `settings` |
| **Meeting Purpose** | Required, enum (`Venue Tour`, `Booking Discussion`, `Custom Quotation`, `Payment/Planning`, `Other`) | Structured selection |
| **Message** | Optional, max 1000 chars | Additional questions |

### 11.2 Slot Conflict Prevention & Owner Workflow
- **Available Slots Endpoint:** `GET /api/v1/meetings/available-slots?date=YYYY-MM-DD` returns configured daily time slots marked `available: true/false` by checking existing `meetings` with status `pending` or `approved` (or `rescheduled`) on that `date`.
- **Conflict Guard:** Creating a new meeting or approving/rescheduling a meeting checks atomically (with a unique partial index on `{ scheduledDate, scheduledTimeSlot }` where status is `approved`) so two approved meetings can never overlap.
- **Owner Actions:**
  - **Approve:** Sets `status = "approved"`, locks `{ scheduledDate, scheduledTimeSlot }`, emails customer.
  - **Reject:** Sets `status = "rejected"` with optional `ownerNotes`, frees slot, emails customer.
  - **Reschedule:** Owner picks `rescheduledDate` + `rescheduledTimeSlot` + note, verifies new slot has no `approved` conflict, updates status to `rescheduled`, emails customer with updated schedule.

---

## 12. Owner Profile and Contact

All fields are stored in `settings` (public-safe subset exposed via `GET /api/v1/settings/public`) and `users` (public profile projection), with missing values clearly rendered as `"To be configured by owner"`:
- **Owner Photograph:** Cloudinary image URL (with dignified fallback monogram).
- **Owner Name & Designation:** Configurable string (default `"To be configured by owner"`).
- **Short Biography:** Rich text / multi-paragraph narrative.
- **Contact Number:** Primary phone number (`"To be configured by owner"`).
- **Email Address:** Public inquiry email (`"To be configured by owner"`).
- **WhatsApp Contact:** WhatsApp number enabling `https://wa.me/<number>` link when configured.
- **Visiting Hours:** E.g., `"To be configured by owner"` (plus configurable slot list for meetings).
- **Complete Venue Address:** Base location fixed as `Yaduvansh Nagar, Shikohabad, Uttar Pradesh, India`, with detailed street/landmark/PIN configurable.
- **Google Maps Location:** Configurable Google Maps embed URL and/or latitude & longitude for directions link.

---

## 13. Email Notifications

### 13.1 SMTP & Template Architecture
- Powered by **Nodemailer** using SMTP credentials from environment variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_NAME`, `SMTP_FROM_EMAIL`).
- **Non-Blocking Dispatch:** Emails are sent asynchronously via a dedicated `emailService` with structured error logging (never crashing an API response if SMTP temporarily fails; records delivery attempt outcome in logs/audit).
- **Branded HTML Templates:** Responsive inline-CSS HTML emails matching Virat Palace palette (Royal Navy `#17243A` header, Champagne Gold `#C6A15B` accents, Ivory `#F6F1E8` background, clean typography) plus plain-text fallback.

### 13.2 Notification Matrix
| Trigger Event | Customer Email | Owner Email | Key Details Included |
| :--- | :--- | :--- | :--- |
| **1. New Booking Request / Hold** | Yes (Hold Pending notice) | Yes (Alert) | Booking code, dates, event type, price breakdown, hold expiry time |
| **2. Successful Advance Payment** | Yes (Payment Receipt) | Yes (Payment Alert) | Razorpay Payment ID, Order ID, advance paid, remaining balance |
| **3. Booking Confirmation** | Yes (Official Confirmation) | Yes (Summary) | Confirmed badge, full schedule, venue address, balance due note, policy links |
| **4. Booking Rejection** | Yes | Optional/Audit | Rejection reason, contact info for alternatives |
| **5. Booking Cancellation** | Yes | Yes | Cancellation confirmation, refund status/notes |
| **6. Meeting Request** | Yes (Request Received) | Yes (Action Required) | Meeting ID, requested date/slot, purpose, customer phone/email |
| **7. Meeting Approval** | Yes (Confirmed Visit) | Optional/Audit | Approved date, time slot, venue address & Google Maps link |
| **8. Meeting Rescheduling** | Yes (Updated Schedule) | Optional/Audit | Previous vs. new date/time slot, owner note |
| **9. Owner Password Reset** | N/A | Yes (Owner Email) | Secure time-limited reset link (15 min expiry) |

---

## 14. Database Design

MongoDB Atlas (Replica Set required for multi-document ACID transactions) with Mongoose schemas. All collections enforce `timestamps: true` (`createdAt`, `updatedAt`).

### 14.1 Entity Relationship Summary
```text
users (Owner) ──< auditLogs
events ──< bookings >── amenities (embedded snapshot + ref)
events ──< pricingRules
bookings ──< availability (1 doc per locked calendar date)
bookings ──< payments
meetings (standalone + optional customer email link)
gallery (standalone categorized media)
settings (singleton configuration document)
```

### 14.2 Collection Schemas

#### 1. `users`
- `_id`: ObjectId
- `name`: String, required, trim
- `email`: String, required, unique, lowercase, trim
- `passwordHash`: String, required, `select: false`
- `role`: String, enum `["owner"]`, default `"owner"`, immutable
- `phone`: String, default `"To be configured by owner"`
- `bio`: String, default `"To be configured by owner"`
- `avatar`: `{ url: String, publicId: String }`
- `refreshTokenHash`: String, `select: false`
- `passwordResetTokenHash`: String, `select: false`
- `passwordResetExpiresAt`: Date, `select: false`
- `lastLoginAt`: Date
- `isActive`: Boolean, default `true`
- **Indexes:** `{ email: 1 }` (unique)

#### 2. `events`
- `_id`: ObjectId
- `name`: String, required, unique (e.g., `"Marriage"`, `"Engagement"`, `"Birthday"`, `"Anniversary"`, `"Ring Ceremony"`, `"Corporate Events"`, `"Family Functions"`, `"Other Events"`)
- `slug`: String, required, unique, lowercase
- `description`: String, required
- `basePrice`: Number, min `0`, default `null` (`null` = `"To be configured by owner"`)
- `isPriceConfigured`: Boolean, default `false`
- `defaultCapacity`: Number, min `1`, default `null`
- `includedHighlights`: `[String]`
- `coverImage`: `{ url: String, publicId: String }`
- `displayOrder`: Number, default `0`
- `isActive`: Boolean, default `true`
- **Indexes:** `{ slug: 1 }` (unique), `{ isActive: 1, displayOrder: 1 }`

#### 3. `pricingRules`
- `_id`: ObjectId
- `name`: String, required, trim
- `ruleType`: String, enum `["weekday_weekend", "seasonal", "special_date", "discount"]`, required
- `eventIds`: `[ObjectId]` (ref `events`; empty array = applies to all events)
- `adjustmentType`: String, enum `["fixed_increase", "fixed_decrease", "percentage_increase", "percentage_decrease"]`, required
- `value`: Number, min `0`, required
- `daysOfWeek`: `[Number]` (0=Sun .. 6=Sat; required when `ruleType === "weekday_weekend"`)
- `startDate`: String (`YYYY-MM-DD`, required for `seasonal` / `special_date` / date-bound `discount`)
- `endDate`: String (`YYYY-MM-DD`)
- `minDays`: Number, min `1` (for multi-day discounts)
- `priority`: Number, default `10` (higher wins or determines stacking order)
- `isStackable`: Boolean, default `false`
- `isPubliclyVisible`: Boolean, default `true`
- `isActive`: Boolean, default `true`
- **Indexes:** `{ isActive: 1, ruleType: 1, startDate: 1, endDate: 1 }`

#### 4. `amenities`
- `_id`: ObjectId
- `name`: String, required, trim
- `slug`: String, required, unique
- `category`: String, enum `["Sofas", "Chairs", "Tables", "Blankets", "Mattresses", "Kitchen Equipment", "Rooms", "AC and Fans", "Parking", "Other facilities"]`, required
- `description`: String, required
- `quantity`: Number, min `0`, default `0`
- `unitLabel`: String, default `"units"`
- `images`: `[{ url: String, publicId: String, altText: String }]`
- `availabilityStatus`: String, enum `["available", "limited", "unavailable"]`, default `"available"`
- `chargeType`: String, enum `["included", "flat", "per_day", "per_unit"]`, default `"included"`
- `additionalCharge`: Number, min `0`, default `0`
- `isChargeConfigured`: Boolean, default `true`
- `isSelectableInBooking`: Boolean, default `false`
- `displayOrder`: Number, default `0`
- `isActive`: Boolean, default `true`
- **Indexes:** `{ slug: 1 }` (unique), `{ isActive: 1, category: 1, displayOrder: 1 }`

#### 5. `gallery`
- `_id`: ObjectId
- `title`: String, required, trim, max `120`
- `caption`: String, trim, max `300`
- `altText`: String, trim, max `150`
- `category`: String, enum `["Exterior", "Interior Hall", "Stage", "Rooms", "Kitchen", "Lawn and Garden", "Furniture", "Decoration", "Other"]`, required
- `imageUrl`: String, required
- `publicId`: String, required, unique
- `width`: Number
- `height`: Number
- `isFeatured`: Boolean, default `false`
- `displayOrder`: Number, default `0`
- `isActive`: Boolean, default `true`
- `uploadedBy`: ObjectId (ref `users`)
- **Indexes:** `{ category: 1, isActive: 1, displayOrder: 1 }`, `{ isFeatured: 1, isActive: 1 }`

#### 6. `bookings`
- `_id`: ObjectId
- `bookingCode`: String, required, unique (e.g., `"VP-2026-0001"`)
- `source`: String, enum `["online", "owner_manual"]`, default `"online"`
- `customer`:
  - `fullName`: String, required
  - `mobile`: String, required
  - `email`: String, required
- `eventId`: ObjectId (ref `events`), required
- `eventNameSnapshot`: String, required
- `startDate`: String (`YYYY-MM-DD`), required
- `endDate`: String (`YYYY-MM-DD`), required
- `totalDays`: Number, min `1`, required
- `expectedGuests`: Number, min `1`, required
- `selectedAmenities`: `[{ amenityId: ObjectId, nameSnapshot: String, quantity: Number, chargeType: String, unitPrice: Number, subtotal: Number }]`
- `additionalRequirements`: String, max `1000`
- `customerMessage`: String, max `1000`
- `pricing`:
  - `dailyBreakdown`: `[{ date: String, basePrice: Number, appliedRules: [{ ruleId: ObjectId, name: String, adjustment: Number }], dayTotal: Number }]`
  - `baseSubtotal`: Number, required
  - `amenitiesTotal`: Number, default `0`
  - `discountAmount`: Number, default `0`
  - `taxAmount`: Number, default `0`
  - `isCustomQuotation`: Boolean, default `false`
  - `customQuotationNote`: String
  - `totalAmount`: Number, required, min `0`
  - `advanceAmount`: Number, required, min `0`
  - `amountPaid`: Number, default `0`
  - `remainingBalance`: Number, required, min `0`
- `status`: String, enum `["pending_hold", "payment_failed", "confirmed", "rejected", "cancelled", "expired", "completed"]`, default `"pending_hold"`
- `paymentStatus`: String, enum `["unpaid", "pending", "failed", "advance_paid", "fully_paid", "refund_pending", "refunded"]`, default `"unpaid"`
- `holdExpiresAt`: Date (indexed for expiry checks; `null` once confirmed/manual)
- `ownerNotes`: String
- `cancellationReason`: String
- `rejectionReason`: String
- `confirmedAt`: Date
- `cancelledAt`: Date
- **Indexes:** `{ bookingCode: 1 }` (unique), `{ status: 1, holdExpiresAt: 1 }`, `{ startDate: 1, endDate: 1 }`, `{ "customer.mobile": 1 }`, `{ "customer.email": 1 }`

#### 7. `availability`
- `_id`: ObjectId
- `date`: String (`YYYY-MM-DD`), required, **unique**
- `status`: String, enum `["booked", "temporary_hold", "blocked"]`, required
- `bookingId`: ObjectId (ref `bookings`, required when `status` is `"booked"` or `"temporary_hold"`)
- `holdExpiresAt`: Date (required when `status === "temporary_hold"`)
- `blockReason`: String (when `status === "blocked"`)
- `updatedBy`: ObjectId (ref `users`)
- **Indexes:** `{ date: 1 }` (**unique**), `{ bookingId: 1 }`, `{ status: 1, holdExpiresAt: 1 }`

#### 8. `payments`
- `_id`: ObjectId
- `bookingId`: ObjectId (ref `bookings`), required
- `bookingCode`: String, required
- `paymentMode`: String, enum `["razorpay", "cash", "upi_offline", "bank_transfer"]`, default `"razorpay"`
- `paymentType`: String, enum `["advance", "balance", "full", "refund"]`, default `"advance"`
- `amount`: Number, required, min `0` (in INR)
- `currency`: String, default `"INR"`
- `razorpayOrderId`: String (sparse unique when present)
- `razorpayPaymentId`: String (sparse unique when present)
- `razorpaySignature`: String
- `status`: String, enum `["created", "authorized", "captured", "failed", "refund_required", "refunded"]`, default `"created"`
- `failureReason`: String
- `webhookEventsProcessed`: `[String]` (array of unique `x-razorpay-event-id` values for idempotency)
- `paidAt`: Date
- `recordedBy`: ObjectId (ref `users`, for offline owner entries)
- `notes`: String
- **Indexes:** `{ bookingId: 1, createdAt: -1 }`, `{ razorpayOrderId: 1 }` (sparse unique), `{ razorpayPaymentId: 1 }` (sparse unique)

#### 9. `meetings`
- `_id`: ObjectId
- `meetingCode`: String, required, unique (e.g., `"MTG-2026-0001"`)
- `customerName`: String, required, trim
- `phone`: String, required
- `email`: String, required, lowercase
- `preferredDate`: String (`YYYY-MM-DD`), required
- `preferredTimeSlot`: String, required
- `scheduledDate`: String (`YYYY-MM-DD`) (updated if rescheduled)
- `scheduledTimeSlot`: String (updated if rescheduled)
- `purpose`: String, enum `["Venue Tour", "Booking Discussion", "Custom Quotation", "Payment/Planning", "Other"]`, required
- `message`: String, max `1000`
- `status`: String, enum `["pending", "approved", "rejected", "rescheduled", "completed", "cancelled"]`, default `"pending"`
- `ownerNotes`: String
- `rejectionReason`: String
- `rescheduleHistory`: `[{ fromDate: String, fromSlot: String, toDate: String, toSlot: String, note: String, changedAt: Date }]`
- **Indexes:** `{ meetingCode: 1 }` (unique), `{ scheduledDate: 1, scheduledTimeSlot: 1 }` (partial unique index where `status === "approved"` to prevent overlapping approved meetings), `{ status: 1, preferredDate: 1 }`

#### 10. `settings` (Singleton Document, `key: "main"`)
- `_id`: ObjectId
- `key`: String, unique, default `"main"`
- `venueName`: String, default `"Virat Palace"`
- `tagline`: String, default `"Where Every Celebration Becomes a Beautiful Memory."`
- `address`:
  - `streetLandmark`: String, default `"To be configured by owner"`
  - `locality`: String, default `"Yaduvansh Nagar"`
  - `city`: String, default `"Shikohabad"`
  - `state`: String, default `"Uttar Pradesh"`
  - `country`: String, default `"India"`
  - `pinCode`: String, default `"To be configured by owner"`
  - `googleMapsEmbedUrl`: String, default `""`
  - `googleMapsLink`: String, default `""`
- `contact`:
  - `phone`: String, default `"To be configured by owner"`
  - `whatsapp`: String, default `"To be configured by owner"`
  - `email`: String, default `"To be configured by owner"`
  - `visitingHours`: String, default `"To be configured by owner"`
  - `meetingTimeSlots`: `[String]` (e.g., `["10:00 AM - 11:00 AM", "11:30 AM - 12:30 PM", "04:00 PM - 05:00 PM"]` — configurable by owner)
- `ownerPublicProfile`:
  - `name`: String, default `"To be configured by owner"`
  - `designation`: String, default `"Owner, Virat Palace"`
  - `bio`: String, default `"To be configured by owner"`
  - `photo`: `{ url: String, publicId: String }`
- `venueSpecs`:
  - `aboutStory`: String, default `"To be configured by owner"`
  - `hallCapacity`: String, default `"To be configured by owner"`
  - `lawnCapacity`: String, default `"To be configured by owner"`
  - `totalRooms`: String, default `"To be configured by owner"`
  - `parkingCapacity`: String, default `"To be configured by owner"`
- `bookingConfig`:
  - `advancePaymentType`: String, enum `["percentage", "fixed"]`, default `"percentage"`
  - `advancePercentage`: Number, min `0`, max `100`, default `0` (`0` = `"To be configured by owner"`)
  - `advanceFixedAmount`: Number, min `0`, default `0`
  - `isAdvanceConfigured`: Boolean, default `false`
  - `taxPercentage`: Number, min `0`, max `100`, default `0`
  - `bookingHoldMinutes`: Number, min `5`, max `60`, default `15`
  - `maxBookingAdvanceMonths`: Number, min `1`, max `36`, default `18`
  - `maxDaysPerBooking`: Number, min `1`, max `30`, default `10`
- `legalPolicies`:
  - `privacyPolicy`: `{ content: String, updatedAt: Date }`
  - `termsAndConditions`: `{ content: String, updatedAt: Date }`
  - `cancellationPolicy`: `{ content: String, updatedAt: Date }`

#### 11. `auditLogs`
- `_id`: ObjectId
- `actorId`: ObjectId (ref `users`, nullable for system/webhook actions)
- `actorType`: String, enum `["owner", "system", "razorpay_webhook", "public_booking"]`, required
- `action`: String, required (e.g., `"BOOKING_CONFIRMED"`, `"PRICE_RULE_UPDATED"`, `"DATE_BLOCKED"`, `"GALLERY_IMAGE_DELETED"`, `"OWNER_LOGIN"`)
- `entityType`: String, required (e.g., `"booking"`, `"payment"`, `"pricingRule"`, `"settings"`, `"auth"`)
- `entityId`: String
- `summary`: String, required
- `metadata`: Mixed (sanitized before/after diff; never stores passwords, tokens, or secrets)
- `ipAddress`: String
- `userAgent`: String
- **Indexes:** `{ createdAt: -1 }`, `{ entityType: 1, entityId: 1 }`, `{ action: 1 }`

---

## 15. Backend API Structure (`/api/v1`)

### 15.1 API Conventions
- **Base Prefix:** `/api/v1`
- **Response Envelope:**
  ```json
  {
    "success": true,
    "message": "Operation completed successfully",
    "data": {},
    "meta": { "page": 1, "limit": 20, "total": 100 }
  }
  ```
- **Error Envelope:**
  ```json
  {
    "success": false,
    "message": "Human-readable summary",
    "error": {
      "code": "DATE_CONFLICT",
      "details": []
    }
  }
  ```
- **Access Levels:**
  - `Public`: Unauthenticated access (strictly rate-limited & Zod-validated).
  - `Owner`: Requires valid HTTP-only `accessToken` JWT with `role === "owner"`.
  - `Webhook`: Verified solely via Razorpay HMAC signature header.

### 15.2 Endpoint Catalog

#### Health & System
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Returns `{ status: "ok", db: "connected", timestamp }` |

#### Authentication (`/api/v1/auth`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Public (Strict Rate Limit) | Body: `{ email, password }`. Sets HTTP-only `accessToken` & `refreshToken` cookies. `401` on invalid credentials. |
| `POST` | `/auth/logout` | Owner | Clears auth cookies and invalidates stored `refreshTokenHash`. |
| `POST` | `/auth/refresh` | Public (Cookie) | Validates `refreshToken` cookie, rotates tokens, returns `200`. |
| `GET` | `/auth/me` | Owner | Returns current owner user details (no password fields). |
| `POST` | `/auth/forgot-password` | Public (Strict Rate Limit) | Body: `{ email }`. Emails reset token if owner exists; always returns `200`. |
| `POST` | `/auth/reset-password` | Public (Strict Rate Limit) | Body: `{ token, newPassword }`. Resets password and revokes refresh tokens. |
| `PATCH` | `/auth/change-password` | Owner | Body: `{ currentPassword, newPassword }`. |

#### Events (`/api/v1/events`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/events` | Public | Lists active events ordered by `displayOrder`. |
| `GET` | `/events/admin` | Owner | Lists all events including inactive. |
| `POST` | `/events` | Owner | Multipart/JSON create event (Zod validated). |
| `PATCH` | `/events/:id` | Owner | Update event details, `basePrice`, `isPriceConfigured`, active toggle. |
| `DELETE` | `/events/:id` | Owner | Soft-deletes or prevents deletion if referenced by active bookings (`409`). |

#### Gallery (`/api/v1/gallery`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/gallery` | Public | Query: `category`, `featured`, `page`, `limit`. Returns active images. |
| `GET` | `/gallery/admin` | Owner | Lists all images with filters. |
| `POST` | `/gallery` | Owner | Multipart upload (`images[]`, `category`, `title`, `caption`, `isFeatured`). Uploads to Cloudinary & saves records. |
| `PATCH` | `/gallery/:id` | Owner | Update metadata, category, order, active/featured flags. |
| `DELETE` | `/gallery/:id` | Owner | Deletes DB record and removes image from Cloudinary. |

#### Amenities & Facilities (`/api/v1/amenities`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/amenities` | Public | Query: `category`, `selectableOnly`. Returns active amenities. |
| `GET` | `/amenities/admin` | Owner | Lists all amenities including inactive. |
| `POST` | `/amenities` | Owner | Multipart/JSON create facility + upload images to Cloudinary. |
| `PATCH` | `/amenities/:id` | Owner | Update quantity, charge config, availability status, images. |
| `DELETE` | `/amenities/:id` | Owner | Deletes/deactivates amenity (guards active booking references). |

#### Pricing (`/api/v1/pricing`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/pricing/rules/public` | Public | Returns public-visible active pricing rules for transparency display. |
| `POST` | `/pricing/calculate` | Public | Body: `{ eventId, startDate, endDate, selectedAmenities[] }`. Returns authoritative price breakdown (`200` or `422` if unconfigured). |
| `GET` | `/pricing/rules` | Owner | Lists all pricing rules. |
| `POST` | `/pricing/rules` | Owner | Create weekday/weekend, seasonal, special date, or discount rule. |
| `PATCH` | `/pricing/rules/:id` | Owner | Update rule parameters or active status. |
| `DELETE` | `/pricing/rules/:id` | Owner | Remove pricing rule. |

#### Availability (`/api/v1/availability`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/availability` | Public | Query: `month=YYYY-MM` (or `startDate` & `endDate`). Lazily clears expired holds, returns map of date -> status (`available`, `booked`, `temporary_hold`, `blocked`). |
| `GET` | `/availability/check` | Public | Query: `startDate`, `endDate`. Returns `{ available: boolean, unavailableDates: [] }`. |
| `POST` | `/availability/block` | Owner | Body: `{ dates: ["YYYY-MM-DD"], reason }`. Atomically blocks available dates (`409` if any date is booked/held). |
| `POST` | `/availability/unblock` | Owner | Body: `{ dates: ["YYYY-MM-DD"] }`. Removes manual `blocked` entries only. |

#### Bookings (`/api/v1/bookings`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/bookings/hold` | Public (Rate Limited) | Validates customer form, checks availability, calculates price, locks dates transactionally as `temporary_hold`, returns `bookingCode`, `holdExpiresAt`, and price breakdown (`201` or `409`). |
| `GET` | `/bookings/status/:bookingCode` | Public | Query: `email` or `mobile` verification param. Returns safe booking status & receipt summary without exposing private admin notes. |
| `GET` | `/bookings` | Owner | Paginated, filterable booking list (`status`, `eventId`, `startDate`, `endDate`, `search`). |
| `GET` | `/bookings/:id` | Owner | Full booking detail, payment ledger, audit snippet. |
| `POST` | `/bookings/manual` | Owner | Creates owner manual booking (with optional custom quotation & offline advance payment) transactionally (`201` or `409`). |
| `PATCH` | `/bookings/:id/status` | Owner | Confirm, reject, cancel (with reason & date release), or mark completed. Sends email update. |
| `PATCH` | `/bookings/:id/quotation` | Owner | Apply custom quotation override or manual discount on pending booking. |

#### Meetings (`/api/v1/meetings`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/meetings/available-slots` | Public | Query: `date=YYYY-MM-DD`. Returns configured slots with `available` boolean. |
| `POST` | `/meetings` | Public (Rate Limited) | Body: customer meeting fields. Validates slot availability, saves `pending` meeting, emails customer & owner (`201` or `409`). |
| `GET` | `/meetings` | Owner | Filterable list of meeting requests (`status`, `date`). |
| `PATCH` | `/meetings/:id/approve` | Owner | Checks overlapping `approved` meeting conflict (`409`), sets `approved`, emails customer. |
| `PATCH` | `/meetings/:id/reject` | Owner | Sets `rejected` + `rejectionReason`, emails customer. |
| `PATCH` | `/meetings/:id/reschedule` | Owner | Body: `{ newDate, newTimeSlot, note }`. Validates new slot conflict (`409`), updates schedule, emails customer. |

#### Payments & Webhooks (`/api/v1/payments`, `/api/v1/webhooks`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/payments/create-order` | Public (Rate Limited) | Body: `{ bookingId }`. Validates active `pending_hold`/`payment_failed` with unexpired hold, creates Razorpay order, returns public key & order ID. |
| `POST` | `/payments/verify` | Public | Body: `{ bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature }`. Verifies HMAC signature, confirms booking transactionally, triggers emails. |
| `POST` | `/webhooks/razorpay` | Webhook (Raw Body) | Verifies `X-Razorpay-Signature`, handles `payment.captured`, `payment.failed`, `refund.processed` idempotently. |
| `GET` | `/payments` | Owner | Filterable payment transactions log. |
| `POST` | `/payments/offline` | Owner | Records offline balance/advance payment (`cash`, `upi_offline`, `bank_transfer`) and updates booking balance. |

#### Owner Settings, Dashboard & Audit Logs (`/api/v1/settings`, `/api/v1/admin`)
| Method | Endpoint | Access | Validation & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/settings/public` | Public | Returns public venue info, contact details, owner public profile, booking rules, legal policies. |
| `GET` | `/settings` | Owner | Returns complete settings document. |
| `PATCH` | `/settings` | Owner | Updates any settings subsection; records audit log. |
| `PATCH` | `/settings/owner-photo` | Owner | Uploads/replaces owner profile photograph on Cloudinary. |
| `GET` | `/admin/analytics` | Owner | Aggregated KPIs, monthly stats, upcoming events, pending counts. |
| `GET` | `/admin/customers` | Owner | Aggregated unique customer directory derived from bookings/meetings. |
| `GET` | `/admin/audit-logs` | Owner | Paginated, filterable audit logs. |

---

## 16. Security and Production Requirements

1. **Authentication & RBAC:**
   - Passwords hashed with `bcryptjs` (12 salt rounds).
   - JWT signed with strong `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`; stored exclusively in `httpOnly`, `secure` (prod), `sameSite` cookies—never in `localStorage`.
   - Middleware `requireOwner` checks JWT validity, active user flag, and `role === "owner"`.
2. **Input Validation & Injection Protection:**
   - Every request (`body`, `query`, `params`) parsed with strict **Zod** schemas (`strip()` unknown keys).
   - Prevent NoSQL operator injection (`$gt`, `$ne`, `$where`) via input sanitization middleware and Mongoose `sanitizeFilter: true`.
3. **HTTP Hardening & Rate Limiting:**
   - `helmet()` configured with strict Content Security Policy (allowing Cloudinary & Razorpay Checkout origins).
   - Strict CORS allowlist (`FRONTEND_URL` from env, `credentials: true`).
   - `express-rate-limit`: Global limit (e.g., 200 req/15min/IP) + strict limits on `/auth/login`, `/auth/forgot-password` (5–10 req/15min/IP), `/bookings/hold`, `/meetings`, and `/payments/create-order` (15 req/15min/IP).
4. **Environment Variables Management:**
   - `.env` files gitignored; commit `.env.example` documenting all required keys:
     - Backend: `PORT`, `NODE_ENV`, `MONGO_URI`, `FRONTEND_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_NAME`, `SMTP_FROM_EMAIL`, `SEED_OWNER_NAME`, `SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD`.
     - Frontend: `VITE_API_BASE_URL` (never any secret keys).
5. **File Upload Security:**
   - Memory storage via `multer` with 5 MB cap, MIME whitelist (`image/jpeg`, `image/png`, `image/webp`), and magic-byte header verification before Cloudinary upload.
6. **Payment & Audit Integrity:**
   - Constant-time HMAC verification for both checkout callbacks and webhooks.
   - All admin mutations, auth events, and payment state transitions recorded in `auditLogs`.
7. **Database Backups, Error Handling & Monitoring:**
   - MongoDB Atlas automated daily snapshots + Point-in-Time Recovery enabled.
   - Centralized Express error handler mapping Zod, Mongoose, Multer, and Razorpay errors into safe JSON responses (stack traces hidden in production).
   - Structured JSON logging (e.g., `pino` / `winston`) and `/api/v1/health` uptime monitoring.
8. **HTTPS, SEO, Accessibility & Performance:**
   - HTTPS enforced via Vercel & Render/Railway TLS.
   - SEO: Dynamic `<title>` & `<meta description>` per page, OpenGraph tags, `EventVenue` JSON-LD structured data, `sitemap.xml`, `robots.txt`.
   - Accessibility: WCAG 2.1 AA contrast ratios, semantic landmarks, `aria-label` on icon buttons, keyboard-navigable calendar & lightbox, visible focus rings.
   - Performance: Route-based React `lazy()` code splitting (admin bundle isolated from public bundle), responsive Cloudinary `srcset`, compressed assets.

---

## 17. UI/UX Requirements & Design System

### 17.1 Visual Direction
- **Theme:** *Modern Indian Royal Hospitality* — refined, serene, warm, and celebratory without visual clutter or generic OTA hotel-booking aesthetics.
- **Target Usability:** Effortless for young couples on smartphones as well as family elders on larger tablets or desktops.

### 17.2 Color Palette Tokens
| Token | Hex | Usage |
| :--- | :--- | :--- |
| **Royal Navy** | `#17243A` | Primary brand dark, headers, hero overlays, primary text, confirmed calendar dates |
| **Champagne Gold** | `#C6A15B` | Primary luxury accents, dividers, key CTAs, active borders, badges |
| **Ivory** | `#F6F1E8` | Warm canvas background for alternating editorial sections |
| **Pure White** | `#FFFFFF` | Card surfaces, modal backgrounds, text over Royal Navy |
| **Semantic Status** | Emerald `#15803D` / Amber `#B45309` / Crimson `#B91C1C` / Slate `#64748B` | Success/Available, Temporary Hold/Warning, Error/Rejected, Blocked/Muted |

*Contrast Rule:* Never place Champagne Gold `#C6A15B` body text on Ivory `#F6F1E8` or White `#FFFFFF` due to low contrast; use `#17243A` or `#8A6A2E` (darkened antique gold) for readable text and reserve `#C6A15B` for borders, icons, dark-background accents, or buttons with dark `#17243A` text.

### 17.3 Typography
- **Headings (`h1`–`h4`):** Elegant high-contrast serif (`Cormorant Garamond` or `Playfair Display` via Google Fonts).
- **Body, Forms, Tables, Numbers:** Clean geometric/humanist sans-serif (`Plus Jakarta Sans` or `Inter`) with `tabular-nums` for pricing breakdowns and calendar dates.

### 17.4 Responsive & Interaction Standards
- Mobile-first breakpoints (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`).
- Minimum `44x44px` touch targets on calendar cells, buttons, and filter pills.
- Sticky bottom booking summary bar on mobile during the Booking Flow.

---

## 18. Recommended Project Structure

```text
virat_palace/
├── prd.md
├── .gitignore
├── client/                                 # React + Vite + Tailwind CSS (Vercel)
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.js
│   ├── .env.example
│   ├── public/
│   │   ├── robots.txt
│   │   └── favicon.ico
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── config/
│       │   └── constants.js                # Brand colors, enum labels (NO hardcoded prices/contacts)
│       ├── services/
│       │   ├── apiClient.js                # Axios instance withCredentials & 401 refresh interceptor
│       │   ├── publicService.js            # Settings, events, gallery, amenities, pricing, availability
│       │   ├── bookingService.js           # Holds, payment order/verify, status lookup
│       │   ├── meetingService.js
│       │   └── adminService.js             # Auth & all 12 admin CRUD/analytics endpoints
│       ├── context/
│       │   ├── AuthContext.jsx
│       │   └── SettingsContext.jsx         # Hydrates public venue settings across pages
│       ├── hooks/
│       │   ├── useDebounce.js
│       │   └── useDocumentTitle.js
│       ├── utils/
│       │   ├── formatCurrency.js           # INR formatting & "To be configured by owner" fallback
│       │   ├── formatDate.js
│       │   └── loadRazorpay.js             # Dynamic Checkout script loader
│       ├── components/
│       │   ├── common/                     # Button, Card, Modal, Loader, EmptyState, ProtectedRoute
│       │   ├── layout/                     # PublicLayout, Navbar, Footer, AdminLayout, AdminSidebar
│       │   ├── calendar/                   # AvailabilityCalendar, CalendarLegend
│       │   ├── gallery/                    # GalleryGrid, LightboxModal
│       │   └── booking/                    # PriceBreakdownCard, HoldCountdownTimer, RazorpayPayButton
│       └── pages/
│           ├── public/                     # All 12 required public pages
│           └── admin/                      # Login, Forgot/Reset Password + 12 Dashboard pages
│
└── server/                                 # Node.js + Express + Mongoose (Render / Railway)
    ├── package.json
    ├── .env.example
    └── src/
        ├── server.js                       # Entry point, DB connect, hold-expiry scheduler, graceful shutdown
        ├── app.js                          # Express app setup, Helmet, CORS, raw webhook route, /api/v1
        ├── config/
        │   ├── env.js                      # Zod-validated environment config
        │   ├── db.js                       # MongoDB Atlas connection
        │   ├── cloudinary.js               # Cloudinary v2 config
        │   ├── razorpay.js                 # Razorpay client instance
        │   └── mailer.js                   # Nodemailer SMTP transporter
        ├── models/                         # 11 Mongoose models matching Section 14
        ├── validations/                    # Zod schemas per module
        ├── middleware/
        │   ├── authMiddleware.js           # JWT cookie verification & owner RBAC
        │   ├── validateMiddleware.js       # Zod request parser
        │   ├── uploadMiddleware.js         # Multer + MIME + magic-byte validation
        │   ├── rateLimitMiddleware.js
        │   └── errorMiddleware.js
        ├── services/
        │   ├── pricingService.js           # Authoritative day-by-day pricing engine
        │   ├── availabilityService.js      # Transactional locks & expired hold cleanup
        │   ├── bookingService.js           # Booking lifecycle & code generation
        │   ├── paymentService.js           # Order creation, HMAC verification, webhook reconciliation
        │   ├── meetingService.js           # Slot checking & conflict guard
        │   ├── cloudinaryService.js        # Upload/destroy helpers
        │   ├── emailService.js             # Branded templates & SMTP dispatch
        │   └── auditService.js             # Immutable audit log writer
        ├── controllers/                    # Thin controllers delegating to services
        ├── routes/                         # /api/v1 route modules
        ├── jobs/
        │   └── expireHoldsJob.js           # Periodic temporary-hold cleanup
        └── seeds/
            └── seedInitialData.js          # Seeds owner user, 8 default event shells, singleton settings
```

---

## 19. Development Roadmap

| Phase | Focus Area | Key Deliverables |
| :--- | :--- | :--- |
| **Phase 1** | **Project Setup & Design System** | Initialize `client/` (Vite, Tailwind, Router, Axios) & `server/` (Express, Mongoose, Zod, Helmet, CORS); configure Royal Navy/Champagne Gold/Ivory design tokens, typography, and reusable UI primitives. |
| **Phase 2** | **Backend Core & Database** | Connect MongoDB Atlas Replica Set; implement all 11 Mongoose models, indexes, seed script (owner + event shells + unconfigured settings), `/api/v1/health`, error handling, and audit logging service. |
| **Phase 3** | **Owner Auth & Core Admin CRUD** | Implement JWT HTTP-only cookie auth, password reset flow, Cloudinary upload pipeline, and Admin modules for Settings, Owner Profile, Events, Gallery, and Facilities/Inventory. |
| **Phase 4** | **Public Website Pages** | Build all 12 public pages consuming live `/api/v1` endpoints, responsive mobile-first layouts, SEO metadata, gallery lightbox, and `"To be configured by owner"` guards. |
| **Phase 5** | **Pricing, Availability & Booking Engine** | Implement dynamic pricing engine, monthly calendar UI, MongoDB transactional date-locking, temporary hold expiry job, customer booking form, and owner manual booking & calendar blocking. |
| **Phase 6** | **Razorpay Payment Integration** | Implement backend order creation, Checkout JS flow, HMAC signature verification, raw-body webhook handler with idempotency, payment ledger UI, and expired-hold conflict handling. |
| **Phase 7** | **Meetings & Email Notifications** | Build Schedule a Meeting page, slot conflict prevention, Admin Meeting management (approve/reject/reschedule), and all Nodemailer SMTP HTML email templates. |
| **Phase 8** | **Security Hardening, Testing & Deployment** | Security audit (rate limits, NoSQL sanitization, CSP, RBAC), automated integration/unit tests, responsive/WCAG checks, deploy frontend to Vercel, backend to Render/Railway, configure live webhooks & backups. |

---

## 20. Acceptance Criteria

The Virat Palace platform is considered **production-ready** only when every criterion below passes verification:

### 20.1 Booking Conflict & Availability Tests
1. **Concurrent Double-Booking Prevention:** Two simultaneous `POST /api/v1/bookings/hold` requests for overlapping date ranges result in exactly **one** `201 Created` and **one** `409 Conflict`; `availability` contains only one lock per date.
2. **Range Spanning Protection:** Selecting a multi-day range that includes even one `booked`, `blocked`, or active `temporary_hold` date is rejected on both frontend calendar and backend transaction (`409 Conflict`).
3. **Hold Expiry Release:** After `bookingHoldMinutes` elapses without verified payment, the booking transitions to `expired` and all associated dates immediately return to `available` on the calendar.
4. **Manual Block Safety:** Owner cannot block a date that already has a `confirmed` booking or active `temporary_hold` (`409 Conflict`).

### 20.2 Payment Verification & Webhook Tests
5. **Secret Isolation:** Neither `RAZORPAY_KEY_SECRET` nor `RAZORPAY_WEBHOOK_SECRET` appears anywhere in client bundle or network responses.
6. **Signature Enforcement:** Submitting a tampered `razorpay_signature` to `/api/v1/payments/verify` returns `400`, leaves booking unconfirmed, and logs an audit entry.
7. **Failed Payment Isolation:** A simulated `payment.failed` event never marks a booking `confirmed` and allows retry within the active hold window.
8. **Webhook Idempotency:** Replaying the identical Razorpay `payment.captured` webhook payload multiple times produces `200 OK` without duplicating `payments` records, corrupting balances, or sending duplicate confirmation emails.
9. **Server-Authoritative Pricing:** Modifying price figures in browser devtools before submitting a booking has zero effect; backend computes and charges the exact server-calculated amount.

### 20.3 Authentication & Admin Permission Tests
10. **No Public Registration:** No route or API exists for public admin account creation.
11. **Protected Admin Endpoints:** Calling any `/admin/*`, `POST/PATCH/DELETE` management route, or `GET /bookings` without valid owner HTTP-only cookies returns `401 Unauthorized`.
12. **Password Reset Security:** Expired or tampered password reset tokens are rejected (`400`); successful reset invalidates prior refresh tokens.
13. **Audit Trail Completeness:** Login, booking confirmation/cancellation, manual date blocking, pricing updates, gallery deletions, and settings edits each create an accurate `auditLogs` entry.

### 20.4 Meeting, Email & Configuration Tests
14. **Meeting Slot Conflict Prevention:** Approving a meeting locks that date/time slot; attempting to approve a second meeting for the same date and slot returns `409 Conflict`.
15. **Email Delivery Coverage:** All 8 customer/owner notification triggers + password reset dispatch properly formatted HTML emails via SMTP without crashing requests if SMTP times out.
16. **Dynamic Configuration Compliance:** With a freshly seeded database, zero hardcoded prices, phone numbers, or emails appear; unconfigured fields cleanly display `"To be configured by owner"` and unpriced events cannot be checked out online until configured by the owner.

### 20.5 Responsive UI, Accessibility & Performance Tests
17. **Responsive Viewports:** All 12 public pages and Admin Dashboard modules render cleanly without horizontal overflow at `360px` (mobile), `768px` (tablet), and `1280px+` (desktop).
18. **Accessibility & Contrast:** All interactive controls are keyboard reachable, modals trap/restore focus, images carry `alt` text, and text meets WCAG 2.1 AA contrast.
19. **Production Security Headers & Build:** Production frontend builds cleanly (`vite build`), backend passes healthcheck with Helmet/CORS/rate-limiting active, and image uploads reject invalid MIME types or files `> 5 MB`.
