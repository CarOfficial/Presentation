import type { Metadata } from "next";

import WorkspaceBackdrop from "@/components/workspace/WorkspaceBackdrop";
import WorkspaceHeader from "@/components/workspace/WorkspaceHeader";
import HistoryWorkspace from "./components/HistoryWorkspace";

export const metadata: Metadata = {
  title: "تاریخچهٔ ارائه‌ها | ارائه‌ساز هوشمند",
  description:
    "همهٔ ارائه‌هایی که ساخته یا ویرایش کرده‌اید در یک نگاه؛ پیش‌نمایش بگیرید، ادامه دهید، کپی کنید یا پاک کنید.",
};

export default function HistoryPage() {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      <WorkspaceBackdrop />
      <WorkspaceHeader active="history" />
      <main className="relative z-10 flex flex-1 flex-col">
        <HistoryWorkspace />
      </main>
    </div>
  );
}
