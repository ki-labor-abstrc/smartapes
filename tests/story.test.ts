import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { story } from "../src/data/story.ts";

test("has one image per panel, in reading order", () => {
  const files = readdirSync(`${import.meta.dir}/../src/assets/panels`).toSorted();
  expect(story.map(({ file }) => `${file}.webp`)).toEqual(files);
});

test("describes every panel for screen readers", () => {
  for (const { alt } of story) expect(alt.length).toBeGreaterThan(10);
});
