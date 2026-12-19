/**
 * Build a click-to-chat link in the official wa.me format:
 *   https://wa.me/<digits>?text=<url-encoded message>
 *
 * - The number must be digits only, in international format, without "+", "00",
 *   spaces, dashes or brackets.
 * - The message is encoded with encodeURIComponent so spaces, line breaks, emoji,
 *   "&", "#", "?" and non-Latin scripts survive intact.
 */
export function buildWaLink(digits: string, message?: string): string {
  const cleanDigits = digits.replace(/\D/g, "");
  const base = `https://wa.me/${cleanDigits}`;
  const text = normalizeMessage(message);
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/** Normalise line endings and trim trailing whitespace. Keeps internal spacing. */
export function normalizeMessage(message?: string): string {
  if (!message) return "";
  return message.replace(/\r\n?/g, "\n").replace(/\s+$/u, "");
}

/** Decode a wa.me / api.whatsapp.com link back into its parts (used for CSV import and checks). */
export function parseWaLink(url: string): { digits: string; message: string } | null {
  try {
    const u = new URL(url);
    if (u.hostname === "wa.me") {
      // Short links (wa.me/message/CODE, wa.me/qr/CODE) carry a code, not a phone number.
      if (/[a-z]/i.test(decodeURIComponent(u.pathname))) return null;
      const digits = u.pathname.replace(/\D/g, "");
      return { digits, message: u.searchParams.get("text") ?? "" };
    }
    if (u.hostname.endsWith("whatsapp.com")) {
      return {
        digits: (u.searchParams.get("phone") ?? "").replace(/\D/g, ""),
        message: u.searchParams.get("text") ?? "",
      };
    }
  } catch {
    // not a URL
  }
  return null;
}

/** Practical length guard. Browsers handle long URLs but QR codes get dense fast. */
export const MESSAGE_SOFT_LIMIT = 1000;
