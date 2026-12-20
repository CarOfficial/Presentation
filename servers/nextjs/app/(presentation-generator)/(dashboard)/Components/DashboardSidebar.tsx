"use client";

import React from "react";
import {
  Brain,
  History,
  LayoutDashboard,
  LayoutTemplate,
  Settings,
  Sparkles,
  Star,
  UsersRound,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import Link from "next/link";

import LocaleMenu from "@/components/LocaleMenu";
import LogoutButton from "@/components/Auth/LogoutButton";
import { cn } from "@/lib/utils";

export const defaultNavItems = [
  { key: "dashboard" as const, labelKey: "nav.dashboard", icon: LayoutDashboard },
  { key: "templates" as const, labelKey: "nav.templates", icon: Star },
  { key: "designs" as const, labelKey: "nav.templates", icon: Brain },
  { key: "community" as const, labelKey: "nav.community", icon: UsersRound },
];
export const BelongingNavItems = [
  { key: "settings" as const, labelKey: "nav.settings", icon: Settings },
];

type DashboardSidebarProps = {
  showCommunity?: boolean;
  showTemplates?: boolean;
};

type RailLinkProps = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
  accent?: boolean;
};

function RailLink({ href, label, icon: Icon, active, accent }: RailLinkProps) {
  return (
    <Link
      prefetch={false}
      href={href}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      title={label}
      className={cn(
        "group flex w-full flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-center transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]/50 focus-visible:ring-offset-2",
        accent
          ? "[background-image:linear-gradient(180deg,#f97316,#e11d48)] text-white shadow-[0_16px_28px_-16px_rgba(225,29,72,0.7)] hover:-translate-y-0.5 hover:brightness-105"
          : active
            ? "[background-image:linear-gradient(180deg,#1e1b4b,#5146e5)] text-white shadow-[0_16px_28px_-16px_rgba(49,46,129,0.8)]"
            : "text-[#4b5668] hover:bg-white/90 hover:text-[#0b1220] hover:shadow-[0_14px_26px_-20px_rgba(15,23,42,0.45)]",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="text-[10.5px] font-medium leading-4">{label}</span>
    </Link>
  );
}

const DashboardSidebar = ({
  showCommunity = true,
  showTemplates = true,
}: DashboardSidebarProps) => {
  const pathname = usePathname();
  const t = useTranslations();
  const tw = useTranslations("workspace");

  return (
    <aside
      className="sticky top-0 z-20 flex h-screen w-[104px] shrink-0 flex-col justify-between border-e border-[#0b1220]/[0.06] bg-white/55 px-2.5 py-5 backdrop-blur-2xl max-sm:hidden"
      aria-label={t("sidebar.ariaLabel")}
    >
      <div className="flex min-h-0 flex-1 flex-col items-center">
        <Link
          href="/dashboard"
          prefetch={false}
          aria-label={tw("brand")}
          title={tw("brand")}
          className="ws-brand !gap-0 pb-4"
        >
          <span className="ws-brand-mark !h-11 !w-11 !rounded-[15px]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-[22px] w-[22px]"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="12.5" rx="2.5" />
              <path d="M7 12.2l3-3 2.6 2 4-4" />
              <path d="M12 16.5V20.5" />
              <path d="M8.5 20.5h7" />
            </svg>
          </span>
        </Link>

        <div className="h-px w-10 [background-image:linear-gradient(270deg,transparent,rgba(11,18,32,0.15),transparent)]" />

        <nav
          className="ws-scroll mt-4 flex w-full min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-0.5 pb-2"
          aria-label={t("sidebar.navLabel")}
        >
          <RailLink
            href="/upload"
            label={tw("create")}
            icon={Sparkles}
            accent
          />
          <RailLink
            href="/dashboard"
            label={t("nav.dashboard")}
            icon={LayoutDashboard}
            active={pathname === "/dashboard"}
          />
          <RailLink
            href="/history"
            label={tw("history")}
            icon={History}
            active={pathname === "/history"}
          />
          {showTemplates ? (
            <RailLink
              href="/templates"
              label={t("nav.templates")}
              icon={LayoutTemplate}
              active={pathname === "/templates"}
            />
          ) : null}
          {showCommunity ? (
            <RailLink
              href="/community"
              label={t("nav.community")}
              icon={UsersRound}
              active={pathname === "/community"}
            />
          ) : null}
        </nav>
      </div>

      <div className="flex flex-col items-center gap-2 border-t border-[#0b1220]/[0.06] pt-4">
        <div className="w-full rounded-2xl px-1 py-1 text-[#4b5668] transition hover:bg-white/90 hover:text-[#0b1220]">
          <LocaleMenu />
        </div>
        <Link
          href="/settings"
          prefetch={false}
          aria-label={t("nav.settings")}
          title={t("nav.settings")}
          className={cn(
            "flex w-full flex-col items-center gap-1.5 rounded-2xl px-1 py-2.5 text-center transition-all duration-300",
            pathname === "/settings"
              ? "[background-image:linear-gradient(180deg,#1e1b4b,#5146e5)] text-white"
              : "text-[#4b5668] hover:bg-white/90 hover:text-[#0b1220]",
          )}
        >
          <Settings className="h-4 w-4" aria-hidden="true" />
          <span className="text-[10.5px] font-medium leading-4">
            {t("nav.settings")}
          </span>
        </Link>
        <LogoutButton
          label={tw("signOut")}
          iconOnly
          className="grid h-9 w-9 place-items-center rounded-full border border-[#0b1220]/[0.07] bg-white/80 text-[#4b5668] transition hover:border-[#e11d48]/30 hover:bg-[#fff5f6] hover:text-[#e11d48] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]/50"
        />
      </div>
    </aside>
  );
};

export default DashboardSidebar;
