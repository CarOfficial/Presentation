"use client";

import React, { useEffect } from "react";
import { useTranslations } from "next-intl";
import { LayoutTemplate } from "lucide-react";

import { useTemplateSummaries } from "../../hooks/useTemplateSummaries";
import { TemplateListCard } from "../../components/TemplateListUi";

const PREFERRED_TEMPLATE_IDS = ["modern-rtl", "dynamic", "momentum"];

export default function SmartTemplatePicker({
  selectedTemplateId,
  onSelect,
}: {
  selectedTemplateId: string | null;
  onSelect: (templateId: string) => void;
}) {
  const t = useTranslations("upload.template");
  const { defaultTemplates, customTemplates, loading, error } =
    useTemplateSummaries();

  const allTemplates = [...defaultTemplates, ...customTemplates];
  const templates = [...allTemplates].sort((left, right) => {
    const leftIndex = PREFERRED_TEMPLATE_IDS.indexOf(left.id);
    const rightIndex = PREFERRED_TEMPLATE_IDS.indexOf(right.id);
    return (
      (leftIndex === -1 ? PREFERRED_TEMPLATE_IDS.length : leftIndex) -
      (rightIndex === -1 ? PREFERRED_TEMPLATE_IDS.length : rightIndex)
    );
  });

  useEffect(() => {
    if (loading || templates.length === 0 || selectedTemplateId) return;
    const preferred = PREFERRED_TEMPLATE_IDS.map((id) =>
      templates.find((template) => template.id === id)
    ).find(Boolean);
    onSelect(preferred?.id ?? templates[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, templates.length, selectedTemplateId]);

  if (loading) {
    return (
      <p className="ws-glass-soft mt-4 rounded-[22px] px-4 py-6 text-center text-[11.5px] text-[#7b8698]">
        {t("loading")}
      </p>
    );
  }

  if (error || templates.length === 0) {
    return null;
  }

  return (
    <section
      data-generate-guide="template"
      className="ws-card mt-4 p-4 font-syne sm:p-5"
    >
      <div className="mb-4 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl [background-image:linear-gradient(135deg,#f97316,#e11d48,#be185d)] text-white shadow-[0_14px_26px_-14px_rgba(225,29,72,0.65)]">
          <LayoutTemplate className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-[14px] font-bold text-[#0b1220]">{t("title")}</h2>
          <p className="mt-1 max-w-[560px] text-[11.5px] leading-6 text-[#5f6b7e]">
            {t("description")}
          </p>
        </div>
      </div>
      <div
        dir="ltr"
        className="ws-scroll grid max-h-[372px] grid-cols-2 gap-3 overflow-y-auto pe-1 sm:grid-cols-3"
      >
        {templates.map((template) => (
          <TemplateListCard
            key={template.id}
            template={template}
            isSelected={selectedTemplateId === template.id}
            onClick={() => onSelect(template.id)}
          />
        ))}
      </div>
    </section>
  );
}
