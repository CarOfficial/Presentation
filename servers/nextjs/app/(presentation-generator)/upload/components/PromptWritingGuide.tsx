"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { Lightbulb, Target, FileText, Sparkles } from "lucide-react";

export const PROMPT_GUIDE_EVENT = "presenton:open-prompt-guide";

export default function PromptWritingGuide() {
  const t = useTranslations("upload.promptGuide");
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  const steps = [
    {
      icon: Target,
      title: t("step1.title"),
      description: t("step1.description"),
      tips: t("step1.tips"),
    },
    {
      icon: FileText,
      title: t("step2.title"),
      description: t("step2.description"),
      tips: t("step2.tips"),
    },
    {
      icon: Lightbulb,
      title: t("step3.title"),
      description: t("step3.description"),
      tips: t("step3.tips"),
    },
    {
      icon: Sparkles,
      title: t("step4.title"),
      description: t("step4.description"),
      tips: t("step4.tips"),
    },
  ];

  const current = steps[Math.min(step, steps.length - 1)];
  const Icon = current.icon;

  useEffect(() => {
    const openGuide = () => {
      setStep(0);
      setOpen(true);
    };
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target;
      const typing =
        target instanceof Element &&
        target.closest("input, textarea, select, [contenteditable=true], [role=dialog]");
      if (
        event.key !== "?" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        typing ||
        document.querySelector("[role=dialog]")
      ) {
        return;
      }
      event.preventDefault();
      openGuide();
    };
    window.addEventListener("keydown", handleKey);
    window.addEventListener(PROMPT_GUIDE_EVENT, openGuide);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener(PROMPT_GUIDE_EVENT, openGuide);
    };
  }, []);

  const close = () => {
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent overlayClassName="bg-[#0b1220]/20 backdrop-blur-sm" className="ws-rise top-auto bottom-4 max-w-[480px] translate-y-0 rounded-3xl border border-[#0b1220]/10 bg-white/95 p-6 shadow-[0_30px_70px_-30px_rgba(15,23,42,0.45)] backdrop-blur-xl sm:bottom-6">
        <div className="flex items-center gap-2 mb-2">
          <Icon className="h-5 w-5 text-[#7c3aed]" aria-hidden="true" />
          <p className="text-xs font-medium text-[#6d5efc]">{t("progress", { current: Math.min(step + 1, steps.length), total: steps.length })}</p>
        </div>
        <DialogTitle className="pe-4 text-lg font-semibold text-[#191919] flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl [background-image:linear-gradient(135deg,#7c3aed,#4f46e5)] text-white">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          {current.title}
        </DialogTitle>
        <DialogDescription className="mt-2 text-sm leading-6 text-[#5b6475]">{current.description}</DialogDescription>
        <div className="mt-4 p-4 rounded-2xl bg-[#f8f7ff] border border-[#7c3aed]/15">
          <p className="text-[11px] font-semibold text-[#5b3df5] mb-2">{t("proTip")}</p>
          <p className="text-[12px] leading-6 text-[#4c1d95]">{current.tips}</p>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" onClick={close} className="text-xs text-[#808080] transition-colors hover:text-[#191919]">{t("skip")}</button>
          <div className="flex gap-2">
            {step > 0 && <Button variant="outline" className="ws-btn-soft !h-10 !px-4 text-xs" onClick={() => setStep((value) => value - 1)}>{t("back")}</Button>}
            <Button className="ws-btn-primary !h-10 !px-5 text-xs" onClick={() => step >= steps.length - 1 ? close() : setStep((value) => value + 1)}>
              {step >= steps.length - 1 ? t("gotIt") : t("next")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}