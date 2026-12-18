import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extractFacebookPost } from "../supabase/functions/_shared/facebook-post.ts";

describe("extractFacebookPost", () => {
  it("collects every carousel image from embedded Facebook state and removes duplicate renditions", () => {
    const html = `
      <meta property="og:description" content="Beautiful home for sale. 3 bedrooms." />
      <meta property="og:image" content="https://scontent.fbcdn.net/v/t1/photo-a.jpg?width=1" />
      <meta name="twitter:image" content="https://scontent.fbcdn.net/v/t1/photo-a.jpg?width=2" />
      <script>window.__data = {"photo_image":"https://scontent.fbcdn.net/v/t1/photo-b.jpg?width=1",
        "photo_image_2":"https://scontent.fbcdn.net/v/t1/photo-c.jpg?width=1"};</script>`;
    const result = extractFacebookPost(html);
    assert.equal(result.caption, "Beautiful home for sale. 3 bedrooms.");
    assert.equal(result.media.length, 3);
    assert.deepEqual(result.media.map(item => item.mediaType), ["image", "image", "image"]);
  });

  it("extracts video references and author metadata", () => {
    const html = `
      <meta property="og:title" content="Page Author" />
      <meta property="og:video" content="https://video.fbcdn.net/v/t42/video.mp4?x=1" />
      <script>{"playable_url":"https://video.fbcdn.net/v/t42/video.mp4?x=2"}</script>`;
    const result = extractFacebookPost(html);
    assert.equal(result.author, "Page Author");
    assert.equal(result.media.length, 1);
    assert.equal(result.media[0].mediaType, "video");
  });

  it("does not truncate posts with more than twelve media attachments", () => {
    const attachments = Array.from({ length: 15 }, (_, index) =>
      `"photo_image_${index}":"https://scontent.fbcdn.net/v/t1/photo-${index}.jpg?width=1"`).join(",");
    const result = extractFacebookPost(`<script>{${attachments}}</script>`);
    assert.equal(result.media.length, 15);
  });
});
