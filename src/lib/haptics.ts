import { sdk } from "@farcaster/miniapp-sdk";

export async function haptic(
  kind: "light" | "medium" | "heavy" | "success" | "error" = "light",
) {
  try {
    if (kind === "success" || kind === "error") {
      await sdk.haptics.notificationOccurred(kind);
      return;
    }
    await sdk.haptics.impactOccurred(kind);
  } catch {
    // Browser / unsupported hosts.
  }
}
