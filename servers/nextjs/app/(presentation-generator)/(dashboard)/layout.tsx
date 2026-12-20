import React from "react";

import DashboardSidebar from "./Components/DashboardSidebar";
import WorkspaceBackdrop from "@/components/workspace/WorkspaceBackdrop";
import { normalizePresentationGenerationMode } from "@/utils/presentationGenerationMode";
import { isCommunityEnabled } from "@/utils/community";

const layout = ({ children }: { children: React.ReactNode }) => {
  const presentationGenerationMode = normalizePresentationGenerationMode(
    process.env.PRESENTATION_GENERATION_MODE,
  );

  return (
    <div className="relative flex min-h-screen pe-4">
      <WorkspaceBackdrop />
      <DashboardSidebar
        showCommunity={isCommunityEnabled(process.env.PRESENTON_COMMUNITY_ENABLED)}
        showTemplates={presentationGenerationMode !== "smart"}
      />
      <div className="relative z-10 w-full min-w-0">{children}</div>
    </div>
  );
};

export default layout;
