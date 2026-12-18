import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extractFacebookPost } from "../supabase/functions/_shared/facebook-post.ts";

describe("extractFacebookPost", () => {
  it("extracts all images only from the post attachment collection", () => {
    const html = `
      <meta property="og:description" content="Beautiful home for sale. 3 bedrooms." />
      <script type="application/json">{"user":{"profile_picture":{"uri":"https://scontent.fbcdn.net/profile.jpg"},"icon":{"uri":"https://scontent.fbcdn.net/icon.png"}},"attachments":[
        {"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-a.jpg?width=1"}}},
        {"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-b.jpg?width=1"}}},
        {"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-c.jpg?width=1"}}}
      ]}</script>`;
    const result = extractFacebookPost(html);
    assert.equal(result.caption, "Beautiful home for sale. 3 bedrooms.");
    assert.equal(result.media.length, 3);
    assert.ok(result.media.every(item => !item.url.includes("profile") && !item.url.includes("icon")));
  });

  it("extracts attached video and post caption from structured data", () => {
    const html = `<script type="application/json">{"message":{"text":"Caption from post"},"attachments":[{"media":{"playable_url":"https://video.fbcdn.net/clip.mp4?x=1"}}]}</script>`;
    const result = extractFacebookPost(html);
    assert.equal(result.caption, "Caption from post");
    assert.equal(result.media.length, 1);
    assert.equal(result.media[0].mediaType, "video");
  });

  it("deduplicates different signed URLs for the same attachment", () => {
    const html = `<script type="application/json">{"attachments":[{"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-a.jpg?width=1"}}},{"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-a.jpg?width=2"}}}]}</script>`;
    assert.equal(extractFacebookPost(html).media.length, 1);
  });

  it("does not truncate posts with more than twelve media attachments", () => {
    const attachments = Array.from({length:15},(_,i)=>({media:{image:{uri:`https://scontent.fbcdn.net/photo-${i}.jpg`}}}));
    const html = `<script type="application/json">${JSON.stringify({attachments})}</script>`;
    assert.equal(extractFacebookPost(html).media.length, 15);
  });
});
