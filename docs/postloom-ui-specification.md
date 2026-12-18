# Postloom UI Specification
Version 1.0 · Responsive light workspace · Implementation baseline

## Product intent
Postloom is a private, single-user property content workspace. A saved listing is the reusable source record; each platform receives a separate content draft. Workflow: save listing → select listing → create Facebook or Instagram draft → edit/save → submit for review → approve. Approval is never equivalent to publishing.

## Visual system
- Appearance: light; personality: modern; accent: teal; navigation: horizontal top bar.
- Background #F5F8F8; surface #FFFFFF; primary #087F78; hover #06645F; pale teal #E0F1EF; text #152C35; muted #60747A; border #E3EAEA; danger #C44747.
- Inter with system sans-serif fallback. Page titles 26px desktop; section headings 16–20px; body 14px; labels 12px.
- Cards radius 12px; controls radius 8px; subtle borders and minimal shadows. Max content width 1480px; desktop padding 32–56px; mobile padding 16px.

## Application shell
Sticky white top bar with Postloom mark, Overview (/), Listings (/listings), Content Studio (/studio), Drafts (/drafts), Settings (/settings), account identity and Sign out. Mobile collapses primary navigation behind an accessible menu button. Preserve owner-only route protection.

## Screen specifications
### Overview (/)
Use existing DashboardPage and real queries for listings, source posts, media assets and ready listings. Include Add listing, recent property records and view-all navigation. Loading, query error and empty-inventory states are required. Do not invent draft analytics.

### Listings (/listings)
Use existing ListingIntakePage and existing listings/source_posts/media_assets contracts. Preserve search, selection, linked source and media details, workflow status and existing create/edit behavior. Detail/list columns stack on small screens.

### Listing Details (/listings/:id)
Load the selected listing using existing listing fields. Show title, type, transaction, location, price, bedrooms, bathrooms, floor/lot area, workflow/availability, description and update date. Provide Edit listing and Create content. Distinguish loading, missing record and query error.

### Add/Edit Listing (/listings/new, /listings/:id/edit)
Use fields title, property_type, transaction_type, price_amount, currency_code (PHP), address_text, city, province, bedrooms, bathrooms, floor_area_sqm, lot_area_sqm and description. Title is required; optional facts stay optional; numeric values are non-negative. Load existing values before edit. Save through existing Supabase client and return to detail. Preserve input on failure and indicate unsaved changes.

### Content Studio (/studio)
Preserve existing ContentStudioPage and content_drafts contract. Select saved listing and platform, prepare editable caption from stored facts, save explicitly and manage status. Facebook and Instagram drafts must remain separate. No external publishing, scheduling or account authorization.

### Draft Management (/drafts)
Query content_drafts and linked listing titles. Filter all/draft/in_review/approved/archived. Show platform, listing, updated date, excerpt and status. Draft can move to in_review, approved or archived. Approval is a database workflow update only. Empty and error states required.

### Settings (/settings)
Show owner-only workspace, PHP currency, supported draft platforms and visual defaults. Avoid non-functional integration, billing or team controls. Informational settings must not pretend to persist if not stored.

## Responsive behavior
- >=1200px: full top nav, multi-column detail/form layouts.
- 641–1199px: compact nav and reduced columns.
- <=640px: collapsible nav, stacked forms/cards, full-width primary actions, readable two-column facts.
- Avoid page-level horizontal overflow; controls remain keyboard reachable and touch targets are about 40px minimum.

## Shared interaction and state rules
Use semantic labels, visible focus, accessible nav name, aria-expanded on mobile menu, text-labelled status pills, role=alert errors and role=status confirmations. Distinguish loading, empty, validation, saving, success and failure. Archive is a status update, not deletion. Do not clear user input on failed saves.

## Data and scope constraints
Continue using existing Supabase browser client and current tables listings, source_posts, media_assets and content_drafts. No hosted database migrations, RLS/Auth/functions/settings changes or deployment. No Facebook/Instagram publishing, scheduling or external API calls. No fabricated records, team roles, billing, advanced analytics or complex media-origin/duplicate-review workflows.

## Acceptance criteria
- [ ] All seven requested screens have reachable routes.
- [ ] Existing auth guard and database contracts are preserved.
- [ ] Top navigation works at desktop and mobile widths.
- [ ] Listing detail and add/edit use current listings schema.
- [ ] Platform-specific drafts remain separate.
- [ ] Review/approval is distinct from publishing.
- [ ] Loading, empty and error states are explicit.
- [ ] Mobile pages stack without page-level horizontal overflow.
- [ ] Settings do not advertise unimplemented integrations.
- [ ] Typecheck, tests and production build pass in a network-enabled checkout before merge.

## Verification limitation
The GitHub connector supports Git object operations but cannot execute npm scripts, and the execution container could not resolve github.com for cloning. Local typecheck, tests, build and browser/device verification are therefore not claimed. Run repository CI or a network-enabled checkout before merging.


## Media library implementation addendum
- Bucket: private `postloom-media`; object path begins with authenticated owner UUID and listing UUID.
- Maximum file size: 100 MiB per file. Allowed: JPEG, PNG, WebP, GIF, HEIC, MP4, QuickTime and WebM.
- Use short-lived signed URLs for previews; never make the bucket public.
- `media_assets.storage_path` stores uploaded object keys; `external_url` remains for externally hosted assets.
- `content_draft_media` persists draft selections and constrains each asset to the same owner and listing as the draft.
- Initial uploads are multi-file with per-file validation and completion/error status. Byte-level progress and resumable transfers are not part of this version.
