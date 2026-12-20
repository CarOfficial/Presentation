import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import os from "os";
import path from "path";

import {
  BundledPresentationExportFormat,
  bundledExportPackageAvailable,
  runBundledPresentationExport,
} from "@/lib/run-bundled-presentation-export";
import { authStatusForRequest } from "@/lib/server-auth-role";
import { applyReadablePptxFont } from "@/lib/pptx-font";

function isValidFormat(value: unknown): value is BundledPresentationExportFormat {
  return value === "pdf" || value === "pptx";
}

async function readExportRequestBody(req: NextRequest): Promise<{
  format?: unknown;
  id?: unknown;
  title?: unknown;
  fileName?: unknown;
}> {
  const rawBody = await req.text();
  if (!rawBody.trim()) {
    throw new Error("EMPTY_BODY");
  }

  const parsed = JSON.parse(rawBody) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("INVALID_BODY");
  }

  return parsed as {
    format?: unknown;
    id?: unknown;
    title?: unknown;
    fileName?: unknown;
  };
}

function buildExportDownloadUrl(outPath: string): string {
  const appDataDirectory = process.env.APP_DATA_DIRECTORY?.trim();
  if (!appDataDirectory) {
    throw new Error("APP_DATA_DIRECTORY is required to download exported files.");
  }

  const exportsDirectory = path.join(appDataDirectory, "exports");
  const relativePath = path.relative(exportsDirectory, outPath);
  if (
    !relativePath ||
    relativePath.startsWith("..") ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error("Export finished outside the configured exports directory.");
  }

  return `/api/export-presentation/file?name=${encodeURIComponent(relativePath)}`;
}

async function moveExportIntoOwnerDirectory(
  outPath: string,
  userId: string | null
): Promise<string> {
  if (!userId) {
    return outPath;
  }

  const appDataDirectory = process.env.APP_DATA_DIRECTORY?.trim();
  if (!appDataDirectory) {
    throw new Error("APP_DATA_DIRECTORY is required to scope exported files.");
  }

  const exportsDirectory = await fs.realpath(
    path.join(appDataDirectory, "exports")
  );
  const sourcePath = await fs.realpath(outPath);
  const ownerDirectory = path.join(exportsDirectory, "users", userId);
  await fs.mkdir(ownerDirectory, { recursive: true });

  const sourceParent = path.dirname(sourcePath);
  if (sourceParent === ownerDirectory) {
    return sourcePath;
  }
  const relativeSource = path.relative(exportsDirectory, sourcePath);
  if (
    !relativeSource ||
    relativeSource.startsWith("..") ||
    path.isAbsolute(relativeSource) ||
    relativeSource.split(path.sep)[0] === "users"
  ) {
    throw new Error("Export finished outside the current user's export directory.");
  }

  const destination = path.join(ownerDirectory, path.basename(sourcePath));
  await fs.rename(sourcePath, destination);
  return destination;
}

function sanitizeDownloadBaseName(title: unknown): string {
  const raw = typeof title === "string" ? title.trim() : "";
  const withoutExtension = raw.replace(/\.(pptx|pdf)$/i, "");
  const safe = withoutExtension
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "-")
    .replace(/\s+/g, " ")
    .replace(/^[\s._-]+|[\s._-]+$/g, "");
  return safe.slice(0, 80).replace(/[\s._-]+$/g, "") || "presentation";
}

async function copyExportIntoDownloads(
  outPath: string,
  preferredBaseName: string
): Promise<string | null> {
  // The app runs on the user's own computer, so a copy in the real Downloads
  // folder makes every export easy to find, like a normal browser download.
  const homeDirectory = os.homedir();
  if (!homeDirectory) {
    return null;
  }

  const downloadsDirectory = path.join(homeDirectory, "Downloads");
  const extension = path.extname(outPath);
  const baseName = preferredBaseName || path.basename(outPath, extension);

  try {
    await fs.mkdir(downloadsDirectory, { recursive: true });
    let candidate = path.join(downloadsDirectory, `${baseName}${extension}`);
    let counter = 1;
    for (;;) {
      try {
        await fs.access(candidate);
      } catch {
        break;
      }
      candidate = path.join(
        downloadsDirectory,
        `${baseName} (${counter})${extension}`
      );
      counter += 1;
    }
    await fs.copyFile(outPath, candidate);
    return candidate;
  } catch (error) {
    console.warn("[export-presentation] Could not copy the export to Downloads", error);
    return null;
  }
}

export async function POST(req: NextRequest) {
  const auth = await authStatusForRequest(req);
  if (!auth.authenticated) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }

  let body: Awaited<ReturnType<typeof readExportRequestBody>>;
  try {
    body = await readExportRequestBody(req);
  } catch (error) {
    if (
      error instanceof SyntaxError ||
      (error instanceof Error &&
        (error.message === "EMPTY_BODY" || error.message === "INVALID_BODY"))
    ) {
      return NextResponse.json(
        { error: "Invalid export request JSON body" },
        { status: 400 }
      );
    }
    throw error;
  }

  const { format, id, title, fileName } = body;
  const cookieHeader = req.headers.get("cookie") ?? "";

  if (typeof id !== "string" || !id.trim()) {
    return NextResponse.json(
      { error: "Missing Presentation ID" },
      { status: 400 }
    );
  }

  if (!isValidFormat(format)) {
    return NextResponse.json(
      { error: "Invalid export format" },
      { status: 400 }
    );
  }

  try {
    if (!(await bundledExportPackageAvailable())) {
      throw new Error(
        "presentation-export runtime is not available. Run scripts/sync-presentation-export.cjs to install it."
      );
    }

    const { path: unscopedOutPath } = await runBundledPresentationExport({
      format,
      presentationId: id.trim(),
      title: typeof title === "string" ? title : undefined,
      cookieHeader,
    });
    const outPath = await moveExportIntoOwnerDirectory(
      unscopedOutPath,
      auth.user_id
    );
    if (format === "pptx") {
      await applyReadablePptxFont(outPath);
    }
    const preferredBaseName = sanitizeDownloadBaseName(
      typeof fileName === "string" && fileName.trim()
        ? fileName
        : title
    );
    const downloadsPath = await copyExportIntoDownloads(
      outPath,
      preferredBaseName
    );

    return NextResponse.json({
      success: true,
      path: buildExportDownloadUrl(outPath),
      savedTo: downloadsPath,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[export-presentation:${format}]`, message);
    return NextResponse.json(
      { error: message, success: false },
      { status: 500 }
    );
  }
}
