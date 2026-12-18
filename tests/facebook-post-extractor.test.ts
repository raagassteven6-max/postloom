import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extractFacebookPost } from "../supabase/functions/_shared/facebook-post.ts";

describe("extractFacebookPost", () => {
  it("extracts all images only from the post attachment collection", () => {
    const html = `
      <meta property="og:description" content="Beautiful home for sale. 3 bedrooms." />
      <script type="application/json">{"feed_unit":{"id":"999999999","attachments":[{"media":{"image":{"uri":"https://scontent.fbcdn.net/unrelated-feed.jpg"}}}]},"target_post":{"id":"123456789","user":{"profile_picture":{"uri":"https://scontent.fbcdn.net/profile.jpg"},"icon":{"uri":"https://scontent.fbcdn.net/icon.png"}},"attachments":[
        {"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-a.jpg?width=1"}}},
        {"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-b.jpg?width=1"}}},
        {"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-c.jpg?width=1"}}}
      ]}</script>`;
    const result = extractFacebookPost(html, "https://www.facebook.com/posts/123456789");
    assert.equal(result.caption, "Beautiful home for sale. 3 bedrooms.");
    assert.equal(result.media.length, 3);
    assert.ok(result.media.every(item => !item.url.includes("profile") && !item.url.includes("icon")));
  });

  it("extracts attached video and post caption from structured data", () => {
    const html = `<script type="application/json">{"id":"123456789","message":{"text":"Caption from post"},"attachments":[{"media":{"playable_url":"https://video.fbcdn.net/clip.mp4?x=1"}}]}</script>`;
    const result = extractFacebookPost(html, "https://www.facebook.com/posts/123456789");
    assert.equal(result.caption, "Caption from post");
    assert.equal(result.media.length, 1);
    assert.equal(result.media[0]?.mediaType, "video");
  });

  it("deduplicates different signed URLs for the same attachment", () => {
    const html = `<script type="application/json">{"id":"123456789","attachments":[{"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-a.jpg?width=1"}}},{"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-a.jpg?width=2"}}}]}</script>`;
    assert.equal(extractFacebookPost(html, "https://www.facebook.com/posts/123456789").media.length, 1);
  });

  it("rejects attachment collections belonging to other feed posts", () => {
    const html = `<script type="application/json">${JSON.stringify({id:"999999999",attachments:[{media:{image:{uri:"https://scontent.fbcdn.net/unrelated.jpg"}}}]})}</script>`;
    assert.equal(extractFacebookPost(html, "https://www.facebook.com/posts/123456789").media.length, 0);
  });

  it("does not truncate posts with more than twelve media attachments", () => {
    const attachments = Array.from({length:15},(_,i)=>({media:{image:{uri:`https://scontent.fbcdn.net/photo-${i}.jpg`}}}));
    const html = `<script type="application/json">${JSON.stringify({id:"123456789",attachments})}</script>`;
    assert.equal(extractFacebookPost(html, "https://www.facebook.com/posts/123456789").media.length, 15);
  });
});
