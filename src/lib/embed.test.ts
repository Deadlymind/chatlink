import { describe, expect, it } from "vitest";
import { demoPage, type EmbedInput, makeEmbed } from "./embed";
import { dayName, faultOf, isZone, nextOpening, openAt, spansOf, usualWeek, weekMinute, type Week } from "./hours";

const input: EmbedInput = {
  color: "#1fa855",
  position: "right",
  size: "md",
  offset: 20,
  label: "Chat with us",
  showLabel: true,
  welcomeEnabled: true,
  agentName: "Support team",
  welcomeText: "Hi there 👋\nHow can we help?",
  welcomeDelay: 3,
  rememberDismiss: true,
  team: false,
  people: [],
  hours: true,
  zone: "Europe/Berlin",
  week: usualWeek,
  away: "Closed. We are back on {day} at {time}.",
  hideClosed: false,
  digits: "12025550143",
  message: "Hi & hello",
  reachable: [],
};

type Seen = { hidden: boolean; text: string; delay: number | null; shown: boolean };
/** Runs the script the way a website would, on a page that knows nothing of us, with the clock set to `at`. */
function visit(settings: EmbedInput, at: string, kept: Record<string, string> = {}): Seen & { close: () => void } {
  const wrap = { lang: "en", hidden: false };
  const text = { textContent: "greeting" };
  const seen: Seen = { hidden: false, text: "", delay: null, shown: false };
  let close = () => undefined as void;
  const bubble = { classList: { add: () => void (seen.shown = true), remove: () => void (seen.shown = false) } };
  const button = { addEventListener: (_: string, run: () => void) => void (close = run) };
  const page: Record<string, unknown> = { "clk-wrap": wrap, "clk-text": text, "clk-bubble": bubble, "clk-close": button };
  class Clock extends Date {
    constructor(...given: [] | [number]) {
      super(given.length ? given[0] : at);
    }
  }
  const run = new Function("document", "setTimeout", "sessionStorage", "Date", makeEmbed(settings).js) as (...given: unknown[]) => void;
  run(
    { getElementById: (id: string) => page[id] },
    (job: () => void, delay: number) => {
      seen.delay = delay;
      job();
    },
    { getItem: (key: string) => kept[key] ?? null, setItem: (key: string, value: string) => void (kept[key] = value) },
    Clock,
  );
  return { ...seen, hidden: wrap.hidden, text: text.textContent, close: () => close() };
}

describe("opening hours", () => {
  // Monday, 15 June 2026: Berlin is two hours ahead of UTC. Monday, 21 December: one hour.
  it.each([
    ["2026-06-15T06:59:00Z", "Europe/Berlin", 8 * 60 + 59],
    ["2026-12-21T08:00:00Z", "Europe/Berlin", 9 * 60],
    ["2026-06-15T03:30:00Z", "Asia/Kolkata", 9 * 60],
    ["2026-06-15T03:15:00Z", "Asia/Kathmandu", 9 * 60],
    // Still Sunday in Los Angeles.
    ["2026-06-15T06:59:00Z", "America/Los_Angeles", 6 * 1440 + 23 * 60 + 59],
    ["2026-06-15T00:00:00Z", "UTC", 0],
  ])("%s in %s", (at, zone, minute) => expect(weekMinute(new Date(at), zone)).toBe(minute));

  it("says the same in the script of the website and in the preview", () => {
    const weeks: Week[] = [usualWeek, [[], [], [], [], [{ from: "20:00", to: "03:00" }], [], [{ from: "22:00", to: "02:00" }]], [[{ from: "09:00", to: "12:00" }, { from: "13:30", to: "18:00" }], [], [], [], [], [], []], Array.from({ length: 7 }, () => [{ from: "00:00", to: "00:00" }])];
    for (const week of weeks) {
      for (const zone of ["Europe/Berlin", "Asia/Kathmandu", "America/St_Johns", "Pacific/Auckland"]) {
        for (let hour = 0; hour < 168; hour += 3.75) {
          const at = new Date(Date.UTC(2026, 9, 23) + hour * 3_600_000);
          const minute = weekMinute(at, zone);
          const open = openAt(spansOf(week), minute);
          const seen = visit({ ...input, week, zone }, at.toISOString());
          expect(seen.text === "greeting", `${zone} ${at.toISOString()}`).toBe(open);
          expect(visit({ ...input, week, zone, hideClosed: true }, at.toISOString()).hidden).toBe(!open);
          const next = nextOpening(week, minute);
          if (!open && next) expect(seen.text).toContain(`${dayName(next.day, "en")} at ${Number(next.time.slice(0, 2)) % 12 || 12}:${next.time.slice(3)}`);
        }
      }
    }
  });

  it("opens and closes on the minute, also past midnight and past Sunday", () => {
    const text = (at: string, week: Week = usualWeek) => visit({ ...input, week }, at).text;
    expect(text("2026-06-15T07:00:00Z")).toBe("greeting");
    expect(text("2026-06-15T06:59:00Z").replace(/\s/g, " ")).toBe("Closed. We are back on Monday at 9:00 AM.");
    // Saturday closes at two, Sunday stays shut.
    expect(text("2026-06-20T11:59:00Z")).toBe("greeting");
    expect(text("2026-06-20T12:00:00Z")).toContain("Monday");
    const night: Week = [[], [], [], [], [], [], [{ from: "22:00", to: "02:00" }]];
    expect(text("2026-06-14T23:59:00Z", night)).toBe("greeting");
    expect(text("2026-06-15T00:00:00Z", night)).toContain("Sunday");
  });

  it("finds typing mistakes", () => {
    expect(faultOf([{ from: "09:00", to: "12:00" }, { from: "11:00", to: "13:00" }])).toBe("overlap");
    expect(faultOf([{ from: "09:00", to: "12:00" }, { from: "12:00", to: "13:00" }])).toBeNull();
    expect(faultOf([{ from: "09:00", to: "09:00" }])).toBe("same");
    expect([isZone("Europe/Berlin"), isZone("Europe/Atlantis"), isZone("")]).toEqual([true, false, false]);
  });
});

describe("the code for a website", () => {
  it("greets after the time that was set, and not again when somebody has closed it", () => {
    const kept: Record<string, string> = {};
    const first = visit({ ...input, hours: false }, "2026-06-15T07:00:00Z", kept);
    expect([first.shown, first.delay]).toEqual([true, 3000]);
    first.close();
    expect(visit({ ...input, hours: false }, "2026-06-15T07:00:00Z", kept).delay).toBeNull();
    const forgetful: Record<string, string> = {};
    visit({ ...input, hours: false, rememberDismiss: false }, "2026-06-15T07:00:00Z", forgetful).close();
    expect(forgetful).toEqual({});
  });

  it("carries nothing of ours: no address, no cookie, nothing that is loaded", () => {
    for (const team of [false, true]) {
      const { full } = makeEmbed({ ...input, team, reachable: [{ name: "Ana", role: "Orders", digits: "442079460958", message: "" }] });
      // The name of the drawing language looks like an address, but nobody goes there.
      const addresses = [...full.matchAll(/https?:\/\/[^\s"'<)]+/g)].map(([address]) => address).filter((address) => address !== "http://www.w3.org/2000/svg");
      expect(addresses).toHaveLength(team ? 1 : 2);
      expect(addresses.every((address) => address.startsWith("https://wa.me/"))).toBe(true);
      expect(full).not.toMatch(/deadlymind|cookie|localStorage|fetch\(|import|<link|<img|url\(/i);
    }
  });

  it("stays whole whatever somebody writes into it", () => {
    const nasty = `</script><script>alert(1)</script> "quoted" 'single' & <b>`;
    const { full, js } = makeEmbed({ ...input, label: nasty, agentName: nasty, welcomeText: nasty, away: nasty, message: nasty });
    expect(full.match(/<\/script>/g)).toHaveLength(1);
    expect(full).not.toContain("<b>");
    expect(() => new Function(js)).not.toThrow();
    expect(full).toContain("&lt;/script&gt;");
  });

  it("needs no script without a greeting and without hours", () => expect(makeEmbed({ ...input, hours: false, welcomeEnabled: false }).js).toBe(""));

  it("lets people choose whom to write to, each with a number and words of their own", () => {
    const { html } = makeEmbed({ ...input, team: true, reachable: [{ name: "Ana Grün", role: "Orders", digits: "442079460958", message: "Hi Ana" }, { name: "Ben", role: "", digits: "12025550143", message: "" }] });
    expect([...html.matchAll(/href="([^"]+)"/g)].map(([, address]) => address)).toEqual(["https://wa.me/442079460958?text=Hi%20Ana", "https://wa.me/12025550143"]);
    expect(html).toContain("<b>Ana Grün</b><small>Orders</small>");
  });

  it("comes with a page to try it on", () => {
    const { full } = makeEmbed(input);
    const page = demoPage(full, true, "Oak <& Son>");
    expect(page.startsWith("<!doctype html>")).toBe(true);
    expect(page).toContain(full);
    expect(page).toContain("Oak &lt;&amp; Son&gt;");
  });
});
