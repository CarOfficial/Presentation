"use client";

import type { ChangeEvent, DragEvent } from "react";
import { useState } from "react";
import {
  File,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Presentation,
  Sparkles,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { notify } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";

interface SupportingDocProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  onSubmit: () => void;
  disabled?: boolean;
  multiple?: boolean;
}

const MAX_SUPPORTED_FILES = 8;
const ALLOWED_EXTENSIONS = [
  ".pdf", ".txt", ".md", ".html", ".htm", ".doc", ".docx", ".docm", ".odt",
  ".rtf", ".ppt", ".pptx", ".pptm", ".odp", ".xls", ".xlsx", ".xlsm", ".ods",
  ".csv", ".tsv", ".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tiff", ".webp",
];
const ACCEPT = ALLOWED_EXTENSIONS.join(",");

type FileVisual = {
  Icon: typeof File;
  className: string;
};

function getFileVisual(name: string): FileVisual {
  const lower = name.toLowerCase();
  const has = (...extensions: string[]) =>
    extensions.some((extension) => lower.endsWith(extension));
  if (has(".pdf")) {
    return { Icon: FileText, className: "[background-image:linear-gradient(135deg,#f97316,#e11d48)]" };
  }
  if (has(".doc", ".docx", ".docm", ".odt", ".rtf")) {
    return { Icon: FileText, className: "[background-image:linear-gradient(135deg,#3b82f6,#1d4ed8)]" };
  }
  if (has(".xls", ".xlsx", ".xlsm", ".ods", ".csv", ".tsv")) {
    return { Icon: FileSpreadsheet, className: "[background-image:linear-gradient(135deg,#10b981,#0d9488)]" };
  }
  if (has(".html", ".htm")) {
    return { Icon: FileCode2, className: "[background-image:linear-gradient(135deg,#0ea5e9,#4f46e5)]" };
  }
  if (has(".ppt", ".pptx", ".pptm", ".odp")) {
    return { Icon: Presentation, className: "[background-image:linear-gradient(135deg,#f59e0b,#d97706)]" };
  }
  if (has(".jpg", ".jpeg", ".png", ".gif", ".bmp", ".tiff", ".webp")) {
    return { Icon: ImageIcon, className: "[background-image:linear-gradient(135deg,#ec4899,#be185d)]" };
  }
  if (has(".txt", ".md")) {
    return { Icon: FileText, className: "[background-image:linear-gradient(135deg,#64748b,#334155)]" };
  }
  return { Icon: File, className: "[background-image:linear-gradient(135deg,#7c3aed,#4f46e5)]" };
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SupportingDoc({
  files,
  onFilesChange,
  onSubmit,
  disabled = false,
  multiple = true,
}: SupportingDocProps) {
  const t = useTranslations("upload.attachments");
  const [isDragging, setIsDragging] = useState(false);

  const addFiles = (candidates: File[]) => {
    const allowed = candidates.filter(isAllowedFile);
    const rejected = candidates.length - allowed.length;
    if (rejected > 0) {
      notify.error(t("unsupportedTitle"), t("unsupportedBody"));
    }

    const next = multiple ? [...files, ...allowed] : allowed.slice(0, 1);
    const limited = next.slice(0, MAX_SUPPORTED_FILES);
    if (next.length > MAX_SUPPORTED_FILES) {
      notify.warning(
        t("limitTitle"),
        t("limitBody", { count: MAX_SUPPORTED_FILES }),
      );
    }
    if (limited.length > files.length) {
      notify.success(
        t("selectedTitle"),
        t("selectedBody", { count: limited.length - files.length }),
      );
    }
    onFilesChange(limited);
  };

  const handleFilesSelected = (event: ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(event.target.files ?? []));
    event.currentTarget.value = "";
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (!disabled) addFiles(Array.from(event.dataTransfer.files ?? []));
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 rounded-2xl border border-dashed p-2.5 font-syne transition-colors duration-200",
        isDragging
          ? "border-[#f97316]/60 bg-[#fff7f2]"
          : "border-[#0b1220]/10 bg-[#fbfaf7]/75",
      )}
      data-testid="attachments-uploader"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {files.length > 0 && (
        <ul
          className="flex flex-wrap items-center gap-2"
          data-testid="file-list"
          aria-label={t("listAria")}
        >
          {files.map((file, index) => {
            const visual = getFileVisual(file.name);
            const Icon = visual.Icon;
            const size = formatFileSize(file.size);
            return (
              <li
                key={`${file.name}-${file.size}-${index}`}
                className="inline-flex h-[38px] max-w-full items-center gap-2 rounded-xl border border-[#0b1220]/[0.07] bg-white ps-1.5 pe-1.5 text-[11px] text-[#263146] shadow-[0_10px_22px_-18px_rgba(15,23,42,0.45)]"
                data-testid="attached-file-item"
              >
                <span
                  className={cn(
                    "grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white",
                    visual.className,
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <span
                    className="max-w-[150px] truncate text-[11.5px] font-semibold text-[#0b1220] sm:max-w-[180px]"
                    title={file.name}
                  >
                    {file.name}
                  </span>
                  {size ? (
                    <span className="text-[9.5px] text-[#8a94a6]">{size}</span>
                  ) : null}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onFilesChange(
                      files.filter((_, fileIndex) => fileIndex !== index),
                    )
                  }
                  aria-label={t("removeAria", { name: file.name })}
                  data-testid="remove-file-button"
                  className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[#8a94a6] transition hover:bg-[#fff1f2] hover:text-[#e11d48]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <label
            className={cn(
              "relative inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#0b1220]/10 bg-white px-3.5 text-[#263146] shadow-[0_10px_20px_-16px_rgba(15,23,42,0.45)] transition-all duration-200 hover:border-[#f97316]/35 hover:bg-[#fffaf6] hover:text-[#0b1220] focus-within:ring-2 focus-within:ring-[#f97316]/45",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            <Paperclip
              className="h-3.5 w-3.5 shrink-0 text-[#e11d48]"
              aria-hidden="true"
            />
            <span className="text-[12px] font-semibold">
              {files.length
                ? t("attachMore", { count: files.length })
                : t("attachLong")}
            </span>
            <span className="ws-chip !h-5 !border-transparent !bg-[#f5f3ff] !px-2 !text-[9.5px] !text-[#5b3df5]">
              {t("badge")}
            </span>
            <span className="sr-only">
              {files.length
                ? t("attachMore", { count: files.length })
                : t("attach")}
            </span>
            <input
              type="file"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              accept={ACCEPT}
              multiple={multiple}
              disabled={disabled}
              onChange={handleFilesSelected}
              data-testid="file-upload-input"
            />
          </label>
          <span className="hidden text-[10.5px] leading-5 text-[#7b8698] sm:inline">
            {isDragging ? t("dropActive") : t("supported")}
          </span>
        </div>

        <button
          type="button"
          onClick={onSubmit}
          disabled={disabled}
          aria-label={t("generateAria")}
          data-testid="generate-submit"
          className="ws-btn-primary ws-focus !h-10 shrink-0 !px-5 !text-[12.5px] disabled:cursor-not-allowed"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {t("generate")}
        </button>
      </div>
    </div>
  );
}

function isAllowedFile(file: File) {
  const name = (file.name || "").toLowerCase();
  return ALLOWED_EXTENSIONS.some((extension) => name.endsWith(extension));
}
