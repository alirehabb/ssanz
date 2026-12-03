import test from "node:test";
import assert from "node:assert/strict";
import { youtubeId } from "./vsl";

test("youtubeId accepts ids and the common URL shapes, rejects junk", () => {
  const id = "SF2ItI9j8N0";
  for (const v of [id, `https://youtu.be/${id}`, `https://youtu.be/${id}?si=abc`, `https://www.youtube.com/watch?v=${id}&t=5s`, `https://www.youtube.com/embed/${id}`, `https://youtube.com/shorts/${id}`]) assert.equal(youtubeId(v), id, v);
  for (const v of [undefined, "", "not a url", "https://example.com/video", "https://youtu.be/short"]) assert.equal(youtubeId(v), undefined, String(v));
});
