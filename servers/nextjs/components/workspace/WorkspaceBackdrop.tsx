import React from "react";

import { cn } from "@/lib/utils";

/**
 * Fixed ambient canvas shared with the landing hub: warm cream wash, drifting
 * indigo / amber / mint orbs, a faint grid and film grain. Purely decorative.
 */
export default function WorkspaceBackdrop({ className }: { className?: string }) {
  return (
    <div className={cn("ws-backdrop", className)} aria-hidden="true">
      <span className="ws-orb ws-orb-1" />
      <span className="ws-orb ws-orb-2" />
      <span className="ws-orb ws-orb-3" />
      <span className="ws-grid" />
      <span className="ws-grain" />
    </div>
  );
}
