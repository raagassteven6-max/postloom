import test from "node:test";
import assert from "node:assert/strict";
import { normalizeFacebookSourceUrl, extractPropertyFacts } from "../src/lib/facebook-import-core";

test("normalizes supported post URL hosts and strips tracking parameters", () => {
  const result = normalizeFacebookSourceUrl("https://m.facebook.com/123/posts/456?mibextid=abc");
  assert.equal(result.kind, "post");
  assert.equal(result.postId, "456");
  assert.equal(result.canonicalUrl, "https://m.facebook.com/123/posts/456");
});

test("recognizes group, reel, watch, photo, share and fb.watch links", () => {
  assert.equal(normalizeFacebookSourceUrl("https://www.facebook.com/groups/12/posts/34").postId, "34");
  assert.equal(normalizeFacebookSourceUrl("https://facebook.com/reel/123").kind, "reel");
  assert.equal(normalizeFacebookSourceUrl("https://facebook.com/watch/?v=456").postId, "456");
  assert.equal(normalizeFacebookSourceUrl("https://facebook.com/photo.php?fbid=789").postId, "789");
  assert.equal(normalizeFacebookSourceUrl("https://facebook.com/share/p/AbC123").shareCode, "AbC123");
  assert.equal(normalizeFacebookSourceUrl("https://fb.watch/xyz/").kind, "video");
});

test("rejects insecure, credentialed, redirect and foreign-host URLs", () => {
  for (const value of [
    "http://facebook.com/posts/1",
    "https://evil.example/posts/1",
    "https://user:pass@facebook.com/posts/1",
    "https://facebook.com/l.php?u=https://evil.example",
    "https://facebook.com/posts/1?u=https://evil.example"
  ]) assert.throws(() => normalizeFacebookSourceUrl(value));
});

test("extracts conservative property facts without inventing missing values", () => {
  const facts = extractPropertyFacts("₱4,500,000\n3 bedrooms, 2 bathrooms\nFloor area: 120 sqm\nLot area: 80 sqm\nLocation: Cebu City");
  assert.equal(facts.price, "4500000");
  assert.equal(facts.currency, "PHP");
  assert.equal(facts.bedrooms, 3);
  assert.equal(facts.bathrooms, 2);
  assert.equal(facts.floorAreaSqm, 120);
  assert.equal(facts.lotAreaSqm, 80);
  assert.equal(facts.location, "Cebu City");
  assert.equal(extractPropertyFacts("Beautiful house for sale").price, null);
});
