// What people do with this app, from the first words to the printed sheet.
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { expect, test, type Locator, type Page } from "@playwright/test";
import jsQR from "jsqr";
import { overflow, settle, shoot, sizes, watch } from "./site";

type Saved = { name: string; bytes: Buffer };

/** What a decoder reads in a picture; the browser only turns the file into pixels. */
async function read(page: Page, bytes: Buffer, type = "image/png"): Promise<string | null> {
  const { width, height, data } = await page.evaluate(
    async ({ source, type }) => {
      const image = new Image();
      image.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(source), (letter) => letter.charCodeAt(0))], { type }));
      await image.decode();
      const scale = Math.min(1, 1100 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(image.naturalWidth * scale), height: Math.round(image.naturalHeight * scale) });
      const pen = canvas.getContext("2d") as CanvasRenderingContext2D;
      pen.fillStyle = "#ffffff";
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(image, 0, 0, canvas.width, canvas.height);
      const pixels = pen.getImageData(0, 0, canvas.width, canvas.height).data;
      let text = "";
      for (let at = 0; at < pixels.length; at += 8192) text += String.fromCharCode(...pixels.subarray(at, at + 8192));
      return { width: canvas.width, height: canvas.height, data: btoa(text) };
    },
    { source: bytes.toString("base64"), type },
  );
  return jsQR(new Uint8ClampedArray(Buffer.from(data, "base64")), width, height)?.data ?? null;
}
const readSvg = (page: Page, bytes: Buffer) => read(page, bytes, "image/svg+xml");

async function saved(page: Page, action: () => Promise<unknown>): Promise<Saved> {
  const [file] = await Promise.all([page.waitForEvent("download"), action()]);
  return { name: file.suggestedFilename(), bytes: readFileSync(await file.path()) };
}

/** Names and contents of a ZIP file that stores its files as they are. */
function unzip(bytes: Buffer): Saved[] {
  const out: Saved[] = [];
  let at = bytes.readUInt32LE(bytes.length - 6);
  while (bytes.readUInt32LE(at) === 0x02014b50) {
    const [size, long, start] = [bytes.readUInt32LE(at + 24), bytes.readUInt16LE(at + 28), bytes.readUInt32LE(at + 42)];
    const from = start + 30 + bytes.readUInt16LE(start + 26);
    out.push({ name: bytes.toString("utf8", at + 46, at + 46 + long), bytes: bytes.subarray(from, from + size) });
    at += 46 + long;
  }
  return out;
}

const open = async (page: Page, address = "/", size: keyof typeof sizes = "desktop") => {
  await page.setViewportSize(sizes[size]);
  await page.goto(address);
  await settle(page);
};
const number = (page: Page) => page.getByLabel("Your WhatsApp number", { exact: true });
const words = (page: Page) => page.getByLabel("What your customer will say", { exact: true });
/** The tool on the start page: another part of the page copies links too. */
const tool = (page: Page) => page.locator("#generator");
const press = (page: Page | Locator, name: string) => page.getByRole("button", { name, exact: true }).click();
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const toast = (page: Page, text: string) => expect(page.getByText(text, { exact: true }).first()).toBeVisible();

const door = "Hi, 50% off & more?\nSee you!";
const doorLink = "https://wa.me/442079460958?text=Hi%2C%2050%25%20off%20%26%20more%3F%0ASee%20you%21";

test("writes a link, takes steps back, keeps it over a reload, and puts it into files", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  // The example leads to nobody, so it does not leave the page.
  await press(tool(page), "Copy link");
  await toast(page, "This is a made-up number. Write yours first.");
  await expect(number(page)).toBeFocused();

  await number(page).fill("+44 (0)20 7946 0958");
  await words(page).fill(door);
  await press(tool(page), "Copy link");
  await expect.poll(() => clipboard(page)).toBe(doorLink);

  const undo = tool(page).getByRole("button", { name: "Undo", exact: true });
  const redo = tool(page).getByRole("button", { name: "Redo", exact: true });
  await undo.click();
  await expect(words(page)).toHaveValue("Hi, can you keep a rye loaf for me until five?");
  await undo.click();
  await expect(number(page)).toHaveValue("");
  await redo.click();
  await redo.click();
  await expect(words(page)).toHaveValue(door);

  await page.waitForTimeout(700);
  await page.reload();
  await settle(page);
  await expect(words(page)).toHaveValue(door);
  await expect(number(page)).toHaveValue("+44 (0)20 7946 0958");

  const png = await saved(page, () => press(page, "PNG"));
  expect(png.name).toBe("whatsapp-442079460958.png");
  // 1024 dots wide, as its head says.
  expect([png.bytes.readUInt32BE(16), png.bytes.readUInt32BE(20)]).toEqual([1024, 1024]);
  expect(await read(page, png.bytes)).toBe(doorLink);
  const svg = await saved(page, () => press(page, "SVG"));
  expect(await readSvg(page, svg.bytes)).toBe(doorLink);
  expect(svg.bytes.toString()).not.toMatch(/deadlymind|<script|<image/);
  expect(problems).toEqual([]);
});

test("reads numbers the way people write them", async ({ page }) => {
  await open(page);
  await words(page).fill("");
  const copyLink = async (typed: string, before: string) => {
    await page.evaluate((text) => navigator.clipboard.writeText(text), before);
    await number(page).fill(typed);
    await press(tool(page), "Copy link");
  };
  // Americans dial 011 to get out. The number is British, and the country chosen for the next one stays.
  await number(page).fill("011 44 20 7946 0958");
  await expect(tool(page).getByText("Detected country: United Kingdom").first()).toBeVisible();
  await copyLink("011 44 20 7946 0958", "");
  await expect.poll(() => clipboard(page)).toBe("https://wa.me/442079460958");
  // A number with a code of its own brings its country along, but only for itself.
  const germany = page.getByRole("button", { name: "+49, Germany. Change country" });
  await number(page).fill("+49 171 1234567");
  await expect(germany).toBeVisible();
  await copyLink("202 555 0143", "");
  await expect.poll(() => clipboard(page)).toBe("https://wa.me/12025550143");
  // Without its code it is still the same number: the code stands beside the field now.
  await number(page).fill("+49 171 1234567");
  await expect(germany).toBeVisible();
  await copyLink("171 1234567", "");
  await expect.poll(() => clipboard(page)).toBe("https://wa.me/491711234567");
  await number(page).fill("+1 202 555 0143");
  await page.getByRole("button", { name: /^\+1, United States\. Change country$/ }).click();
  await page.getByRole("combobox", { name: "Search country or code…" }).fill("germ");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^\+49, Germany\./ })).toBeVisible();
  for (const typed of ["0171 1234567", "0049 171 1234567", "(+49) 171/1234567", "٠١٧١ ١٢٣٤٥٦٧", "०१७१ १२३४५६७", "491711234567"]) {
    await copyLink(typed, "");
    await expect.poll(() => clipboard(page), typed).toBe("https://wa.me/491711234567");
  }
  // Two numbers in one field would make a third one that belongs to somebody else.
  await copyLink("0171 1234567, 030 123456", "untouched");
  await expect(tool(page).getByText("These are two numbers. Keep one of them.").first()).toBeVisible();
  await page.waitForTimeout(300);
  expect(await clipboard(page)).toBe("untouched");
});

test.describe("in a browser from Italy", () => {
  test.use({ locale: "it-IT" });
  test("the first number is an Italian one, without choosing a country", async ({ page }) => {
    await open(page, "/?lang=en");
    const italy = page.getByRole("button", { name: "+39, Italy. Change country" });
    await expect(italy).toBeVisible();
    await expect(tool(page).getByText("390000000000").first()).toBeVisible();
    await expect(tool(page).getByText("For now it is all zeros.", { exact: true })).toBeVisible();
    // 347 is a mobile network there, and an area code of New York.
    await number(page).pressSequentially("347 234 5678");
    await expect(tool(page).getByText("Valid number format", { exact: true }).first()).toBeVisible();
    await words(page).fill("");
    await press(tool(page), "Copy link");
    await expect.poll(() => clipboard(page)).toBe("https://wa.me/393472345678");
    await page.goto("/website-button/?lang=en");
    await settle(page);
    await expect(number(page)).toHaveValue("347 234 5678");
    await expect(italy).toBeVisible();
  });
});

test.describe("in an English browser in India", () => {
  test.use({ locale: "en-US", timezoneId: "Asia/Kolkata" });
  test("the first number is an Indian one", async ({ page }) => {
    await open(page);
    await expect(page.getByRole("button", { name: "+91, India. Change country" })).toBeVisible();
    await words(page).fill("");
    // Seen from the USA it is a number in North Carolina.
    await number(page).fill("98480 22338");
    await expect(tool(page).getByText("Valid number format", { exact: true }).first()).toBeVisible();
    await press(tool(page), "Copy link");
    await expect.poll(() => clipboard(page)).toBe("https://wa.me/919848022338");
  });
});

test("fills the gaps of an opening line and writes in bold", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Templates", exact: true }).first().click();
  await page.getByRole("searchbox", { name: "Search templates" }).fill("stock");
  await page.getByRole("button", { name: /^Stock check/ }).click();
  await expect(words(page)).toHaveValue("Hello, is {product} back in stock?");
  await page.getByLabel("Product", { exact: true }).fill("rye bread");
  await expect(words(page)).toHaveValue("Hello, is rye bread back in stock?");
  await words(page).evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(10, 13));
  await words(page).focus();
  await page.keyboard.press("ControlOrMeta+b");
  await expect(words(page)).toHaveValue("Hello, is *rye* bread back in stock?");
  await expect(page.locator(".editor-mirror .m-b:not(.m-sign)").first()).toHaveText("rye");
  await press(page, "See how it arrives at your customer");
  await expect(page.getByRole("tab", { name: "Customer's phone" })).toHaveAttribute("aria-selected", "true");
});

test("keeps links in folders, finds them, and takes nothing away for good", async ({ page }) => {
  await open(page);
  await number(page).fill("+44 20 7946 0958");
  await words(page).fill("Two tickets, please");
  await page.getByLabel("Name", { exact: true }).fill("Box office");
  await page.getByLabel("Folder", { exact: true }).fill("Theatre");
  await press(page, "Save link");
  await toast(page, "Link saved on this device");
  await press(page, "New link");
  await expect(number(page)).toHaveValue("+44 20 7946 0958");
  await words(page).fill("Is the café open?");
  await page.getByLabel("Name", { exact: true }).fill("Café");
  await press(page, "Save link");

  await page.goto("/links/");
  await settle(page);
  const rows = page.getByRole("list", { name: "Saved links" }).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await page.getByRole("searchbox", { name: "Search saved links" }).fill("cafe");
  await expect(rows).toHaveCount(1);
  await page.getByRole("searchbox", { name: "Search saved links" }).fill("");
  // As high as a finger, and its words begin behind the glass.
  const field = await page.getByRole("searchbox", { name: "Search saved links" }).evaluate((element) => ({ high: element.getBoundingClientRect().height, start: Number.parseFloat(getComputedStyle(element).paddingInlineStart) }));
  expect(field.high).toBeGreaterThanOrEqual(44);
  expect(field.start).toBeGreaterThanOrEqual(36);
  await page.getByLabel("Folder", { exact: true }).selectOption("Theatre");
  await expect(rows).toHaveCount(1);
  // The file always holds all of them, and says so.
  await expect(page.getByRole("button", { name: "Download all links", exact: true })).toBeVisible();
  await rows.first().getByRole("button", { name: /^Box office/ }).click();
  await expect(rows.first().getByRole("img", { name: "QR code for the WhatsApp link" })).toBeVisible();
  await shoot(page, "links-open");
  await press(rows.first(), "Delete");
  // The folder was empty then, and is gone: the list goes back to all of them.
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Café");
  await press(page, "Undo");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Box office");
  await page.getByLabel("Folder", { exact: true }).selectOption({ label: "All folders" });

  const list = await saved(page, () => press(page, "Download the list"));
  const text = list.bytes.toString("utf8");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text.split("\r\n")[0]).toBe('\uFEFF"name","folder","country","e164","message","whatsapp_link","created","updated"');
  expect(text).toContain('"Box office","Theatre","GB","+442079460958","Two tickets, please","https://wa.me/442079460958?text=Two%20tickets%2C%20please"');

  // Everything goes, and comes back from the file.
  await press(page, "Delete all links");
  await press(page, "Delete all");
  await expect(page.getByRole("heading", { name: "No saved links yet" })).toBeVisible();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), press(page, "Add from a list")]);
  await chooser.setFiles({ name: "links.csv", mimeType: "text/csv", buffer: list.bytes });
  await expect(rows).toHaveCount(2);
  await rows.first().getByRole("button", { name: /Box office|Café/ }).first().click();
  await press(rows.first(), "Change number or words");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();

  // With a new name on the page of all links, it is still the saved one here, under that name.
  const [name, main] = [page.getByLabel("Name", { exact: true }), page.getByRole("navigation", { name: "Main" })];
  const former = await words(page).inputValue();
  await main.getByRole("link", { name: "My links", exact: true }).click();
  await rows.first().getByRole("button", { name: /Box office|Café/ }).first().click();
  await name.fill("Side door");
  await name.press("Enter");
  await expect(rows.first()).toContainText("Side door");
  await main.getByRole("link", { name: "Link", exact: true }).click();
  await expect(name).toHaveValue("Side door");
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  // Saving over it has a way back, and what was written stays in the bubble.
  await words(page).fill("Something else");
  await press(page, "Save changes");
  await press(page.locator(".k-toast"), "Undo");
  await expect(page.locator(".recent")).toContainText(former);
  await expect(words(page)).toHaveValue("Something else");
  await expect(page.getByRole("button", { name: "Save changes", exact: true })).toBeVisible();
});

test("opens the addresses that people may have kept", async ({ page }) => {
  await open(page, "/?template=cs-hours");
  await expect(words(page)).toHaveValue("Hello, what are your opening hours this week?");
  await number(page).fill("+1 202 555 0143");
  await press(page, "Save link");
  const id = await page.evaluate(() => (JSON.parse(localStorage.getItem("chatlink:new:links") ?? "[]") as { id: string }[])[0].id);
  await words(page).fill("Something else");
  await page.goto(`/?edit=${id}`);
  await settle(page);
  await expect(words(page)).toHaveValue("Hello, what are your opening hours this week?");
});

const list = "name;phone;country;order\nAna;+44 20 7946 0958;;rye loaf\nBen;0171 1234567;Germany;six rolls\nCy;202 555;;cake\nDee;+1 202 555 0143;;\n";

test("turns a list into links, repairs a row, and hands everything out", async ({ page }) => {
  const problems = watch(page);
  await open(page, "/bulk/");
  const rows = page.getByRole("list", { name: "The list" }).getByRole("listitem");
  await expect(rows).toHaveCount(6);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), press(page, "Open a list")]);
  await chooser.setFiles({ name: "orders.csv", mimeType: "text/csv", buffer: Buffer.from(list) });
  await expect(rows).toHaveCount(4);
  await page.getByLabel("Words for everybody").fill("Hi {name}, your {order} is ready.");
  // The broken one stands on top, then the one with a gap.
  await expect(rows.first()).toContainText("This number looks too short.");
  await expect(rows.nth(1)).toContainText("There is still a gap to fill: {order}");
  await rows.first().getByRole("button", { name: /^Cy/ }).click();
  await rows.first().getByLabel("WhatsApp number").fill("+1 202 555 0145");
  await expect(rows.first().getByRole("img", { name: "QR code for the WhatsApp link" })).toBeVisible();
  await expect(page.getByText("4 of 4 rows have a link.")).toBeVisible();
  await shoot(page, "bulk-repaired");

  const out = (await saved(page, () => press(page, "Download the list"))).bytes.toString("utf8").split("\r\n");
  expect(out[0]).toBe('\uFEFF"row","name","input","country","e164","status","message","whatsapp_link","notes","order"');
  expect(out[1]).toBe('"1","Ana","+44 20 7946 0958","GB","+442079460958","valid","Hi Ana, your rye loaf is ready.","https://wa.me/442079460958?text=Hi%20Ana%2C%20your%20rye%20loaf%20is%20ready%2E","","rye loaf"');
  expect(out[2]).toContain('"DE","+491711234567","valid","Hi Ben, your six rolls is ready."');
  expect(out[3]).toContain('"+12025550145"');
  expect(out).toHaveLength(6);

  const archive = await saved(page, () => press(page, "Download the codes"));
  const files = unzip(archive.bytes);
  expect(files.map(({ name }) => name).filter((name) => name.endsWith(".png"))).toHaveLength(4);
  const ana = files.find(({ name }) => /ana/i.test(name));
  expect(ana && (await read(page, ana.bytes))).toBe("https://wa.me/442079460958?text=Hi%20Ana%2C%20your%20rye%20loaf%20is%20ready%2E");

  await press(page, "Save all to My links");
  await toast(page, "Undo");
  await press(page, "Save all to My links");
  await toast(page, "All of them are in My links already.");
  await page.waitForTimeout(700);
  await page.reload();
  await settle(page);
  await expect(rows).toHaveCount(4);
  await page.goto("/links/");
  await settle(page);
  await expect(page.getByRole("heading", { name: "4 saved links" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("prints at the size of real paper", async ({ page }) => {
  await open(page, "/print/?piece=card");
  await words(page).fill(door);
  await page.getByText("Fill a whole sheet", { exact: true }).click();
  await expect(page.getByRole("switch", { name: "Fill a whole sheet" })).toBeChecked();
  // The paper that lies in the printers of the country, as long as nobody has chosen another one.
  const paper = page.getByRole("group", { name: "Paper", exact: true });
  await number(page).fill("+1 202 555 0143");
  await expect(paper.getByRole("radio", { name: "US Letter" })).toBeChecked();
  await number(page).fill("+44 20 7946 0958");
  await expect(paper.getByRole("radio", { name: "A4" })).toBeChecked();
  await shoot(page, "print-sheet");
  const pdf = (await saved(page, () => press(page, "Download PDF"))).bytes;
  const text = pdf.toString("latin1");
  expect(text.startsWith("%PDF-1.")).toBe(true);
  // A4 in points.
  const [, width, height] = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(text) ?? [];
  expect(Number(width)).toBeCloseTo(595.276, 1);
  expect(Number(height)).toBeCloseTo(841.89, 1);
  // Ten cards and ten cutting lines are placed on it.
  const pages = [...text.matchAll(/<<([^>]*)>>\s*stream\r?\n/g)].flatMap((found) => {
    const from = (found.index ?? 0) + found[0].length;
    const length = Number(/\/Length (\d+)/.exec(found[1])?.[1]);
    return /FlateDecode/.test(found[1]) ? [inflateSync(pdf.subarray(from, from + length)).toString("latin1")] : [];
  });
  expect(pages.some((content) => (content.match(/ Do$/gm) ?? []).length === 20)).toBe(true);

  await page.getByText("Fill a whole sheet", { exact: true }).click();
  const svg = await saved(page, () => press(page, "Download SVG"));
  expect(svg.bytes.toString()).toMatch(/width="85mm" height="55mm"/);
  expect(await readSvg(page, svg.bytes)).toBe(doorLink);
  const png = await saved(page, () => press(page, "Download PNG"));
  // 85 mm at 300 dots to the inch.
  expect(png.bytes.readUInt32BE(16)).toBe(1004);
  expect(await read(page, png.bytes)).toBe(doorLink);

  // Words of one's own are on the next piece too.
  await page.getByLabel("Headline", { exact: true }).fill("Ask before you ring");
  await page.getByRole("radio", { name: "Table tent" }).check();
  await expect(page.getByLabel("Headline", { exact: true })).toHaveValue("Ask before you ring");
  await press(page, "Back to the suggested words");
  await expect(page.getByLabel("Headline", { exact: true })).not.toHaveValue("Ask before you ring");
});

test("finds a country by the name it has at home, and keeps the list still while one types", async ({ page }) => {
  await open(page, "/", "phone");
  const search = page.getByRole("combobox", { name: "Search country or code…" });
  await page.getByRole("button", { name: /Change country$/ }).first().click();
  const sheet = page.getByRole("dialog").filter({ has: search });
  await expect(search).toBeVisible();
  await settle(page, 400);
  const before = await sheet.boundingBox();
  await search.fill("deut");
  await expect(sheet.getByRole("option")).toHaveCount(1);
  const after = await sheet.boundingBox();
  expect(Math.abs((after?.height ?? 0) - (before?.height ?? 9999))).toBeLessThanOrEqual(1);
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 9999))).toBeLessThanOrEqual(1);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "+49, Germany. Change country" })).toBeVisible();
});

test("keeps the country of a list, whatever is chosen on another page", async ({ page }) => {
  await open(page, "/bulk/");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), press(page, "Open a list")]);
  await chooser.setFiles({ name: "guests.csv", mimeType: "text/csv", buffer: Buffer.from("name,phone\nIda,202 555 0143\n") });
  await expect(page.getByText("+1 202 555 0143").first()).toBeVisible();
  await page.waitForTimeout(700);
  await open(page, "/");
  await page.getByRole("button", { name: "+1, United States. Change country" }).click();
  await page.getByRole("combobox", { name: "Search country or code…" }).fill("germ");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "+49, Germany. Change country" })).toBeVisible();
  // The same digits are a landline in Wuppertal, seen from Germany.
  await open(page, "/bulk/");
  await expect(page.getByText("Ida", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("+1 202 555 0143").first()).toBeVisible();
});

test("says what the customer will read, and shows the customer nothing private", async ({ page }) => {
  await open(page);
  await number(page).fill("+44 20 7946 0958");
  await words(page).fill("Hi, my name is {name}.");
  await page.getByLabel("Name", { exact: true }).last().fill("Call desk");
  await press(tool(page), "Copy link");
  await toast(page, "Link copied. Your customer reads {name} in it.");
  // The name of a link is for its owner: the customer sees a number, or the business on the card.
  await page.getByRole("tab", { name: "Customer's phone" }).click();
  const top = page.locator(".handset-top").first();
  await expect(top).toContainText("+44 20 7946 0958");
  await expect(top).not.toContainText("Call desk");
  await page.waitForTimeout(700);
  await page.goto("/website-button/");
  await settle(page);
  await expect(page.locator(".handset-top").first()).not.toContainText("Call desk");
  const demo = (await saved(page, () => press(page, "Download demo page"))).bytes.toString("utf8");
  expect(demo).not.toContain("Call desk");
  expect(demo).not.toContain("Santos Bakery");
  await page.goto("/contact-card/");
  await settle(page);
  await page.getByLabel("Business", { exact: true }).fill("Harbour Books");
  await page.waitForTimeout(700);
  await page.goto("/");
  await settle(page);
  await page.getByRole("tab", { name: "Customer's phone" }).click();
  await expect(top).toContainText("Harbour Books");
});

test("takes a double click for one", async ({ page }) => {
  await open(page);
  await number(page).fill("+44 20 7946 0958");
  await words(page).fill(door);
  let files = 0;
  page.on("download", () => (files += 1));
  await page.getByRole("button", { name: "SVG", exact: true }).dblclick();
  await expect.poll(() => files).toBe(1);
  await page.waitForTimeout(900);
  expect(files).toBe(1);
  await page.getByLabel("Name", { exact: true }).fill("Door");
  await press(page, "Save link");
  await page.getByRole("button", { name: "Duplicate Door", exact: true }).dblclick();
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem("chatlink:new:links") ?? "[]") as unknown[]).length)).toBe(2);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (JSON.parse(localStorage.getItem("chatlink:new:links") ?? "[]") as unknown[]).length)).toBe(2);
});

test("does not claim to have kept what the browser refused", async ({ page }) => {
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (this: Storage, name: string, value: string) {
      if (name === "chatlink:new:links") throw new DOMException("No room is left", "QuotaExceededError");
      set.call(this, name, value);
    };
  });
  await open(page);
  await number(page).fill("+44 20 7946 0958");
  await press(page, "Save link");
  await toast(page, "This browser does not keep it: its storage is full or switched off. Download the list on My links before you close this page.");
  await expect(page.getByText("Link saved on this device", { exact: true })).toHaveCount(0);
  // It is there until the page closes, so that one can take it along.
  await page.getByRole("link", { name: "View all (1)" }).click();
  await expect(page.getByRole("heading", { name: "1 saved link" })).toBeVisible();
});

test("gives a website a button that works on its own", async ({ page, context }) => {
  await open(page, "/website-button/");
  await number(page).fill("+44 20 7946 0958");
  await page.getByLabel("What your customer will say").fill("Hi & hello");
  await page.getByText("Greeting", { exact: true }).first().scrollIntoViewIfNeeded();
  await page.getByLabel("Welcome text").fill("Ask <us> anything");
  await page.getByRole("slider", { name: "Show after" }).fill("0");
  const demo = await saved(page, () => press(page, "Download demo page"));
  const html = demo.bytes.toString("utf8");
  expect(html).not.toMatch(/deadlymind|cookie|localStorage/i);

  // Somebody else's page: nothing may be asked of anybody.
  const asked: string[] = [];
  const site = await context.newPage();
  site.on("request", (request) => asked.push(request.url()));
  await site.route("https://shop.example/**", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await site.goto("https://shop.example/");
  const greeting = site.getByRole("link", { name: /Ask <us> anything/ });
  await expect(greeting).toBeVisible();
  await expect(greeting).toHaveAttribute("href", "https://wa.me/442079460958?text=Hi%20%26%20hello");
  await expect(site.getByRole("link", { name: "Chat with us" })).toHaveAttribute("href", "https://wa.me/442079460958?text=Hi%20%26%20hello");
  await site.getByRole("button", { name: "Close message" }).click();
  await expect(greeting).toBeHidden();
  await site.reload();
  await site.waitForTimeout(500);
  await expect(greeting).toBeHidden();
  expect(asked.filter((url) => !url.startsWith("https://shop.example/"))).toEqual([]);
  expect(await site.context().cookies("https://shop.example/")).toEqual([]);
  await site.close();
});

test("makes a card and an entry for the address book", async ({ page, context }) => {
  await open(page, "/contact-card/");
  await number(page).fill("+44 20 7946 0958");
  await page.getByLabel("Name", { exact: true }).fill("Ana Grün");
  await page.getByLabel("Email", { exact: true }).fill("ana@example.com");
  const html = await saved(page, () => press(page, "Download the card"));
  expect(html.name).toBe("ana-grun.html");
  const site = await context.newPage();
  await site.route("https://card.example/**", (route) => route.fulfill({ contentType: "text/html", body: html.bytes }));
  await site.goto("https://card.example/");
  await expect(site.getByRole("heading", { name: "Ana Grün" })).toBeVisible();
  await expect(site.getByRole("link", { name: "Message on WhatsApp" })).toHaveAttribute("href", /^https:\/\/wa\.me\/442079460958\?text=/);
  expect(await read(page, await site.locator(".code svg").screenshot())).toMatch(/^https:\/\/wa\.me\/442079460958\?text=/);
  await site.close();
  const entry = (await saved(page, () => press(page, "For the address book"))).bytes.toString("utf8");
  expect(entry).toContain("N:Grün;Ana;;;\r\nFN:Ana Grün\r\n");
  expect(entry).toContain("TEL;TYPE=CELL:+442079460958\r\nEMAIL:ana@example.com\r\n");
});

test("reads a broken link, also from a picture, and repairs it", async ({ page }) => {
  await open(page, "/read/");
  await shoot(page, "read");
  await page.getByLabel("Your link").fill("http://wa.me/+44 20 7946 0958?text=Fish & chips");
  const answer = page.getByRole("region", { name: "What we found" });
  await expect(answer).toContainText("The & in the words is not written in code.");
  const said = Number(/^\d+/.exec((await answer.getByRole("heading", { name: /wrong with it\.$/ }).textContent()) ?? "")?.[0]);
  expect(said).toBeGreaterThan(0);
  await expect(answer.locator("ul").first().getByRole("listitem")).toHaveCount(said);
  await page.getByRole("button", { name: "Copy link", exact: true }).first().click();
  await expect.poll(() => clipboard(page)).toBe("https://wa.me/442079460958?text=Fish%20%26%20chips");

  // A code made here, read here.
  await page.goto("/");
  await settle(page);
  await number(page).fill("+44 20 7946 0958");
  await words(page).fill(door);
  const png = await saved(page, () => press(page, "PNG"));
  await page.goto("/read/");
  await settle(page);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), press(page, "Read a QR code from a picture")]);
  await chooser.setFiles({ name: "photo.png", mimeType: "image/png", buffer: png.bytes });
  await expect(page.getByLabel("Your link")).toHaveValue(doorLink);
  await expect(answer).toContainText("Nothing is wrong with it.");
  // What was pasted before is only one click away.
  await press(page, "Undo");
  await expect(page.getByLabel("Your link")).toHaveValue("http://wa.me/+44 20 7946 0958?text=Fish & chips");
  await page.getByLabel("Your link").fill(doorLink);
  await press(answer, "Change number or words");
  await expect(words(page)).toHaveValue(door);
});

test("needs no mouse", async ({ page }) => {
  await open(page);
  const reach = async (goal: Locator) => {
    for (let step = 0; step < 60; step += 1) {
      if (await goal.evaluate((element) => element === document.activeElement)) return;
      await page.keyboard.press("Tab");
    }
    throw new Error("Tab does not get there");
  };
  await reach(number(page));
  await page.keyboard.type("+44 20 7946 0958");
  await reach(words(page));
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("- one");
  // Enter goes on with the list.
  await page.keyboard.press("Enter");
  await page.keyboard.type("two");
  await expect(words(page)).toHaveValue("- one\n- two");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect.poll(() => clipboard(page)).toBe("https://wa.me/442079460958?text=-%20one%0A-%20two");
  await reach(page.getByRole("tab", { name: "QR code" }));
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Customer's phone" })).toBeFocused();
  await expect(page.getByRole("tab", { name: "Customer's phone" })).toHaveAttribute("aria-selected", "true");
});

test("works on a phone, with the button at the thumb", async ({ page }) => {
  await open(page, "/", "phone");
  await number(page).fill("+44 20 7946 0958");
  await words(page).fill(door);
  const go = tool(page).getByRole("button", { name: "Copy link", exact: true });
  await expect(go).toBeInViewport();
  await go.click();
  await expect.poll(() => clipboard(page)).toBe(doorLink);
  await press(page, "See it");
  const sheet = page.getByRole("dialog", { name: "Customer's phone" });
  await expect(sheet).toContainText("Hi, 50% off & more?");
  await settle(page, 400);
  await shoot(page, "phone-sheet");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await page.goto("/bulk/");
  await settle(page);
  const rows = page.getByRole("list", { name: "The list" }).getByRole("listitem");
  // The words come before the list, and what is wrong with somebody is not cut off.
  const above = await page.getByLabel("Words for everybody").boundingBox();
  const first = await rows.first().boundingBox();
  expect((above?.y ?? 9999) + (above?.height ?? 0)).toBeLessThan(first?.y ?? 0);
  const cut = await page.locator(':is([data-state="fault"], [data-state="check"]) .person-words > span').evaluateAll((all) => all.map((one) => one.scrollWidth - one.clientWidth));
  expect(Math.max(...cut)).toBe(0);
  await rows.first().getByRole("button", { name: /^The mayor/ }).click();
  await expect(rows.first().getByLabel("WhatsApp number")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download the list", exact: true })).toBeInViewport();
  expect(await overflow(page)).toEqual([]);
  await shoot(page, "phone-bulk-open");
});

test("shows a long number as a whole on a phone", async ({ page }) => {
  await open(page, "/", "phone");
  const beyond = (part: Locator) => part.evaluate((element) => element.scrollWidth - element.clientWidth);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    for (const [typed, digits] of [["+49 (0)30 123456", "4930123456"], ["+44 (0)20 7946 0958", "442079460958"], ["+55 11 96123-4567", "5511961234567"]]) {
      await number(page).fill(typed);
      // Cut off, it would look like somebody else's number, both where it is typed and in the link.
      const piece = tool(page).locator(".link-number button > span");
      await expect(piece).toHaveText(digits);
      await expect.poll(() => beyond(number(page)), `${typed} at ${width}`).toBeLessThanOrEqual(0);
      expect(await beyond(piece), `${digits} at ${width}`).toBeLessThanOrEqual(0);
    }
    expect(await overflow(page)).toEqual([]);
  }
});

test("shows short words without a bar to scroll, in every script", async ({ page }) => {
  for (const lang of ["en", "ar", "hi", "bn", "ja"]) {
    for (const route of ["/", "/contact-card/"]) {
      await open(page, `${route}?lang=${lang}`);
      await page.waitForFunction((wanted) => document.documentElement.lang === wanted, lang);
      const field = page.locator(".editor").first();
      await expect.poll(() => field.evaluate((element) => element.scrollHeight - element.clientHeight), `${lang} ${route}`).toBeLessThanOrEqual(0);
    }
  }
});

test("clears what it keeps, and gives it back", async ({ page }) => {
  await open(page);
  await number(page).fill("+44 20 7946 0958");
  await words(page).fill(door);
  await press(page, "Save link");
  await page.waitForTimeout(700);
  await page.goto("/privacy/");
  await settle(page);
  await press(page, "Clear saved work");
  await expect(page.getByText("Right now this browser keeps nothing of yours.")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("chatlink:new:links"))).toBeNull();
  await press(page, "Undo");
  await page.goto("/links/");
  await settle(page);
  await expect(page.getByRole("heading", { name: "1 saved link" })).toBeVisible();
});

// "pictures of" in the name of a test would leave it out of this run.
test("shows templates, website button and reader without anything beside the page", async ({ page }) => {
  for (const route of ["templates", "website-button"]) {
    for (const size of ["desktop", "phone"] as const) {
      await open(page, `/${route}/`, size);
      await page.waitForTimeout(800);
      expect(await overflow(page), `${route} ${size}`).toEqual([]);
      await shoot(page, `${route}.${size}`, size === "phone");
    }
  }
  await open(page, "/read/", "phone");
  expect(await overflow(page)).toEqual([]);
  await shoot(page, "read.phone", true);
});
