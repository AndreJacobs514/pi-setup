import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { VERSION } from "@earendil-works/pi-coding-agent";

export default function claudeOrangeHeaderExtension(pi: ExtensionAPI): void {
  pi.on("session_start", async (_event, ctx) => {
    if (ctx.mode !== "tui" || !ctx.hasUI) return;

    ctx.ui.setHeader((_tui, theme) => ({
      render(_width: number): string[] {
        const orange = (text: string) => theme.fg("accent", text);
        const top = `${orange("▀")}${orange("▀█")} `;
        const bottom = `${orange("█▀")} ${orange("█")}`;

        return [`${top} ${theme.fg("dim", `v${VERSION}`)}`, bottom];
      },
      invalidate(): void {},
    }));
  });
}
