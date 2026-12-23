// Links, buttons and cards that people make in one design of the app and look for in the other.
// Runs with both behind the real web server.
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { button, home, listen, open, press, shows, stored } from "./both/steps";
import { settle } from "./site";

/** What the classic design keeps, letter by letter. */
const classicStore = async (page: Page) => Object.fromEntries(Object.entries(await stored(page)).filter(([name]) => /^local chatlink:(links|country|button|card)/.test(name)));

/** The classic design */
const there = {
  number: (page: Page) => page.getByLabel("WhatsApp number", { exact: true }),
  words: (page: Page) => page.getByLabel("Prefilled message", { exact: true }),
  name: (page: Page) => page.getByLabel("Name (for your saved links)", { exact: true }),
  link: (page: Page) => page.getByLabel("Generated link", { exact: true }),
  country: async (page: Page, name: string) => {
    await page.getByRole("button", { name: /^Country: / }).first().click();
    await page.getByPlaceholder("Search country or code…").fill(name);
    await page.getByRole("option", { name }).first().click();
    await expect(page.getByRole("button", { name: new RegExp(`^Country: ${name}`) }).first()).toBeVisible();
  },
  save: async (page: Page) => {
    await page.getByRole("button", { name: /^Save (link|changes)$/ }).click();
    await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  },
};
/** The new one */
const here = {
  number: (page: Page) => page.getByLabel(/^(Your WhatsApp number|Number for this (button|card))$/),
  words: (page: Page) => page.getByLabel("What your customer will say", { exact: true }),
  country: async (page: Page, name: string) => {
    await page.getByRole("button", { name: /Change country$/ }).first().click();
    await page.getByRole("combobox", { name: "Search country or code…" }).fill(name);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: new RegExp(`, ${name}\\. Change country$`) }).first()).toBeVisible();
  },
  links: async (page: Page): Promise<string[]> => {
    await page.goto("/links/");
    await shows(page, "new");
    await settle(page);
    await expect(page.getByRole("heading", { name: /^\d+ saved links?$/ })).toBeVisible();
    return (await page.locator(".chats .person-name").allInnerTexts()).sort();
  },
};
/** The button of the classic design once somebody has typed something: the new design comes in a tab of its own, and nothing is lost. */
const goOver = async (page: Page): Promise<Page> => {
  const opened = page.context().waitForEvent("page");
  await button(page, "classic").filter({ visible: true }).first().click();
  const beside = await opened;
  await shows(beside, "new");
  await settle(beside);
  await shows(page, "classic");
  return beside;
};
/** Everything that goes wrong in any tab of a test. */
const everywhere = (page: Page): string[][] => {
  const lists = [listen(page)];
  page.context().on("page", (one) => lists.push(listen(one)));
  return lists;
};
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const mayRead = (page: Page) => page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: home });

test("links from the classic design arrive here once, and stay there as they were", async ({ page }) => {
  test.setTimeout(180_000);
  await mayRead(page);
  const faults = everywhere(page);
  await open(page, "/", "classic");
  await there.country(page, "Germany");
  await there.number(page).fill("0171 1234567");
  await there.words(page).fill("Hallo & tschüss,\nbis gleich");
  await there.name(page).fill("Werkstatt");
  await there.save(page);
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await there.number(page).fill("030 23125012");
  await there.name(page).fill("Theatre");
  await there.save(page);
  const before = await classicStore(page);
  expect(Object.keys(before).sort()).toEqual(["local chatlink:country", "local chatlink:links:v1"]);

  // They are here, with the country that was chosen last.
  const tab = await goOver(page);
  await page.close();
  await expect(tab.getByRole("button", { name: "+49, Germany. Change country" })).toBeVisible();
  expect(await here.links(tab)).toEqual(["Theatre", "Werkstatt"]);
  await tab.getByRole("button", { name: /^Copy the link of Werkstatt/ }).click();
  await expect.poll(() => clipboard(tab)).toBe("https://wa.me/491711234567?text=Hallo%20%26%20tsch%C3%BCss%2C%0Abis%20gleich");

  // One gets another name and a folder, the other one goes. Over there nothing moves.
  await tab.getByRole("button", { name: /^Werkstatt/ }).click();
  await tab.getByLabel("Name", { exact: true }).fill("Garage");
  await tab.getByLabel("Name", { exact: true }).press("Enter");
  await tab.getByRole("button", { name: /^Theatre/ }).click();
  await tab.getByRole("button", { name: "Delete", exact: true }).click();
  expect(await here.links(tab)).toEqual(["Garage"]);
  expect(await classicStore(tab)).toEqual(before);
  await press(tab, "new");
  await expect(tab.getByText("2 of 2 links")).toBeVisible();
  await expect(tab.getByText("Werkstatt", { exact: true })).toBeVisible();

  // Back in the classic design somebody saves one more, and changes one that was changed here too.
  await tab.goto("/");
  await shows(tab, "classic");
  await there.number(tab).fill("0171 1234567");
  await there.words(tab).fill("Three");
  await there.name(tab).fill("Third");
  await there.save(tab);
  await tab.goto("/links/");
  await tab.locator("li").filter({ hasText: "Werkstatt" }).getByRole("button", { name: "Edit", exact: true }).click();
  await expect(there.name(tab)).toHaveValue("Werkstatt");
  await there.name(tab).fill("Werkstatt West");
  await there.save(tab);
  const later = await classicStore(tab);

  // The new one arrives once, the changed one beside the one that was changed here, and the deleted one stays away.
  const again = await goOver(tab);
  expect(await here.links(again)).toEqual(["Garage", "Third", "Werkstatt West"]);
  expect(await here.links(again)).toEqual(["Garage", "Third", "Werkstatt West"]);
  expect(await classicStore(again)).toEqual(later);

  // One that nobody touched here just takes on its newer state.
  await tab.getByLabel("Name (for your saved links)", { exact: true }).fill("Werkstatt East");
  await there.save(tab);
  expect(await here.links(again)).toEqual(["Garage", "Third", "Werkstatt East"]);
  expect(faults.flat()).toEqual([]);
});

test("a button from the classic design opens here, and works on a website whichever design it came from", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const faults = everywhere(page);
  await open(page, "/website-button/", "classic");
  await there.country(page, "Germany");
  await there.number(page).fill("0171 1234567");
  await there.words(page).fill("Hi & hello");
  await page.getByRole("radio", { name: "Bottom left" }).click();
  await page.getByRole("radio", { name: "Large" }).click();
  await page.getByLabel("Button label (also used as accessible name)").fill("Write to us");
  await page.getByLabel("Welcome text").fill("Ask <us> anything");
  const demo = async (tab: Page) => {
    const [file] = await Promise.all([tab.waitForEvent("download"), tab.getByRole("button", { name: "Download demo page" }).click()]);
    return readFileSync(await file.path(), "utf8");
  };
  const pages = [await demo(page)];
  await expect.poll(async () => (await classicStore(page))["local chatlink:button:v1"]).toContain("Ask <us> anything");
  const before = await classicStore(page);

  const tab = await goOver(page);
  await page.close();
  await expect(here.number(tab)).toHaveValue("0171 1234567");
  await expect(here.words(tab)).toHaveValue("Hi & hello");
  for (const name of ["Bottom left", "Large"]) await expect(tab.getByRole("radio", { name, exact: true })).toBeChecked();
  await expect(tab.getByLabel("Button label", { exact: true })).toHaveValue("Write to us");
  await expect(tab.getByLabel("Welcome text")).toHaveValue("Ask <us> anything");
  pages.push(await demo(tab));

  // Another shop's page, in a browser that was never here.
  for (const html of pages) {
    expect(html).not.toMatch(/deadlymind|loadout/i);
    const visitor = await browser.newContext();
    const site = await visitor.newPage();
    const asked: string[] = [];
    site.on("request", (request) => asked.push(request.url()));
    await site.route("https://shop.example/**", (route) => route.fulfill({ contentType: "text/html", body: html }));
    await site.goto("https://shop.example/");
    const way = "https://wa.me/491711234567?text=Hi%20%26%20hello";
    await expect(site.getByRole("link", { name: "Write to us" }).first()).toHaveAttribute("href", way);
    await expect(site.getByText("Ask <us> anything")).toBeVisible();
    const box = await site.getByRole("link", { name: "Write to us" }).first().boundingBox();
    expect(box?.x).toBe(20);
    expect(asked.filter((address) => !address.startsWith("https://shop.example/"))).toEqual([]);
    expect(await visitor.cookies()).toEqual([]);
    await visitor.close();
  }

  // Changed here, untouched there.
  await tab.getByLabel("Button label", { exact: true }).fill("Say hello");
  await tab.waitForTimeout(700);
  expect(await classicStore(tab)).toEqual(before);
  await press(tab, "new");
  await expect(tab.getByLabel("Button label (also used as accessible name)")).toHaveValue("Write to us");
  await press(tab, "classic");
  await expect(tab.getByLabel("Button label", { exact: true })).toHaveValue("Say hello");
  expect(faults.flat()).toEqual([]);
});

test("a contact card from the classic design opens here", async ({ page }) => {
  test.setTimeout(120_000);
  const faults = everywhere(page);
  await open(page, "/contact-card/", "classic");
  await page.getByLabel("Name", { exact: true }).fill("Ana Grün");
  await page.getByLabel("Role", { exact: true }).fill("Baker");
  await page.getByLabel("Business", { exact: true }).fill("Grün & Sons");
  await page.getByLabel("Email", { exact: true }).fill("ana@example.com");
  await page.getByLabel("Address", { exact: true }).fill("Harbour Street 5");
  await page.getByRole("switch", { name: "Dark card" }).click();
  await there.country(page, "Germany");
  await there.number(page).fill("0171 1234567");
  await expect.poll(async () => (await classicStore(page))["local chatlink:card:v1"]).toContain("0171 1234567");
  const before = await classicStore(page);
  const tab = await goOver(page);
  await page.close();
  await expect(here.number(tab)).toHaveValue("0171 1234567");
  for (const [name, value] of [["Name", "Ana Grün"], ["Role", "Baker"], ["Business", "Grün & Sons"], ["Email", "ana@example.com"], ["Address", "Harbour Street 5"]]) await expect(tab.getByLabel(name, { exact: true })).toHaveValue(value);
  await expect(tab.getByRole("switch", { name: "Dark card" })).toBeChecked();
  const card = tab.frameLocator('iframe[title="Contact card preview"]');
  await expect(card.getByRole("heading", { name: "Ana Grün" })).toBeVisible();
  await expect(card.getByRole("link", { name: "Message on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/491711234567/);
  await tab.getByLabel("Role", { exact: true }).fill("Owner");
  await tab.waitForTimeout(700);
  expect(await classicStore(tab)).toEqual(before);
  await press(tab, "new");
  await expect(tab.getByLabel("Role", { exact: true })).toHaveValue("Baker");
  expect(faults.flat()).toEqual([]);
});

// Digits after the plan of each country, written down by hand.
const numbers: Record<string, [typed: string, digits: string][]> = {
  Germany: [["0171 1234567", "491711234567"], ["0171/123 45-67", "491711234567"], ["0049 171 1234567", "491711234567"], ["+49 (0)30 123456", "4930123456"], ["491711234567", "491711234567"], ["491711234567.0", "491711234567"], ["(030) 123456", "4930123456"], ["٠١٧١ ١٢٣٤٥٦٧", "491711234567"]],
  "United Kingdom": [["020 7946 0958", "442079460958"], ["+44 (0)20 7946 0958", "442079460958"], ["07400 123456", "447400123456"]],
  "United States": [["(202) 555-0143", "12025550143"], ["1-202-555-0143", "12025550143"], ["011 44 20 7946 0958", "442079460958"]],
  Italy: [["06 1234 5678", "390612345678"]],
  Australia: [["0491 570 156", "61491570156"], ["0011 49 171 1234567", "491711234567"]],
};
test("numbers become the same link in both designs", async ({ page }) => {
  test.setTimeout(180_000);
  await mayRead(page);
  await open(page, "/", "classic");
  for (const [country, list] of Object.entries(numbers))
    for (const [typed, digits] of list) {
      await there.number(page).fill("");
      if (!(await page.getByRole("button", { name: new RegExp(`^Country: ${country}`) }).isVisible())) await there.country(page, country);
      await there.number(page).fill(typed);
      await expect(there.link(page), `${country} ${typed}, classic`).toHaveText(`https://wa.me/${digits}`);
    }
  await open(page, "/", "new");
  await settle(page);
  await here.words(page).fill("");
  for (const [country, list] of Object.entries(numbers))
    for (const [typed, digits] of list) {
      if (!(await page.getByRole("button", { name: new RegExp(`, ${country}\\. Change country$`) }).isVisible())) await here.country(page, country);
      await here.number(page).fill(typed);
      await page.locator("#generator").getByRole("button", { name: "Copy link", exact: true }).click();
      await expect.poll(() => clipboard(page), `${country} ${typed}`).toBe(`https://wa.me/${digits}`);
    }
});

test("the classic design makes no number out of one with a letter or a note in it", async ({ page }) => {
  const faults = listen(page);
  await open(page, "/", "classic");
  if (!(await page.getByRole("button", { name: /^Country: Germany/ }).isVisible())) await there.country(page, "Germany");
  for (const typed of ["0171 123 45 6O", "0171 1234567 ext. 12"]) {
    await there.number(page).fill("0171 1234567");
    await expect(there.link(page)).toHaveText("https://wa.me/491711234567");
    await there.number(page).fill(typed);
    await expect(page.getByText("Enter digits only.").first(), typed).toBeVisible();
    await expect(page.getByText(/wa\.me\/49\d/)).toHaveCount(0);
  }
  expect(faults).toEqual([]);
});

test.describe("in a browser from Italy", () => {
  test.use({ locale: "it-IT" });
  test("a number without a country is an Italian one in both designs", async ({ page }) => {
    await mayRead(page);
    await open(page, "/?lang=en", "classic");
    // 347 is a mobile network there, and an area code of New York.
    await there.number(page).fill("347 234 5678");
    await expect(there.link(page)).toHaveText("https://wa.me/393472345678");
    await open(page, "/?lang=en", "new");
    await settle(page);
    await here.words(page).fill("");
    await here.number(page).fill("347 234 5678");
    await page.locator("#generator").getByRole("button", { name: "Copy link", exact: true }).click();
    await expect.poll(() => clipboard(page)).toBe("https://wa.me/393472345678");
  });
});

test("addresses of the classic design still lead to its pages, also the old ones without a slash", async ({ page, request }) => {
  await open(page, "/", "classic");
  const links = new Set<string>();
  for (const route of ["/", "/bulk/", "/contact-card/", "/links/", "/qr-code/", "/templates/", "/website-button/"]) {
    await page.goto(route);
    await shows(page, "classic");
    // The entry of this page is the marked one in the header.
    const marked = page.getByRole("navigation", { name: "Tools" }).locator('[aria-current="page"]');
    await expect(marked).toHaveCount(1);
    await expect(marked).toHaveAttribute("href", route);
    const source = await (await request.get(route)).text();
    expect(/<link rel="canonical" href="https:\/\/chatlink\.deadlymind\.com([^"]*)"/.exec(source)?.[1] || "/").toBe(route);
    for (const href of await page.locator("a[href]").evaluateAll((all) => all.map((one) => (one as HTMLAnchorElement).href))) if (href.startsWith(home)) links.add(href.replace(/#.*$/, ""));
  }
  const map = await (await request.get("/sitemap.xml")).text();
  for (const [, address] of map.matchAll(/<loc>([^<]+)<\/loc>/g)) links.add(new URL(new URL(address).pathname, home).href);
  expect(links.size).toBeGreaterThan(20);
  for (const link of links) expect(`${link} ${(await request.get(link, { maxRedirects: 0 })).status()}`).toBe(`${link} 200`);
  for (const old of ["/bulk", "/links", "/qr-code"]) {
    await page.goto(old);
    await shows(page, "classic");
    await expect(page.getByRole("navigation", { name: "Tools" }).locator('[aria-current="page"]')).toHaveAttribute("href", `${old}/`);
  }
});
