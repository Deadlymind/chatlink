/** The zeros of the scripts in which people write numbers. In each of them the other nine digits follow. */
const zeros = [0x0660, 0x06f0, 0x07c0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x0e50, 0x0ed0, 0x0f20, 0x1040, 0x17e0, 0x1810, 0xff10];

/** Digits of any script as 0 to 9, and the wide plus of Japanese keyboards as +. Everything else stays. */
export const latinDigits = (text: string): string =>
  text.replace(/(?![0-9])\p{Nd}|＋/gu, (sign) => {
    if (sign === "＋") return "+";
    const code = sign.codePointAt(0) ?? 0;
    const zero = zeros.find((first) => code >= first && code < first + 10);
    return zero === undefined ? sign : String(code - zero);
  });

/** Only the digits of a text. */
export const digitsOf = (text: string): string => latinDigits(text).replace(/\D/g, "");

/** "+49…" and "0049…" say by themselves which country they belong to. */
export const bringsCode = (text: string): boolean => /^[^\d+]*(?:\+|00)/.test(latinDigits(text));

/** "171 1234567" and "0171 1234567" are what is left of "+49 171 1234567" once somebody has taken the code away. */
export function isRest(before: string, after: string): boolean {
  const rest = digitsOf(after).replace(/^0+/, "");
  return rest.length > 3 && digitsOf(before).endsWith(rest);
}
