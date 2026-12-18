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
- The uploader uses Supabase Storage's standard upload call. This version does not expose byte-level transfer percentages or resumable/TUS upload.
- Deleting an asset removes its object and database record; draft associations cascade with the asset row.

## Migration and verification
Apply migrations in lexical order, including `20261218000005_private_media_library.sql`. Run `npm run verify` and `supabase test db`. The hosted deployment gate also requires verifying upload, signed read, delete, and owner isolation against the deployed app before production promotion.

## Current delivery status
Implementation is under PR #6. A first CI run caught and led to correction of a TypeScript declaration typo. The follow-up CI and hosted Storage checks must pass before this feature is described as deployed.
