/**
 * Rewrite every text typeface in an exported PPTX to a good installed font.
 *
 * Chromium/export-core writes the web font family (for example "Inter 1 Heavy"
 * or "Vazirmatn") that PowerPoint may not have installed, which makes the file
 * fall back to an ugly default font. This script runs as a small child process
 * so it can use the jszip bundled with presentation-export.
 *
 * Usage: node fix-pptx-fonts.cjs <pptx-path>
 */
const fs = require("fs/promises");
const os = require("os");
const path = require("path");

const PREFERRED_FONT_FAMILIES = [
  "B Nazanin",
  "Vazirmatn",
  "IRANSans",
  "IRANYekan",
  "Dana",
  "IRANSansX",
  "Shabnam",
  "Sahel",
  "Samim",
  "Tahoma",
];

const FONT_XML_PATTERN =
  /^ppt\/(?:slides\/slide\d+|slideLayouts\/slideLayout\d+|slideMasters\/slideMaster\d+|charts\/chart\d+|notesSlides\/notesSlide\d+|theme\/theme\d+)\.xml$/;

function normalizeFontName(value) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

async function listInstalledFontFiles() {
  const directories = [];
  if (process.platform === "win32") {
    const windir = process.env.WINDIR || "C:\\Windows";
    const localAppData = process.env.LOCALAPPDATA || "";
    directories.push(path.join(windir, "Fonts"));
    if (localAppData) {
      directories.push(path.join(localAppData, "Microsoft", "Windows", "Fonts"));
    }
  } else if (process.platform === "darwin") {
    directories.push("/Library/Fonts", "/System/Library/Fonts");
    directories.push(path.join(os.homedir(), "Library", "Fonts"));
  } else {
    directories.push(
      "/usr/share/fonts",
      "/usr/local/share/fonts",
      path.join(os.homedir(), ".fonts"),
      path.join(os.homedir(), ".local", "share", "fonts")
    );
  }

  const names = [];
  for (const directory of directories) {
    try {
      names.push(...(await fs.readdir(directory)));
    } catch {
      // Missing font directory is normal.
    }
  }
  return names.map(normalizeFontName);
}

async function resolveExportFontFamily() {
  const installed = await listInstalledFontFiles();
  for (const candidate of PREFERRED_FONT_FAMILIES) {
    const normalized = normalizeFontName(candidate);
    if (installed.some((file) => file.startsWith(normalized))) {
      return candidate;
    }
  }
  return "Tahoma";
}

async function main() {
  const pptxPath = process.argv[2];
  if (!pptxPath) {
    throw new Error("Missing PPTX path");
  }
  const exportRoot = path.resolve(__dirname, "..", "presentation-export");
  const JSZip = require(path.join(exportRoot, "node_modules", "jszip"));

  const targetFont = await resolveExportFontFamily();
  const buffer = await fs.readFile(pptxPath);
  const zip = await JSZip.loadAsync(buffer);
  let changed = false;

  for (const entry of Object.values(zip.files)) {
    if (entry.dir || !FONT_XML_PATTERN.test(entry.name)) continue;
    const xml = await entry.async("string");
    const updated = xml.replace(/typeface="[^"]*"/g, `typeface="${targetFont}"`);
    if (updated !== xml) {
      zip.file(entry.name, updated);
      changed = true;
    }
  }

  if (!changed) {
    console.log(JSON.stringify({ changed: false, targetFont }));
    return;
  }

  const output = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
  await fs.writeFile(pptxPath, output);
  console.log(JSON.stringify({ changed: true, targetFont }));
}

main().catch((error) => {
  console.error(error && error.stack ? error.stack : String(error));
  process.exitCode = 1;
});
