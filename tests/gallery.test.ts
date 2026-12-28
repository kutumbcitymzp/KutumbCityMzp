import assert from "node:assert/strict";
import { test } from "node:test";
import { parseYouTubeId } from "@/lib/data/gallery";

test("YouTube links give the video id; anything else is refused", () => {
  for (const link of [
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://youtu.be/dQw4w9WgXcQ?t=5",
    "https://m.youtube.com/shorts/dQw4w9WgXcQ",
    "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
  ]) {
    assert.equal(parseYouTubeId(link), "dQw4w9WgXcQ", link);
  }
  for (const link of ["", "not a link", "https://example.com/watch?v=dQw4w9WgXcQ", "https://youtu.be/<script>"]) {
    assert.equal(parseYouTubeId(link), null, link);
  }
});
