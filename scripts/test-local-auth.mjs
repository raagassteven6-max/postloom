import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";

const apiUrl = process.env.API_URL ?? process.env.SUPABASE_URL;
const anonKey = process.env.ANON_KEY ?? process.env.PUBLISHABLE_KEY;
const serviceKey = process.env.SERVICE_ROLE_KEY ?? process.env.SECRET_KEY;
const dbUrl = process.env.DB_URL ?? process.env.DATABASE_URL;

for (const [name, value] of Object.entries({ API_URL: apiUrl, ANON_KEY: anonKey, SERVICE_ROLE_KEY: serviceKey, DB_URL: dbUrl })) {
  if (!value) throw new Error("Missing " + name + "; check the Supabase status environment output.");
}

const base = apiUrl.replace(/\/$/, "");
const password = "P0stloom-" + randomUUID() + "-Aa9!";
const ownerEmail = "postloom-owner-" + randomUUID() + "@example.test";
const strangerEmail = "postloom-stranger-" + randomUUID() + "@example.test";
const checks = [];

function check(condition, message) {
  if (!condition) throw new Error("FAIL: " + message);
  checks.push(message);
  process.stdout.write("PASS: " + message + "\n");
}

async function request(path, { method = "GET", key = anonKey, token, body, prefer } = {}) {
  const headers = { apikey: key };
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (prefer) headers.Prefer = prefer;
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  return { status: response.status, data, raw };
}

async function requestBinary(path, { method = "GET", token, body, contentType = "application/octet-stream" } = {}) {
  const headers = { apikey: anonKey, "Content-Type": contentType };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(base + path, { method, headers, body });
  return { status: response.status, raw: await response.text() };
}

async function createAuthUser(email) {
  const result = await request("/auth/v1/admin/users", {
    method: "POST",
    key: serviceKey,
    token: serviceKey,
    body: { email, password, email_confirm: true },
  });
  if (result.status < 200 || result.status >= 300) {
    throw new Error("Auth admin user creation failed (" + result.status + "): " + result.raw);
  }
  return result.data.user ?? result.data;
}

async function signIn(email) {
  const result = await request("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: { email, password },
  });
  if (result.status !== 200 || !result.data?.access_token || !result.data?.user?.id) {
    throw new Error("Auth password sign-in failed (" + result.status + "): " + result.raw);
  }
  return result.data;
}

function sql(sqlText, variables = {}) {
  const args = [dbUrl, "-v", "ON_ERROR_STOP=1"];
  for (const [name, value] of Object.entries(variables)) args.push("-v", name + "=" + value);
  // Feed SQL on stdin: psql performs :'variable' interpolation for stdin scripts,
  // unlike SQL passed as a single -c command argument.
  execFileSync("psql", [...args, "-f", "-"], { input: sqlText, stdio: ["pipe", "inherit", "inherit"] });
}

const owner = await createAuthUser(ownerEmail);
const stranger = await createAuthUser(strangerEmail);
check(Boolean(owner.id && stranger.id && owner.id !== stranger.id), "local Supabase Auth creates two distinct users");

const ownerSession = await signIn(ownerEmail);
const strangerSession = await signIn(strangerEmail);
check(ownerSession.user.id === owner.id && strangerSession.user.id === stranger.id, "both users sign in through the local GoTrue password flow");

sql(
  "insert into public.app_owner(singleton,user_id) values (true, :'owner_id'::uuid);",
  { owner_id: owner.id },
);
check(true, "trusted local database bootstrap configures exactly one app owner");

const ownerRpc = await request("/rest/v1/rpc/is_current_app_owner", {
  method: "POST",
  token: ownerSession.access_token,
  body: {},
});
const strangerRpc = await request("/rest/v1/rpc/is_current_app_owner", {
  method: "POST",
  token: strangerSession.access_token,
  body: {},
});
check(ownerRpc.status === 200 && ownerRpc.data === true, "owner JWT passes is_current_app_owner through PostgREST");
check(strangerRpc.status === 200 && strangerRpc.data === false, "stranger JWT fails is_current_app_owner through PostgREST");

const listingResult = await request("/rest/v1/listings", {
  method: "POST",
  token: ownerSession.access_token,
  prefer: "return=representation",
  body: { title: "Local Auth integration fixture", property_type: "condominium", transaction_type: "sale", price_amount: 4500000, city: "Cebu City", province: "Cebu", bedrooms: 2, bathrooms: 2, floor_area_sqm: 68.5, lot_area_sqm: 0, description: "Integration test property details" },
});
check(listingResult.status === 201 && Array.isArray(listingResult.data) && listingResult.data.length === 1 && listingResult.data[0].price_amount === 4500000 && listingResult.data[0].property_type === "condominium" && listingResult.data[0].bedrooms === 2, "owner creates a fully populated property listing through the authenticated REST API");
const listingId = listingResult.data[0].id;

const sourceResult = await request("/rest/v1/source_posts", {
  method: "POST",
  token: ownerSession.access_token,
  prefer: "return=representation",
  body: { listing_id: listingId, source_url: "https://example.test/postloom-auth-test" },
});
check(sourceResult.status === 201, "owner creates a source post through the authenticated REST API");

const mediaResult = await request("/rest/v1/media_assets", {
  method: "POST",
  token: ownerSession.access_token,
  prefer: "return=representation",
  body: { listing_id: listingId, media_type: "image", external_url: "https://example.test/postloom-auth-test.jpg" },
});
check(mediaResult.status === 201, "owner creates a media asset through the authenticated REST API");

const storagePath = owner.id + "/" + listingId + "/" + randomUUID() + ".jpg";
const storageUpload = await requestBinary("/storage/v1/object/postloom-media/" + storagePath, {
  method: "POST", token: ownerSession.access_token, body: Buffer.from("Postloom private media integration fixture"),
  contentType: "image/jpeg",
});
check(storageUpload.status === 200, "owner uploads a private media object through the Supabase Storage API");
const strangerStorageUpload = await requestBinary("/storage/v1/object/postloom-media/" + stranger.id + "/" + listingId + "/" + randomUUID() + ".jpg", {
  method: "POST", token: strangerSession.access_token, body: Buffer.from("not allowed"), contentType: "image/jpeg",
});
check(strangerStorageUpload.status >= 400, "non-owner cannot upload into the private Postloom media bucket");
const uploadedAssetResult = await request("/rest/v1/media_assets", {
  method: "POST", token: ownerSession.access_token, prefer: "return=representation",
  body: { listing_id: listingId, media_type: "image", origin_type: "original", storage_path: storagePath, mime_type: "image/jpeg", file_size_bytes: 43, metadata: { original_filename: "fixture.jpg" } },
});
check(uploadedAssetResult.status === 201, "owner registers uploaded media using media_assets.storage_path and metadata");
const uploadedAssetId = uploadedAssetResult.data[0].id;
const ownerStorageRead = await requestBinary("/storage/v1/object/authenticated/postloom-media/" + storagePath, { token: ownerSession.access_token });
check(ownerStorageRead.status === 200 && ownerStorageRead.raw.includes("Postloom private media integration fixture"), "owner reads the private uploaded media object");
const strangerStorageRead = await requestBinary("/storage/v1/object/authenticated/postloom-media/" + storagePath, { token: strangerSession.access_token });
check(strangerStorageRead.status >= 400, "non-owner cannot read the private uploaded media object");

const draftResult = await request("/rest/v1/content_drafts", {
  method: "POST",
  token: ownerSession.access_token,
  prefer: "return=representation",
  body: { listing_id: listingId, platform: "facebook", title: "Integration draft", caption: "Verified listing details only", status: "draft" },
});
check(draftResult.status === 201 && draftResult.data?.[0]?.status === "draft", "owner can save a platform-specific content draft through PostgREST");
const contentDraftId = draftResult.data[0].id;
const draftMediaLink = await request("/rest/v1/content_draft_media", {
  method: "POST", token: ownerSession.access_token, prefer: "return=representation",
  body: { draft_id: contentDraftId, listing_id: listingId, media_asset_id: uploadedAssetId, sort_order: 0 },
});
check(draftMediaLink.status === 201, "owner attaches an uploaded asset to the platform-specific draft");
const strangerDraftMedia = await request("/rest/v1/content_draft_media?select=id&draft_id=eq." + contentDraftId, { token: strangerSession.access_token });
check(strangerDraftMedia.status === 200 && strangerDraftMedia.data?.length === 0, "non-owner cannot read another owner's draft media associations");

const draftUpdate = await request("/rest/v1/content_drafts?id=eq." + contentDraftId, {
  method: "PATCH",
  token: ownerSession.access_token,
  prefer: "return=representation",
  body: { caption: "Edited caption", status: "approved", approved_at: new Date().toISOString() },
});
check(draftUpdate.status === 200 && draftUpdate.data?.[0]?.status === "approved" && draftUpdate.data?.[0]?.caption === "Edited caption", "owner can edit and approve a saved content draft");
const ownerDrafts = await request("/rest/v1/content_drafts?select=id,title,status&listing_id=eq." + listingId, {
  token: ownerSession.access_token,
});
check(ownerDrafts.status === 200 && ownerDrafts.data?.length === 1, "owner can list drafts attached to their listing");
const strangerDrafts = await request("/rest/v1/content_drafts?select=id&listing_id=eq." + listingId, {
  token: strangerSession.access_token,
});
check(strangerDrafts.status === 200 && Array.isArray(strangerDrafts.data) && strangerDrafts.data.length === 0, "stranger cannot read the owner's content drafts");
const strangerDraftInsert = await request("/rest/v1/content_drafts", {
  method: "POST",
  token: strangerSession.access_token,
  body: { listing_id: listingId, platform: "facebook", title: "Forbidden draft", caption: "Not allowed" },
});
check(strangerDraftInsert.status >= 400, "stranger cannot create a content draft for the owner's listing");
const strangerDraftUpdate = await request("/rest/v1/content_drafts?id=eq." + contentDraftId, {
  method: "PATCH",
  token: strangerSession.access_token,
  prefer: "return=representation",
  body: { caption: "Unauthorized edit" },
});
check(strangerDraftUpdate.status === 200 && Array.isArray(strangerDraftUpdate.data) && strangerDraftUpdate.data.length === 0, "stranger cannot update the owner's content draft");

const ownerStatusUpdate = await request("/rest/v1/listings?id=eq." + listingId, {
  method: "PATCH",
  token: ownerSession.access_token,
  prefer: "return=representation",
  body: { workflow_status: "ready" },
});
check(ownerStatusUpdate.status === 200 && ownerStatusUpdate.data?.[0]?.workflow_status === "ready", "owner can update a listing workflow status through PostgREST");

const ownerSources = await request("/rest/v1/source_posts?select=id,source_url&listing_id=eq." + listingId, {
  token: ownerSession.access_token,
});
check(ownerSources.status === 200 && ownerSources.data?.length === 1, "owner can read source posts attached to the listing");

const ownerMedia = await request("/rest/v1/media_assets?select=id,external_url&listing_id=eq." + listingId, {
  token: ownerSession.access_token,
});
check(ownerMedia.status === 200 && ownerMedia.data?.length === 1, "owner can read media links attached to the listing");

const strangerRead = await request("/rest/v1/listings?select=id,title", {
  token: strangerSession.access_token,
});
check(strangerRead.status === 200 && Array.isArray(strangerRead.data) && strangerRead.data.length === 0, "stranger cannot read the owner's listing through PostgREST");

const strangerRelatedRead = await Promise.all([
  request("/rest/v1/source_posts?select=id&listing_id=eq." + listingId, { token: strangerSession.access_token }),
  request("/rest/v1/media_assets?select=id&listing_id=eq." + listingId, { token: strangerSession.access_token }),
]);
check(strangerRelatedRead.every((result) => result.status === 200 && Array.isArray(result.data) && result.data.length === 0), "stranger cannot read the owner's source posts or media links");

const strangerInsert = await request("/rest/v1/listings", {
  method: "POST",
  token: strangerSession.access_token,
  body: { title: "Unauthorized stranger listing" },
});
check(strangerInsert.status >= 400, "stranger cannot insert a listing through PostgREST");

const strangerUpdate = await request("/rest/v1/listings?id=eq." + listingId, {
  method: "PATCH",
  token: strangerSession.access_token,
  prefer: "return=representation",
  body: { title: "Unauthorized update" },
});
check(strangerUpdate.status === 200 && Array.isArray(strangerUpdate.data) && strangerUpdate.data.length === 0, "stranger cannot update the owner's listing");

const anonRead = await request("/rest/v1/listings?select=id");
check(anonRead.status >= 400, "anonymous API key cannot read listings");

const ownerTableRead = await request("/rest/v1/app_owner?select=singleton", {
  token: ownerSession.access_token,
});
check(ownerTableRead.status >= 400, "authenticated owner cannot read app_owner directly");

const strangerListingId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef";
sql(
  "insert into public.listings(id,owner_id,title) values (:'listing_id'::uuid, :'stranger_id'::uuid, 'Stranger-owned FK fixture');",
  { listing_id: strangerListingId, stranger_id: stranger.id },
);
const crossOwner = await request("/rest/v1/source_posts", {
  method: "POST",
  token: ownerSession.access_token,
  body: { listing_id: strangerListingId, source_url: "https://example.test/cross-owner" },
});
check(crossOwner.status === 409 && crossOwner.data?.code === "23503", "composite foreign key rejects cross-owner source/listing attachment");

const storageDelete = await request("/storage/v1/object/postloom-media", {
  method: "DELETE", token: ownerSession.access_token, body: { prefixes: [storagePath] },
});
check(storageDelete.status === 200, "owner deletes an uploaded media object through the Storage API");
const deletedStorageRead = await requestBinary("/storage/v1/object/authenticated/postloom-media/" + storagePath, { token: ownerSession.access_token });
check(deletedStorageRead.status >= 400, "deleted media object is no longer readable");
const uploadedAssetDelete = await request("/rest/v1/media_assets?id=eq." + uploadedAssetId, {
  method: "DELETE", token: ownerSession.access_token,
});
check(uploadedAssetDelete.status === 204, "owner deletes the media asset record and its draft association");

process.stdout.write("\nSupabase local Auth/API integration: " + checks.length + " checks passed.\n");
