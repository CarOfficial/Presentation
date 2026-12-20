"use client";

import React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  History,
  Home,
  LayoutDashboard,
  LayoutTemplate,
  Sparkles,
} from "lucide-react";

import BrandMark from "./BrandMark";
import LocaleMenu from "@/components/LocaleMenu";
import LogoutButton from "@/components/Auth/LogoutButton";
import { HUB_URL } from "./links";
import { cn } from "@/lib/utils";

export type WorkspaceNavKey =
  | "create"
  | "history"
  | "dashboard"
  | "templates";

type WorkspaceHeaderProps = {
  active?: WorkspaceNavKey;
  className?: string;
};

const NAV_ITEMS: Array<{
  key: WorkspaceNavKey;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
}> = [
  { key: "create", href: "/upload", icon: Sparkles, labelKey: "create" },
  { key: "history", href: "/history", icon: History, labelKey: "history" },
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard, labelKey: "dashboard" },
  { key: "templates", href: "/templates", icon: LayoutTemplate, labelKey: "templates" },
];

/**
 * Shared top bar for the workspace pages (create / history / …). Mirrors the
 * landing hub header: brand on the start side, pill navigation, an explicit
 * "back to hub" button and the locale switcher / sign-out control.
 */
export default function WorkspaceHeader({
  active,
  className,
}: WorkspaceHeaderProps) {
  const t = useTranslations("workspace");

  return (
    <header className={cn("relative z-30", className)}>
      <div className="ws-topbar">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark
            variant="app"
            href="/dashboard"
            name={t("brand")}
            subtitle={t("brandSub")}
            className="hidden sm:inline-flex"
          />
          <BrandMark variant="app" href="/dashboard" ariaLabel={t("brand")} className="sm:hidden" />
        </div>

        <nav
          aria-label={t("navAria")}
          className="ws-topbar-nav hidden lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                href={item.href}
                prefetch={false}
                data-active={active === item.key ? "true" : undefined}
                aria-current={active === item.key ? "page" : undefined}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <a
            href={HUB_URL}
            className="ws-pill ws-focus"
            aria-label={t("backHomeAria")}
            title={t("backHome")}
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t("backHome")}</span>
            <span className="sm:hidden">{t("homeShort")}</span>
          </a>
          <Link
            href="/history"
            prefetch={false}
            className="ws-pill ws-focus lg:hidden"
            data-active={active === "history" ? "true" : undefined}
            aria-label={t("history")}
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{t("history")}</span>
          </Link>
          <span className="hidden md:inline-flex">
            <LocaleMenu variant="floating" />
          </span>
          <LogoutButton
            label={t("signOut")}
            iconOnly
            className="ws-pill ws-focus !h-9 !w-9 !p-0"
          />
        </div>
      </div>
    </header>
  );
}
