import Link from "next/link";
import React from "react";

import { cn } from "@/lib/utils";

type BrandMarkProps = {
  /** "hub" = smart hub star tile, "app" = sunrise presentation tile */
  variant?: "hub" | "app";
  href?: string;
  name?: string;
  subtitle?: string;
  size?: "sm" | "md";
  className?: string;
  nameClassName?: string;
  /** Accessible name for icon-only usages (when no visible name is rendered). */
  ariaLabel?: string;
};

export function BrandMark({
  variant = "app",
  href,
  name,
  subtitle,
  size = "md",
  className,
  nameClassName,
  ariaLabel,
}: BrandMarkProps) {
  const mark = (
    <span
      aria-hidden="true"
      className={cn(
        "ws-brand-mark",
        variant === "app" && "ws-brand-mark--accent",
        size === "sm" && "!h-9 !w-9 !rounded-xl",
      )}
    >
      {variant === "hub" ? (
        <svg viewBox="0 0 24 24" fill="currentColor" className={size === "sm" ? "h-[18px] w-[18px]" : "h-[22px] w-[22px]"}>
          <path d="M12 2.6l2.1 6.1 6.2 2.1-6.2 2.1L12 19l-2.1-6.1L3.7 10.8l6.2-2.1z" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={size === "sm" ? "h-[18px] w-[18px]" : "h-[22px] w-[22px]"}
        >
          <rect x="3" y="4" width="18" height="12.5" rx="2.5" />
          <path d="M7 12.2l3-3 2.6 2 4-4" />
          <path d="M12 16.5V20.5" />
          <path d="M8.5 20.5h7" />
        </svg>
      )}
    </span>
  );

  const body = (
    <>
      {mark}
      {(name || subtitle) && (
        <span className="ws-brand-text">
          {name ? <span className={cn("ws-brand-name", nameClassName)}>{name}</span> : null}
          {subtitle ? <span className="ws-brand-sub">{subtitle}</span> : null}
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} aria-label={ariaLabel} title={ariaLabel} className={cn("ws-brand ws-focus", className)}>
        {body}
      </Link>
    );
  }

  return <span className={cn("ws-brand", className)}>{body}</span>;
}

export default BrandMark;
