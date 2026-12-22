/** Opening hours by weekday, in the time zone of the business, whatever clock the visitor has. */
export type Span = { from: string; to: string };
/** Seven days, Monday first. A day without spans is closed. */
export type Week = readonly (readonly Span[])[];

/** Monday to Friday nine to six, Saturday until two. */
export const usualWeek: Week = [...Array.from({ length: 5 }, () => [{ from: "09:00", to: "18:00" }]), [{ from: "09:00", to: "14:00" }], []];

export const isTime = (text: string): boolean => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(text);
const minutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const clock = (at: number): string => `${String(Math.floor(at / 60) % 24).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;

/**
 * Minutes from Monday 0:00 to the start and the end of every span, in order. One that ends at or before
 * its start runs into the next day; Sunday night ends beyond the week, which `openAt` knows.
 */
export const spansOf = (week: Week): [number, number][] =>
  week
    .flatMap((day, index) =>
      day
        .filter(({ from, to }) => isTime(from) && isTime(to))
        .map(({ from, to }): [number, number] => {
          const start = index * 1440 + minutes(from);
          const end = index * 1440 + minutes(to);
          return [start, end <= start ? end + 1440 : end];
        }),
    )
    .sort((a, b) => a[0] - b[0]);

const whole = 7 * 1440;
export const openAt = (spans: readonly (readonly [number, number])[], at: number): boolean => spans.some(([start, end]) => (at >= start && at < end) || at + whole < end);

/** Weekday (0 is Monday) and time of the next opening, or null when it never opens. */
export function nextOpening(week: Week, at: number): { day: number; time: string } | null {
  const spans = spansOf(week);
  if (!spans.length) return null;
  const start = spans.find(([from]) => from > at)?.[0] ?? spans[0][0];
  return { day: Math.floor(start / 1440), time: clock(start) };
}

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Minutes since Monday 0:00 on the clocks of a time zone. */
export function weekMinute(when: Date, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(when);
  const part = (type: string) => parts.find((one) => one.type === type)?.value ?? "";
  return days.indexOf(part("weekday")) * 1440 + Number(part("hour")) * 60 + Number(part("minute"));
}

export const isZone = (zone: string): boolean => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone !== "";
  } catch {
    return false;
  }
};

/** 0 is Monday. The first of January 2024 was one. */
export const dayName = (day: number, language: string, width: "long" | "short" = "long"): string => new Intl.DateTimeFormat(language, { weekday: width, timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));

/** Two spans of one day that overlap, or one that ends when it starts, are typing mistakes. */
export function faultOf(day: readonly Span[]): "same" | "overlap" | null {
  if (day.some(({ from, to }) => from === to)) return "same";
  const spans = spansOf([day]);
  return spans.some(([, end], at) => at + 1 < spans.length && end > spans[at + 1][0]) ? "overlap" : null;
}
