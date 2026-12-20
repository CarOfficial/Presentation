"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, History, Home } from "lucide-react";

import { HUB_URL } from "@/components/workspace/links";

interface OutlineStandardHeaderProps {
  title: string;
  onBack: () => void;
}

const OutlineStandardHeader = ({
  title,
  onBack,
}: OutlineStandardHeaderProps) => {
  const t = useTranslations("workspace");

  return (
    <header className="sticky top-0 z-[60] h-[68px] w-full border-b border-[#0b1220]/[0.06] bg-white/85 font-syne backdrop-blur-xl">
      <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate text-base font-semibold tracking-[0.16px] text-[#0b1220]">
            {title}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={HUB_URL}
            className="ws-pill ws-focus !h-9"
            aria-label={t("backHomeAria")}
            title={t("backHome")}
          >
            <Home className="h-3.5 w-3.5 text-[#e11d48]" aria-hidden="true" />
            <span className="hidden md:inline">{t("backHome")}</span>
          </a>
          <Link
            href="/history"
            prefetch={false}
            className="ws-pill ws-focus !h-9"
            aria-label={t("history")}
            title={t("history")}
          >
            <History className="h-3.5 w-3.5 text-[#6d5efc]" aria-hidden="true" />
            <span className="hidden md:inline">{t("history")}</span>
          </Link>
          <button
            type="button"
            onClick={onBack}
            className="ws-btn-soft ws-focus !h-9 !px-3.5 !text-[11.5px]"
          >
            <ArrowLeft
              className="h-3.5 w-3.5 rtl:rotate-180"
              aria-hidden="true"
            />
            {t("back")}
          </button>
        </div>
      </div>
    </header>
  );
};

export default OutlineStandardHeader;
