import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resolveFacebookSourceUrl, extractPropertyFacts } from "../src/modules/content/sourcePostUrl";
describe("Facebook source URL resolver", () => {
  it("normalizes post URLs and strips tracking", () => {
    const r = resolveFacebookSourceUrl("https://www.facebook.com/page/posts/123456789012345?ref=share");
    assert.equal(r.postId, "123456789012345"); assert.equal(r.canonicalUrl, "https://www.facebook.com/page/posts/123456789012345");
  });
  it("recognizes permalink IDs", () => assert.equal(resolveFacebookSourceUrl("https://www.facebook.com/permalink.php?story_fbid=123456789012345&id=987654321").postId, "123456789012345"));
  it("rejects foreign hosts, HTTP, credentials and redirect wrappers", () => {
    for (const u of ["https://evil.example/posts/123456789012345","http://facebook.com/posts/123456789012345","https://a:b@facebook.com/posts/123456789012345","https://www.facebook.com/l.php?u=https://evil.example"]) assert.throws(() => resolveFacebookSourceUrl(u));
  });
  it("leaves unsupported shapes unresolved", () => assert.equal(resolveFacebookSourceUrl("https://www.facebook.com/somepage").kind, "unsupported"));
  it("accepts short Facebook watch references without inventing a post ID", () => { const r = resolveFacebookSourceUrl("https://fb.watch/AbCdEf123/"); assert.equal(r.kind, "watch"); assert.equal(r.postId, null); });
  it("rejects non-standard ports and oversized input", () => { assert.throws(() => resolveFacebookSourceUrl("https://facebook.com:8443/posts/123456789012345")); assert.throws(() => resolveFacebookSourceUrl("https://facebook.com/" + "x".repeat(2050))); });
});
describe("property fact hints", () => {
  it("extracts only explicit facts", () => assert.deepEqual(extractPropertyFacts("₱4,500,000 · 3 bedrooms · 2 bathrooms"), {priceText:"₱4,500,000",bedrooms:3,bathrooms:2}));
  it("does not invent facts", () => assert.deepEqual(extractPropertyFacts("Nice house"), {}));
});
