import assert from "node:assert/strict";
import { test } from "node:test";
import {
  archiveAssetRegistry,
  dataBlock,
  readArchiveImage,
} from "../../server/utils/archiveDocument";

test("archive text survives a round trip without terminating the JSON element", () => {
  const note = "Player notes </script> & <b>markup</b> 📖";
  const block = dataBlock("game", { note });
  assert.equal(block.match(/<\/script>/gi)?.length, 1);
  assert.deepEqual(
    JSON.parse(block.slice(block.indexOf(">") + 1, block.lastIndexOf("<"))),
    { note },
  );
});

test("repeated token artwork gets one embedded image", async () => {
  const assets = archiveAssetRegistry();
  const icon = "/img/role/imp.webp";
  assert.equal(assets.register(icon), assets.register(icon));
  assert.equal(assets.sources.size, 1);
  assert.match(
    (await readArchiveImage(icon, false, "https://storage.example")) ?? "",
    /^data:image\/webp;base64,UklGR/,
  );
});

test("missing and unsupported image sources have readable fallbacks", async () => {
  assert.equal(
    await readArchiveImage(
      "/img/role/unknown-archive-fixture.webp",
      false,
      "https://storage.example",
    ),
    null,
  );
  assert.equal(
    await readArchiveImage(
      "https://example.org/photo.jpg",
      true,
      "https://storage.example",
    ),
    null,
  );
});
