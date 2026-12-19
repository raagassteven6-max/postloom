import test from "node:test";
import assert from "node:assert/strict";
import { chooseSourcePreviewId, isCurrentSourcePreviewRequest } from "../src/modules/content/sourcePreviewState";

const posts = [{ id: "post-a" }, { id: "post-b" }];

test("a newly checked URL replaces the previously selected source preview", () => {
  assert.equal(chooseSourcePreviewId(posts, "post-b", "post-a"), "post-b");
});

test("checking a new URL clears the old preview while the request is loading", () => {
  assert.equal(chooseSourcePreviewId(posts, "__clear__", "post-a"), "");
});

test("a failed new check does not restore the previous preview", () => {
  const cleared = chooseSourcePreviewId(posts, "__clear__", "post-a");
  assert.equal(chooseSourcePreviewId([], "__clear__", cleared), "");
});

test("late media from the previous URL cannot overwrite the new preview", () => {
  assert.equal(isCurrentSourcePreviewRequest("post-a", "post-b", false), false);
  assert.equal(isCurrentSourcePreviewRequest("post-b", "post-b", true), true);
});

test("the selected saved source remains independently addressable as its own draft source", () => {
  assert.equal(chooseSourcePreviewId(posts, "post-a", "post-b"), "post-a");
});
