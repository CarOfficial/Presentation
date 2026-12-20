"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, Star } from "lucide-react";

const GITHUB_REPOSITORY_URL = "https://github.com/presenton/presenton";
const GITHUB_ISSUES_URL = `${GITHUB_REPOSITORY_URL}/issues`;
const GITHUB_RELEASES_URL = `${GITHUB_REPOSITORY_URL}/releases`;

const GitHubMark = ({ className = "" }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
    fill="currentColor"
  >
    <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.66.41.36.78 1.07.78 2.16 0 1.56-.02 2.82-.02 3.2 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
  </svg>
);

const GitHubProjectCard = ({ className = "" }: { className?: string }) => {
  const t = useTranslations("settings.project");
  const [stars, setStars] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/github-stars", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (typeof data?.stars === "number") {
          setStars(data.stars);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  return (
    <div
      className={`rounded-[10px] border border-[#D9D6FE] bg-gradient-to-br from-[#F4F3FF] via-white to-[#EEF2FF] p-3 shadow-[0_8px_24px_rgba(122,90,248,0.12)] ${className}`}
    >
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#7A5AF8] text-white shadow-[0_6px_14px_rgba(122,90,248,0.35)]">
          <GitHubMark className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold text-[#191919]" dir="ltr">
            presenton/presenton
          </p>
          <p className="truncate text-[10px] text-[#5146E5]">{t("label")}</p>
        </div>
      </div>

      <p className="mt-2 text-[10px] leading-4 text-gray-600">
        {t("description")}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full border border-[#D9D6FE] bg-white/80 px-2 py-0.5 text-[10px] font-medium text-[#5146E5]">
          <Star className="h-3 w-3" aria-hidden="true" />
          {stars !== null ? stars.toLocaleString() : t("openSource")}
        </span>
        <span className="inline-flex items-center rounded-full border border-[#EDEEEF] bg-white/80 px-2 py-0.5 text-[10px] font-medium text-gray-600">
          {t("license")}
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <a
          href={GITHUB_REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-1 rounded-[6px] bg-[#7A5AF8] px-2 py-1.5 text-[10px] font-medium text-white transition-colors hover:bg-[#6847F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A5AF8] focus-visible:ring-offset-2"
        >
          <GitHubMark className="h-3 w-3" />
          {t("repository")}
        </a>
        <a
          href={GITHUB_ISSUES_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-1 rounded-[6px] border border-[#D9D6FE] bg-white px-2 py-1.5 text-[10px] font-medium text-[#5146E5] transition-colors hover:bg-[#F4F3FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A5AF8] focus-visible:ring-offset-2"
        >
          {t("issues")}
          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
        </a>
        <a
          href={GITHUB_RELEASES_URL}
          target="_blank"
          rel="noreferrer"
          className="col-span-2 inline-flex items-center justify-center gap-1 rounded-[6px] border border-[#EDEEEF] bg-white/80 px-2 py-1 text-[10px] font-medium text-gray-600 transition-colors hover:border-[#D9D6FE] hover:text-[#5146E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A5AF8] focus-visible:ring-offset-2"
        >
          {t("releases")}
          <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
};

export default GitHubProjectCard;
