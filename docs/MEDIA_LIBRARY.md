# Postloom Media Library

## Purpose
Give Content Studio its own first-party photo/video uploader while retaining externally hosted media links already stored in `media_assets.external_url`.

## Storage contract
- Private bucket: `postloom-media`.
- Maximum object size: 104,857,600 bytes (100 MiB).
- Accepted MIME types: JPEG, PNG, WebP, GIF, HEIC, MP4, QuickTime and WebM.
- Object key: `{auth.uid()}/{listing_id}/{uuid}.{extension}`.
- Storage object SELECT/INSERT/UPDATE/DELETE requires the first object-key folder to equal `auth.uid()` and `private.is_app_owner()` to return true.
- Previews use short-lived signed URLs. The bucket is never public.

## Data model
- Uploaded files create `media_assets` rows using existing `storage_path`, `mime_type`, `file_size_bytes`, and `metadata` fields.
- Existing `external_url` rows remain valid and are not transformed.
- `content_draft_media` records ordered asset selections for a content draft.
- Composite foreign keys enforce that the draft and selected asset belong to the same owner and listing. Existing owner RLS applies, with an additional `private.is_app_owner()` check.

## UI behavior
- Multi-file picker, accepted-type and size validation, sequential uploads, per-file active/error/completed feedback, private signed image/video previews, selection and deletion.
- Draft selections are saved with the platform-specific draft.
- The uploader sends authenticated Supabase Storage requests with XMLHttpRequest upload events and displays byte-level percentage progress for each file. Resumable/TUS uploads are not included in this initial version.
- Deleting an asset removes its object and database record; draft associations cascade with the asset row.

## Migration and verification
Apply migrations in lexical order, including `20261218000005_private_media_library.sql`. Run `npm run verify` and `supabase test db`. The hosted deployment gate also requires verifying upload, signed read, delete, and owner isolation against the deployed app before production promotion.

## Current delivery status

**Deployed and verified — 2026-12-18.** PR #6 was merged into `main` at commit `bbf490327961397850a01e7946739f78e4063f3c`. The production Vercel deployment is READY. The uploader includes byte-level transfer percentage feedback. Hosted Supabase migration `20261218000005_private_media_library` is applied and registered under the exact repository migration version. The hosted `postloom-media` bucket is private, capped at 100 MiB per file, and has owner-scoped SELECT/INSERT/UPDATE/DELETE policies; `content_draft_media` has RLS enabled and an owner-only policy.

CI on the production commit passed TypeScript typecheck, unit tests, production build and bundle-secret scan (frontend run #127), plus full migration replay and pgTAP checks (database run #27). The Auth/API integration passed 34 checks, including real Storage API upload, private read, non-owner upload/read denial, delete, and database/draft association cleanup. The disposable local Supabase stack was stopped after verification.
