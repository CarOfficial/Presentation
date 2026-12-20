"use client";

import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";

import {
  DashboardApi,
  type PresentationResponse,
} from "@/app/(presentation-generator)/services/api/dashboard";
import { PresentationGrid } from "@/app/(presentation-generator)/(dashboard)/dashboard/components/PresentationGrid";
import { LegacyPresentationsTable } from "@/app/(presentation-generator)/(dashboard)/dashboard/components/LegacyPresentationsTable";
import { PresentationGenerationApi } from "@/app/(presentation-generator)/services/api/presentation-generation";
import Link from "next/link";
import Image from "next/image";
import { History, Loader2, Plus } from "lucide-react";
import { trackEvent, MixpanelEvent } from "@/utils/mixpanel";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { notify } from "@/components/ui/sonner";
import { sanitizeAnalyticsError } from "@/utils/analytics";
import { BlankPresentationDialog } from "./BlankPresentationDialog";
import styles from "./dashboardMotion.module.css";

const actionCardBase =
  "absolute aspect-[16/9] h-[46.238px] w-[82.201px] rounded-[4.474px] border border-white/50 bg-cover bg-center bg-no-repeat shadow-[0_8px_18px_rgba(16,24,40,0.18)]";

const dashboardBodyAsset = (name: string) => `/dashboard-body/${name}`;

const FloatingActionCards = () => (
  <div className={`${styles.floatingCards} pointer-events-none absolute end-[14px] top-[-35px] z-0 hidden h-[64px] w-[158px] sm:block`}>
    <div
      className={`${actionCardBase} start-0 top-0 border-none`}
      style={{
        backgroundImage: "url('/create_presentation_card_3.png')",
      }}
    />
    <div
      className={`${actionCardBase} start-[39px] top-1 z-10 border-none`}
      style={{
        backgroundImage: "url('/create_presentation_card_2.png')",
      }}
    />
    <div
      className={`${actionCardBase} start-[76px] top-0 border-none`}
      style={{
        backgroundImage: "url('/create_presentation_card_1.png')",
      }}
    />
  </div>
);

type DashboardActionCardProps = {
  href?: string;
  title: string;
  media: React.ReactNode;
  ariaLabel: string;
  onClick?: () => void;
  disabled?: boolean;
  isLoading?: boolean;
  children?: React.ReactNode;
  mediaClassName?: string;
};

const DashboardActionCard = ({
  href,
  title,
  media,
  ariaLabel,
  onClick,
  disabled = false,
  isLoading = false,
  children,
  mediaClassName = "w-[96px]",
}: DashboardActionCardProps) => {
  const className =
    `${styles.actionCard} motion-press group/action relative isolate flex h-[102px] w-full min-w-0 overflow-visible rounded-[20px] border border-[#0b1220]/[0.07] bg-white/85 text-[#0b1220] shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_20px_42px_-32px_rgba(15,23,42,0.45)] backdrop-blur-xl outline-none transition-all duration-300 hover:-translate-y-0.5 hover:border-[#f97316]/35 hover:shadow-[0_26px_50px_-28px_rgba(244,63,94,0.4)] focus-visible:ring-2 focus-visible:ring-[#f97316]/55 focus-visible:ring-offset-4 disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:border-[#0b1220]/[0.07] disabled:hover:shadow-none`;
  const content = (
    <>
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 rounded-[20px] bg-white"
      />
      <div
        className={`relative z-20 h-full ${mediaClassName} shrink-0 overflow-hidden rounded-s-[20px] bg-[#fbfaf7]`}
      >
        {media}
      </div>
      <span className="relative z-20 flex min-w-0 flex-1 items-center justify-center px-3 text-center font-syne text-[13.5px] font-bold leading-6 text-[#0b1220] sm:px-4">
        {title}
      </span>
    </>
  );

  if (href) {
    return (
      <Link
        href={href}
        onClick={onClick}
        aria-label={ariaLabel}
        className={className}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-busy={isLoading}
      className={className}
    >
      {content}
    </button>
  );
};

const BlankPresentationIllustration = ({
  isLoading,
}: {
  isLoading: boolean;
}) => (
  <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#D1E9FF]">
    <div className="relative h-[90px] w-[90px] shrink-0">
      <div className="absolute left-[22.312px] top-[20.46px] h-[52.514px] w-[48.892px] -rotate-[5.81deg] bg-[rgba(0,0,0,0.14)]" />
      <div className="absolute left-[21.452px] top-[19.94px] h-[52.514px] w-[48.892px] -rotate-[5.81deg] bg-[#ECEEEE]" />
      <div className="absolute left-[23.57px] top-[21.78px] h-[50.53px] w-[47.045px] bg-[rgba(0,0,0,0.14)]" />
      <div className="absolute left-[22.79px] top-[21.2px] h-[50.53px] w-[47.045px] bg-[#FEFEFF]" />
      <Image
        src="/dashboard/blank-presentation-clip.svg"
        alt=""
        aria-hidden="true"
        width={9}
        height={15}
        className="absolute left-[25.05px] top-[15.66px] h-[14.283px] w-[8.282px]"
      />
      <div className="absolute left-[25.31px] top-[21.2px] h-[0.387px] w-[0.968px] bg-[#FEFEFF]" />
    </div>

    {isLoading && (
      <div className="absolute inset-0 flex items-center justify-center bg-[#D1E9FF]/75">
        <Loader2 className="h-5 w-5 animate-spin text-[#6847F4]" />
      </div>
    )}
  </div>
);

const GridViewIcon = () => (
  <Image
    src={dashboardBodyAsset("grid.svg")}
    alt=""
    width={16}
    height={16}
    className="h-4 w-4 shrink-0"
    aria-hidden="true"
  />
);

const ListViewIcon = () => (
  <Image
    src={dashboardBodyAsset("list.svg")}
    alt=""
    width={16}
    height={16}
    className="h-4 w-4 shrink-0"
    aria-hidden="true"
  />
);

const sortPresentationsNewestFirst = (presentations: PresentationResponse[]) =>
  [...presentations].sort((a, b) => {
    
    const createdAtA = Date.parse(a.created_at);
    const createdAtB = Date.parse(b.created_at);

    return (
      (Number.isNaN(createdAtB) ? 0 : createdAtB) -
      (Number.isNaN(createdAtA) ? 0 : createdAtA)
    );
  });

function DashboardHeader() {
  const t = useTranslations("dashboard");
  const tw = useTranslations("workspace");

  return (
    <header className="sticky top-0 z-40 me-3 flex min-h-[88px] items-center justify-between gap-3 border-b border-[#0b1220]/[0.06] bg-[#f7f5f0]/70 px-4 backdrop-blur-2xl max-lg:py-4 sm:me-6">
      <div className="min-w-0">
        <p className="text-[10.5px] font-semibold tracking-wide text-[#7b8698]">
          {t("eyebrow")}
        </p>
        <h1 className="truncate whitespace-nowrap text-[22px] font-bold leading-8 tracking-[-0.4px] text-[#0b1220]">
          {t("heading")}
        </h1>
        <p className="mt-0.5 hidden truncate text-[11.5px] text-[#5f6b7e] sm:block">
          {t("subtitle")}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link href="/history" prefetch={false} className="ws-pill ws-focus !h-9">
          <History className="h-3.5 w-3.5 text-[#6d5efc]" aria-hidden="true" />
          <span className="hidden sm:inline">{tw("history")}</span>
        </Link>
        <Link href="/upload" prefetch={false} className="ws-btn-primary ws-focus !h-9 !px-4 !text-[12px]">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{t("createNew")}</span>
        </Link>
      </div>
    </header>
  );
}

const DashboardPage: React.FC = () => {
  const t = useTranslations("dashboard");
  const pathname = usePathname();
  const router = useRouter();
  const [presentations, setPresentations] = useState<PresentationResponse[]>(
    [],
  );
  const [legacyPresentations, setLegacyPresentations] = useState<
    PresentationResponse[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingBlankPresentation, setIsCreatingBlankPresentation] =
    useState(false);
  const [isBlankPresentationDialogOpen, setIsBlankPresentationDialogOpen] =
    useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deckViewMode, setDeckViewMode] = useState<"grid" | "list">("grid");
  const blankPresentationRequestInFlight = useRef(false);

  const sortedPresentations = useMemo(
    () => sortPresentationsNewestFirst(presentations),
    [presentations],
  );

  const sortedLegacyPresentations = useMemo(
    () => sortPresentationsNewestFirst(legacyPresentations),
    [legacyPresentations],
  );

  const fetchPresentations = useCallback(async () => {
    let fetchedCount = 0;
    let hasError = false;
    try {
      setIsLoading(true);
      setError(null);
      const [supported, legacy] = await Promise.all([
        DashboardApi.getPresentations("v2-standard"),
        DashboardApi.getPresentations("v1-standard", { includeSlides: false }),
      ]);
      fetchedCount = supported.length + legacy.length;
      setPresentations(supported);
      setLegacyPresentations(legacy);
    } catch {
      hasError = true;
      setError(null);
      setPresentations([]);
      setLegacyPresentations([]);
    } finally {
      trackEvent(MixpanelEvent.Dashboard_Page_Viewed, {
        pathname,
        presentation_count: fetchedCount,
        load_failed: hasError,
      });
      setIsLoading(false);
    }
  }, [pathname]);

  useEffect(() => {
    void fetchPresentations();
  }, [fetchPresentations]);

  const createBlankPresentation = useCallback(async (templateId?: string) => {
    if (blankPresentationRequestInFlight.current) return;

    blankPresentationRequestInFlight.current = true;
    setIsCreatingBlankPresentation(true);
    trackEvent(MixpanelEvent.Dashboard_New_Presentation_Clicked, {
      pathname,
      source: "dashboard_blank_presentation_card",
      template_id: templateId,
      creation_type: templateId ? "with_template" : "without_template",
    });

    try {
      const presentation =
        await PresentationGenerationApi.createBlankPresentation(templateId);
      trackEvent(MixpanelEvent.Dashboard_Blank_Presentation_Created, {
        pathname,
        presentation_id: presentation.id,
        slide_count: presentation.n_slides,
        template_id: templateId,
      });
      router.push(
        `/presentation?id=${encodeURIComponent(presentation.id)}&type=standard`,
      );
    } catch (creationError) {
      const message =
        creationError instanceof Error
          ? creationError.message
          : t("blankDialog.createErrorBody");
      trackEvent(MixpanelEvent.Dashboard_Blank_Presentation_Create_Failed, {
        pathname,
        error_message: sanitizeAnalyticsError(creationError),
      });
      notify.error(t("blankDialog.createErrorTitle"), message);
    } finally {
      blankPresentationRequestInFlight.current = false;
      setIsCreatingBlankPresentation(false);
    }
  }, [pathname, router, t]);

  const removePresentation = (presentationId: string) => {
    setPresentations((prev) => prev.filter((p) => p.id !== presentationId));
    setLegacyPresentations((prev) =>
      prev.filter((p) => p.id !== presentationId),
    );
  };

  const removeLegacyPresentations = (presentationIds: string[]) => {
    const deletedIds = new Set(presentationIds);
    setLegacyPresentations((prev) =>
      prev.filter((presentation) => !deletedIds.has(presentation.id)),
    );
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-clip pb-10 font-syne">
      {isBlankPresentationDialogOpen && (
        <BlankPresentationDialog
          open
          isCreating={isCreatingBlankPresentation}
          onOpenChange={setIsBlankPresentationDialogOpen}
          onContinueWithoutTemplate={() => void createBlankPresentation()}
          onContinueWithTemplate={(template) =>
            void createBlankPresentation(template.id)
          }
        />
      )}
      <DashboardHeader />
      <section className="motion-enter relative z-10 overflow-visible px-4 pb-0 pt-6 sm:px-6">
        <h2 className="flex items-center gap-2 text-[15px] font-bold leading-normal text-[#0b1220]">
          <span className="h-4 w-1.5 rounded-full [background-image:linear-gradient(180deg,#f97316,#e11d48)]" aria-hidden="true" />
          {t("actions")}
        </h2>
        <div className="mt-3 grid w-full max-w-[680px] grid-cols-1 gap-4 sm:grid-cols-2">
          <DashboardActionCard
            href="/upload"
            onClick={() =>
              trackEvent(MixpanelEvent.Dashboard_New_Presentation_Clicked, {
                pathname,
                source: "dashboard_actions_card",
              })
            }
            title={t("createNew")}
            ariaLabel={t("createNewAria")}
            media={
              <Image
                src="/create_presentation_bg.png"
                alt=""
                fill
                sizes="96px"
                className="h-full w-full object-cover object-left rtl:object-right"
              />
            }
          >
            <FloatingActionCards />
          </DashboardActionCard>

          <DashboardActionCard
            onClick={() => setIsBlankPresentationDialogOpen(true)}
            disabled={isCreatingBlankPresentation}
            isLoading={isCreatingBlankPresentation}
            title={
              isCreatingBlankPresentation ? t("creating") : t("blank")
            }
            ariaLabel={
              isCreatingBlankPresentation
                ? t("creatingBlankAria")
                : t("createBlankAria")
            }
            mediaClassName="w-[90px]"
            media={
              <BlankPresentationIllustration
                isLoading={isCreatingBlankPresentation}
              />
            }
          />
        </div>
      </section>
      <section className="motion-fade motion-delay-1 relative z-10 mt-9 px-4 sm:px-6">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="flex items-center gap-2 text-[15px] font-bold leading-normal text-[#0b1220]">
            <span className="h-4 w-1.5 rounded-full [background-image:linear-gradient(180deg,#7c3aed,#4f46e5)]" aria-hidden="true" />
            {t("decks")}
          </h2>
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-full border border-[#0b1220]/[0.07] bg-white/75 p-1 shadow-[0_10px_22px_-18px_rgba(15,23,42,0.4)] backdrop-blur">
              <button
                type="button"
                onClick={() => setDeckViewMode("grid")}
                aria-label={t("gridView")}
                aria-pressed={deckViewMode === "grid"}
                className={`flex items-center rounded-full px-2.5 py-1 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]/55 ${deckViewMode === "grid" ? "bg-[#fff1e7] ring-1 ring-[#f97316]/30" : "hover:bg-white"}`}
              >
                <GridViewIcon />
              </button>
              <button
                type="button"
                onClick={() => setDeckViewMode("list")}
                aria-label={t("listView")}
                aria-pressed={deckViewMode === "list"}
                className={`flex items-center rounded-full px-2.5 py-1 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]/55 ${deckViewMode === "list" ? "bg-[#fff1e7] ring-1 ring-[#f97316]/30" : "hover:bg-white"}`}
              >
                <ListViewIcon />
              </button>
            </div>
          </div>
        </div>
        <PresentationGrid
          presentations={sortedPresentations}
          viewMode={deckViewMode}
          isLoading={isLoading}
          error={error}
          onPresentationDeleted={removePresentation}
          onPresentationDuplicated={(presentation) =>
            setPresentations((prev) => [presentation, ...prev])
          }
        />
      </section>
      {!isLoading && sortedLegacyPresentations.length > 0 && (
        <div className="relative z-10 mt-10 px-4 sm:px-6">
          <LegacyPresentationsTable
            presentations={sortedLegacyPresentations}
            onPresentationsDeleted={removeLegacyPresentations}
          />
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
