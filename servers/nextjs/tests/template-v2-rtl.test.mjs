// Verifies Persian detection in the template-v2 renderer and that the PPTX
// text-exclusion attribute stays limited to right-to-left slides.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { build } from "esbuild";

let renderer;
let temporaryDirectory;

test.before(async () => {
  temporaryDirectory = await mkdtemp(path.join(tmpdir(), "presenton-rtl-"));

  await build({
    entryPoints: [path.resolve("lib/template-v2-json-to-html.ts")],
    outfile: path.join(temporaryDirectory, "renderer.mjs"),
    bundle: true,
    platform: "node",
    format: "esm",
    tsconfig: path.resolve("tsconfig.json"),
    logLevel: "silent",
  });

  renderer = await import(
    `${pathToFileURL(path.join(temporaryDirectory, "renderer.mjs")).href}?cache=${Date.now()}`
  );
});

test.after(async () => {
  if (temporaryDirectory) {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
});

function persianSlide() {
  return {
    elements: [
      {
        type: "text",
        position: { x: 40, y: 40 },
        size: { width: 600, height: 80 },
        alignment: { horizontal: "left", vertical: "top" },
        font: { size: 28, family: "Modern", color: "#111111" },
        runs: [{ text: "گزارش سالانه شرکت" }],
      },
      {
        type: "text-list",
        position: { x: 40, y: 160 },
        size: { width: 600, height: 200 },
        marker: "bullet",
        font: { size: 18, family: "Modern", color: "#333333" },
        items: [{ runs: [{ text: "رشد درآمد" }] }, { runs: [{ text: "کاهش هزینه" }] }],
      },
    ],
  };
}

function latinSlide() {
  return {
    elements: [
      {
        type: "text",
        position: { x: 40, y: 40 },
        size: { width: 600, height: 80 },
        alignment: { horizontal: "left", vertical: "top" },
        font: { size: 28, family: "Modern", color: "#111111" },
        runs: [{ text: "Annual company report" }],
      },
      {
        type: "text-list",
        position: { x: 40, y: 160 },
        size: { width: 600, height: 200 },
        marker: "bullet",
        font: { size: 18, family: "Modern", color: "#333333" },
        items: [{ runs: [{ text: "Revenue growth" }] }],
      },
    ],
  };
}

test("Persian text elements render right to left with B Nazanin", () => {
  const html = renderer.templateV2UiToHtmlFragment(persianSlide(), {
    width: 1280,
    height: 720,
  });

  assert.match(html, /dir="rtl"/);
  assert.match(html, /direction:rtl/);
  assert.match(html, /justify-content:flex-end/);
  assert.match(html, /text-align:right/);
  assert.match(html, /B Nazanin/);
});

test("Persian bullet lists keep their markers on the right side", () => {
  const html = renderer.templateV2UiToHtmlFragment(persianSlide(), {
    width: 1280,
    height: 720,
  });

  assert.match(html, /padding-left:0px;padding-right:24px/);
  assert.doesNotMatch(html, /padding-left:24px;padding-right:0px/);
});

test("Persian slides mark text as screenshot-excluded for PPTX export", () => {
  const html = renderer.templateV2UiToHtmlFragment(persianSlide(), {
    width: 1280,
    height: 720,
  });

  assert.match(html, /data-screenshot-exclude-text="true"/);
});

test("Latin slides render left to right without the export attribute", () => {
  const html = renderer.templateV2UiToHtmlFragment(latinSlide(), {
    width: 1280,
    height: 720,
  });

  assert.doesNotMatch(html, /dir="rtl"/);
  assert.doesNotMatch(html, /direction:rtl/);
  assert.doesNotMatch(html, /B Nazanin/);
  assert.match(html, /text-align:left/);
  assert.doesNotMatch(html, /data-screenshot-exclude-text/);
});

test("mixed slides follow the detected script per element", () => {
  const html = renderer.templateV2UiToHtmlFragment(
    {
      elements: [
        ...latinSlide().elements.slice(0, 1),
        ...persianSlide().elements.slice(0, 1),
      ],
    },
    { width: 1280, height: 720 },
  );

  assert.match(html, /text-align:left/);
  assert.match(html, /text-align:right/);
});
