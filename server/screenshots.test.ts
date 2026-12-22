// @vitest-environment node
import { readdir, readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { devices, scenes, themes } from "../scripts/screenshots.js";

// Fails when a picture is missing or was taken in another way than
// npm run screenshots does it.
it("has a screenshot of every scene in high resolution", async () => {
  const expected = scenes.flatMap((scene) =>
    devices.flatMap((device) => themes.map((theme) => ({ ...device, name: `${scene.name}-${device.name}-${theme}.png` })))
  );
  expect((await readdir("docs/screenshots")).sort()).toEqual(expected.map(({ name }) => name).sort());
  for (const { name, width, height, scale } of expected) {
    const png = await readFile(`docs/screenshots/${name}`);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], name).toEqual([width * scale, height * scale]);
  }
});
