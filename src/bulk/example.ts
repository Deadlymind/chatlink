import { t } from "@/i18n";
import type { Table } from "@/lib/csv";

/** People who have ordered at a bakery, with the mistakes such a list has. All numbers are kept free for examples. */
export const exampleTable = (): Table => ({
  head: ["name", "phone", "country", "order"],
  rows: [
    [t("Rye club"), "+1 202 555 0143", "", t("rye loaf")],
    [t("Fish shop next door"), "020 7946 0958", "GB", t("dozen rolls")],
    ["Frau Kessler", "+49 (0)30 23125 012", "", t("poppy seed cake")],
    [t("The mayor"), "202 555", "US", t("wedding cake")],
    ["Marcel", "+33 1 99 00 12 34", "", t("three baguettes")],
    [t("Night shift"), "0491 570 156", "AU", ""],
  ],
});
/** The row that stands open at the beginning, because there is something to repair. */
export const exampleOpen = 3;
export const exampleWords = (): string => t("Hi {name}, your {order} is ready. We are here until six.");

/** A file to start with: every column this page knows, and one more for the words. */
export const templateTable = (): Table => ({
  head: ["name", "phone", "country", "message", "folder", "order"],
  rows: [
    [t("Rye club"), "+1 202 555 0143", "", "", t("Regulars"), t("rye loaf")],
    [t("Fish shop next door"), "020 7946 0958", "GB", t("Good morning, your rolls are on their way."), t("Regulars"), t("dozen rolls")],
  ],
});
