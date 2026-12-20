import React from "react";
import { Metadata } from "next";
import { useTranslations } from "next-intl";
import { FileDown, Image as ImageIcon, Sparkles, Table2 } from "lucide-react";

import UploadPage from "./components/UploadPage";
import WorkspaceBackdrop from "@/components/workspace/WorkspaceBackdrop";
import WorkspaceHeader from "@/components/workspace/WorkspaceHeader";
import RecentHistoryPanel from "@/components/workspace/RecentHistoryPanel";
import { normalizePresentationGenerationMode } from "@/utils/presentationGenerationMode";
import { isCommunityEnabled } from "@/utils/community";

export const metadata: Metadata = {
  title: "ساخت ارائه با هوش مصنوعی | ارائه‌ساز هوشمند",
  description:
    "خلاصه یا فایل Word، PDF، Excel و HTML خود را بدهید و ارائه‌ای کامل، دقیق و قابل ویرایش با جدول‌ها و نمودارهای واقعی و تصاویر زیبا بسازید.",
  keywords: [
    "ارائه‌ساز هوشمند",
    "ساخت ارائه با هوش مصنوعی",
    "سند به ارائه",
    "Word به پاورپوینت",
    "PDF به پاورپوینت",
    "Excel به ارائه",
    "HTML به اسلاید",
    "پاورپوینت فارسی",
  ],
  openGraph: {
    title: "ساخت ارائه با هوش مصنوعی | ارائه‌ساز هوشمند",
    description:
      "از سند شما تا ارائه‌ای درخشان؛ با جدول‌ها و نمودارهای واقعی و قابل ویرایش و خروجی PPTX و PDF فارسی.",
    type: "website",
    locale: "fa_IR",
    siteName: "ارائه‌ساز هوشمند",
  },
};

const page = () => {
  const t = useTranslations("upload.hero");
  const presentationGenerationMode = normalizePresentationGenerationMode(
    process.env.PRESENTATION_GENERATION_MODE,
  );

  const badges = [
    { Icon: Table2, label: t("badgeReal") },
    { Icon: ImageIcon, label: t("badgeImages") },
    { Icon: FileDown, label: t("badgeExport") },
  ];

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      <WorkspaceBackdrop />
      <WorkspaceHeader active="create" />
      <main className="relative z-10 flex flex-1 flex-col pb-16 pt-7">
        <section className="mx-auto flex w-full max-w-[1240px] flex-col items-center px-4 text-center sm:px-6">
          <span className="ws-eyebrow ws-rise">
            <Sparkles className="h-3.5 w-3.5 text-[#6d5efc]" aria-hidden="true" />
            {t("eyebrow")}
          </span>
          <h1 className="ws-rise ws-rise-1 mt-5 max-w-[840px] text-balance text-[30px] font-extrabold leading-[1.55] text-[#0b1220] sm:text-[44px] sm:leading-[1.45] lg:text-[52px]">
            {t("titleLead")}{" "}
            <span className="ws-gradient-text">{t("titleHighlight")}</span>
          </h1>
          <p className="ws-rise ws-rise-2 mt-3 max-w-[700px] text-pretty text-[13.5px] leading-8 text-[#5f6b7e] sm:text-[15px]">
            {t("subtitle")}
          </p>
          <ul className="ws-rise ws-rise-3 mt-5 flex flex-wrap items-center justify-center gap-2">
            {badges.map((badge) => {
              const Icon = badge.Icon;
              return (
                <li
                  key={badge.label}
                  className="ws-chip !h-8 !gap-1.5 !px-3 !text-[11px] !font-medium !text-[#354052]"
                >
                  <Icon className="h-3.5 w-3.5 text-[#e11d48]" aria-hidden="true" />
                  {badge.label}
                </li>
              );
            })}
          </ul>
        </section>

        <div className="ws-rise ws-rise-3 mx-auto mt-8 grid w-full max-w-[1240px] items-start gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_312px]">
          <div className="min-w-0">
            <UploadPage
              communityEnabled={isCommunityEnabled(
                process.env.PRESENTON_COMMUNITY_ENABLED,
              )}
              presentationGenerationMode={presentationGenerationMode}
            />
          </div>
          <RecentHistoryPanel className="hidden lg:block" />
        </div>
      </main>
    </div>
  );
};

export default page;
