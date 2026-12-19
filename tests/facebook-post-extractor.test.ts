import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extractFacebookPost } from "../supabase/functions/_shared/facebook-post.ts";

describe("extractFacebookPost", () => {
  it("extracts all images only from the post attachment collection", () => {
    const html = `
      <meta property="og:description" content="Beautiful home for sale. 3 bedrooms." />
      <script type="application/json">{"feed_unit":{"id":"999999999","attachments":[{"media":{"image":{"uri":"https://scontent.fbcdn.net/unrelated-feed.jpg"}}}]},"target_post":{"id":"123456789","message":{"text":"Beautiful home for sale. 3 bedrooms."},"user":{"profile_picture":{"uri":"https://scontent.fbcdn.net/profile.jpg"},"icon":{"uri":"https://scontent.fbcdn.net/icon.png"}},"attachments":[
        {"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-a.jpg?width=1"}}},
        {"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-b.jpg?width=1"}}},
        {"media":{"image":{"uri":"https://scontent.fbcdn.net/photo-c.jpg?width=1"}}}
      ]}}</script>`;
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

  it("extracts media from the exact caption-bearing post when a share URL has no numeric post ID", () => {
    const caption = "CLEAN TITLED LOT – COGON, COMPOSTELA, CEBU";
    const post = {message:caption,attachments:[
      {media:{image:{uri:"https://scontent.fbcdn.net/lot-1.jpg?width=640"}}},
      {media:{image:{uri:"https://scontent.fbcdn.net/lot-2.jpg?width=1280"}}},
      {media:{playable_url:"https://video.fbcdn.net/lot-tour.mp4?token=abc"}}
    ]};
    const html = '<meta property="og:description" content="'+caption+'" /><script type="application/json">'+JSON.stringify({
      page:{id:"page-1",attachments:[{media:{image:{uri:"https://scontent.fbcdn.net/page-cover.jpg"}}}]},
      post,actor:{profile_picture:{uri:"https://scontent.fbcdn.net/avatar.jpg"}}
    })+'</script>';
    const result = extractFacebookPost(html, "https://web.facebook.com/share/p/1QxcztynfX/");
    assert.equal(result.caption, caption);
    assert.equal(result.media.length, 3);
    assert.equal(result.media[2]?.mediaType, "video");
    assert.ok(result.media.every(item => !/page-cover|avatar/.test(item.url)));
  });

  it("does not use unrelated media when no structured object matches the share caption", () => {
    const html = '<meta property="og:description" content="Target caption" /><script type="application/json">'+JSON.stringify({
      feed:{message:"Unrelated caption",attachments:[{media:{image:{uri:"https://scontent.fbcdn.net/unrelated.jpg"}}}]},
      page:{attachments:[{media:{image:{uri:"https://scontent.fbcdn.net/cover.jpg"}}}]}
    })+'</script>';
    assert.equal(extractFacebookPost(html, "https://web.facebook.com/share/p/shortcode/").media.length, 0);
  });

});
