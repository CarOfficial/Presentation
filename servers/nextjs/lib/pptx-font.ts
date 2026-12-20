import path from "path";
import { spawn } from "child_process";

import { getPresentonAppRoot } from "@/lib/run-bundled-presentation-export";

/**
 * Rewrite text typefaces in an exported PPTX to a good installed font.
 * export-core writes the web font family that PowerPoint may not have
 * installed, which makes the deck fall back to an ugly default font.
 * Runs as a child process so it can use the jszip bundled with
 * presentation-export without bundling it into Next.js.
 */
export async function applyReadablePptxFont(pptxPath: string): Promise<void> {
  const scriptPath = path.join(getPresentonAppRoot(), "scripts", "fix-pptx-fonts.cjs");
  await new Promise<void>((resolve) => {
    let settled = false;
    let stderrText = "";
    let stdoutText = "";
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      callback();
    };
    try {
      const child = spawn(process.execPath, [scriptPath, pptxPath], {
        cwd: getPresentonAppRoot(),
        stdio: ["ignore", "pipe", "pipe"],
      });
      child.stderr?.on("data", (chunk: Buffer) => {
        stderrText += chunk.toString().slice(0, 2000);
      });
      child.stdout?.on("data", (chunk: Buffer) => {
        stdoutText += chunk.toString().slice(0, 2000);
      });
      child.once("error", (error) => {
        finish(() => {
          console.warn("[export-presentation] Could not normalize PPTX fonts", error);
          resolve();
        });
      });
      child.once("close", (code) => {
        finish(() => {
          if (code === 0) {
            console.info("[export-presentation] normalized PPTX font", {
              pptxPath,
              result: stdoutText.trim(),
            });
          } else {
            console.warn("[export-presentation] Could not normalize PPTX fonts", {
              code,
              stderr: stderrText.trim(),
            });
          }
          resolve();
        });
      });
    } catch (error) {
      finish(() => {
        console.warn("[export-presentation] Could not normalize PPTX fonts", error);
        resolve();
      });
    }
  });
}
