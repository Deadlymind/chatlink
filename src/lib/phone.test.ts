import { getCountries, getCountryCallingCode, getExampleNumber } from "libphonenumber-js/max";
import examples from "libphonenumber-js/mobile/examples";
import { describe, expect, it } from "vitest";
import { countriesIn, countryCodes, countryFrom, dialOf, findCountries, popularCountries } from "./countries";
import { digitsOf, isRest, latinDigits } from "./digits";
import { countryOf, zones } from "./home";
import { analyzePhone, cleanPhoneInput, countryAfter } from "./phone";

/** The digits on the right are written down by hand after the plan of each country, not taken from the program. */
describe("numbers as people write them", () => {
  it.each([
    // Germany, in every way of writing.
    ["+49 (0)30 123456", "US", "4930123456"],
    ["0171 1234567", "DE", "491711234567"],
    ["0171/1234567", "DE", "491711234567"],
    ["0171-123 45 67", "DE", "491711234567"],
    ["0049 171 1234567", "US", "491711234567"],
    ["0049 (0) 171 1234567", "FR", "491711234567"],
    ["(+49) 171/1234567", "FR", "491711234567"],
    ["tel:+49-171-1234567", "US", "491711234567"],
    ["\u202a+49 171 1234567\u202c", "US", "491711234567"],
    ["0171 1234567 (mobil)", "DE", "491711234567"],
    ["O: 030 123456", "DE", "4930123456"],
    // Copied out of a link, or out of a spreadsheet that keeps whole numbers as decimals.
    ["491711234567", "DE", "491711234567"],
    ["491711234567.0", "DE", "491711234567"],
    ["491711234567,00", "DE", "491711234567"],
    // Digits of other scripts.
    ["٠١٧١ ١٢٣٤٥٦٧", "DE", "491711234567"],
    ["۰۱۷۱ ۱۲۳۴۵۶۷", "DE", "491711234567"],
    ["०१७१ १२३४५६७", "DE", "491711234567"],
    ["০১৭১ ১২৩৪৫৬৭", "DE", "491711234567"],
    ["０１７１　１２３４５６７", "DE", "491711234567"],
    ["＋４９ １７１ １２３４５６７", "US", "491711234567"],
    ["٠٠٤٩ ١٧١ ١٢٣٤٥٦٧", "EG", "491711234567"],
    // Other countries, other habits.
    ["+44 (0)20 7946 0958", "US", "442079460958"],
    ["020 7946 0958", "GB", "442079460958"],
    ["07400 123456", "GB", "447400123456"],
    ["(202) 555-0143", "US", "12025550143"],
    ["1-202-555-0143", "US", "12025550143"],
    ["202.555.0143", "CA", "12025550143"],
    ["01 99 00 12 34", "FR", "33199001234"],
    ["0491 570 156", "AU", "61491570156"],
    // Australia dials out with 0011, not with 00.
    ["0011 49 171 1234567", "AU", "491711234567"],
    ["011 44 20 7946 0958", "US", "442079460958"],
    ["010 49 171 1234567", "JP", "491711234567"],
    ["001 49 171 1234567", "TH", "491711234567"],
    ["0049 171 1234567", "TH", "491711234567"],
    // Italy keeps its zero.
    ["06 1234 5678", "IT", "390612345678"],
    ["+39 06 1234 5678", "US", "390612345678"],
    ["8 912 345-67-89", "RU", "79123456789"],
    ["06 30 123 4567", "HU", "36301234567"],
    // Argentina writes 15 where the world dials 9.
    ["011 15-2345-6789", "AR", "5491123456789"],
    ["9 11 2345-6789", "AR", "5491123456789"],
    ["11 2345-6789", "AR", "541123456789"],
    // Mexico without the old 1, and with it, as WhatsApp still shows it.
    ["55 1234 5678", "MX", "525512345678"],
    ["044 55 1234 5678", "MX", "525512345678"],
    ["01 55 1234 5678", "MX", "525512345678"],
    ["+52 1 55 1234 5678", "US", "5215512345678"],
    ["0052 1 55 1234 5678", "DE", "5215512345678"],
    ["011 52 1 55 1234 5678", "US", "5215512345678"],
    ["5215512345678", "MX", "5215512345678"],
    ["098765 43210", "IN", "919876543210"],
    ["(11) 91234-5678", "BR", "5511912345678"],
  ])("%j, %s chosen, is %s", (raw, country, digits) => {
    const phone = analyzePhone(raw, country);
    expect(phone).toMatchObject({ digits, status: "valid" });
  });

  it.each([
    ["4.47912E+11", "GB"],
    ["4,47912E+11", "GB"],
    ["0171 1234567, 030 123456", "DE"],
    ["0171 1234567 / 0172 7654321", "DE"],
    ["0171 1234567\n0172 7654321", "DE"],
    ["030 1234 x56", "DE"],
    ["030 12345-0 / -12", "DE"],
    ["O171 I234567 ext 12", "DE"],
    ["l2O2555Ol43", "US"],
    ["0171 123 45 6O", "DE"],
    ["030 123456l", "DE"],
    ["O6 1234 5678", "IT"],
    // From Thailand 001 leads abroad and 65 to Singapore. With 00 in front of it, 1 658 is Jamaica.
    ["001 65 8223 4567", "TH"],
    // A number in the USA, written down in Mexico. Without its 1 it would be one in Monterrey.
    ["1 (818) 555-0143", "MX"],
    ["202 555", "US"],
    ["+44 20 7946 0958 1234 5678", "US"],
    ["+999 1234567", "US"],
    ["hello", "US"],
  ])("gives no link to %j", (raw, country) => {
    const phone = analyzePhone(raw, country);
    expect(phone.status).toBe("invalid");
    expect(phone.message).not.toBe("");
  });

  it.each(["", "  ", "+", "()", "-"])("asks for more at %j", (raw) => expect(analyzePhone(raw, "DE").status).toBe("empty"));

  it("believes the number, not the country chosen before", () => {
    expect(analyzePhone("+33 1 99 00 12 34", "GB")).toMatchObject({ country: "FR", region: "FR", international: "+33 1 99 00 12 34" });
    expect(analyzePhone("+1 416 555 0143", "US")).toMatchObject({ country: "US", region: "CA" });
    // Both share +44, so the choice stays.
    expect(analyzePhone("01481 960194", "GG").country).toBe("GG");
  });

  it("chooses the country that a number brings along, unless it only reads right from here", () => {
    const after = (raw: string, chosen: "US" | "FR" | "AU" | "GB") => countryAfter(raw, chosen);
    expect([after("+49 171 1234567", "US"), after("0049 171 1234567", "FR")]).toEqual(["DE", "DE"]);
    expect([after("0011 49 171 1234567", "AU"), after("011 44 20 7946 0958", "US")]).toEqual(["AU", "US"]);
    expect([after("020 7946 0958", "GB"), after("+44 20 79", "US"), after("", "US")]).toEqual(["GB", "US", "US"]);
  });
  it("asks to look twice at digits that no operator gives out", () => {
    // Kept free for films, so nobody can be reached there.
    expect(analyzePhone("07700 900123", "GB")).toMatchObject({ digits: "447700900123", status: "possible", message: expect.stringContaining("Double-check") });
  });
  it("keeps the 1 of Mexico where somebody has written it, and asks for the 9 of Argentina", () => {
    expect(analyzePhone("+521 5512345678", "US")).toMatchObject({ country: "MX", international: "+52 1 55 1234 5678" });
    expect(analyzePhone("+54 11 2345-6789", "US").doubt).toContain("needs a 9 after +54");
    expect([analyzePhone("+54 9 11 2345-6789", "US").doubt, analyzePhone("020 7946 0958", "GB").doubt, analyzePhone("0171 1234567", "DE").doubt]).toEqual([undefined, undefined, undefined]);
  });
  it("tells a landline from a mobile, where a country tells them apart", () => {
    expect(analyzePhone("020 7946 0958", "GB").landline).toBe(true);
    expect(analyzePhone("07700 900123", "GB").landline).toBeFalsy();
    expect(analyzePhone("202 555 0143", "US").landline).toBeFalsy();
  });

  it("keeps what is typed as digits only", () => {
    expect(cleanPhoneInput(" (0049) 171 ")).toBe("+49171");
    expect(latinDigits("٤٢ ४२ ৪২ ４２ + ＋")).toBe("42 42 42 42 + +");
    expect(digitsOf("+٤٤ (20)")).toBe("4420");
  });
  it("tells a number without its code from the next number", () => {
    const rest = (after: string) => isRest("+49 171 1234567", after);
    expect([rest("171 1234567"), rest("0171/1234567"), rest("49 171 1234567")]).toEqual([true, true, true]);
    expect([rest("202 555 0143"), rest("0171 1234568"), rest("7"), rest("")]).toEqual([false, false, false, false]);
  });
});

describe("numbers of the whole world", () => {
  type Mobile = { code: string; digits: string; home: string; abroad: string };
  const mobiles = getCountries().flatMap((code): Mobile[] => {
    const found = getExampleNumber(code, examples);
    return found ? [{ code, digits: found.number.slice(1), home: found.formatNational(), abroad: found.formatInternational() }] : [];
  });
  /** What people dial to get out of their country. Everywhere else it is 00. */
  const waysOut = { US: "011", AU: "0011", JP: "010", TH: "001", KR: "002", SG: "001", HK: "001", ID: "008", BR: "0015", CO: "009", KE: "000", RU: "810", BY: "810" };

  it("reads a number of every country as it is written there and abroad", () => {
    expect(mobiles.length).toBeGreaterThan(230);
    const wrong = mobiles.flatMap(({ code, digits, home, abroad }) => {
      const ways: [raw: string, chosen: string][] = [[home, code], [home.replace(/\D/g, ""), code], [digits, code], [abroad, "US"], [`+${digits}`, "DE"], [`00${digits}`, "FR"], [`00 ${abroad.slice(1)}`, "GB"]];
      return ways.flatMap(([raw, chosen]) => {
        const read = analyzePhone(raw, chosen);
        return read.status === "valid" && read.digits === digits ? [] : [`${raw}, ${chosen} chosen, is ${read.digits || read.message} instead of ${digits}`];
      });
    });
    expect(wrong.join("\n")).toBe("");
  });
  it("never makes another number out of one that was dialled from abroad", () => {
    const wrong = Object.entries(waysOut).flatMap(([from, out]) =>
      mobiles.flatMap(({ digits }) =>
        [out, "00"].flatMap((way) => {
          const read = analyzePhone(`${way} ${digits}`, from);
          return read.status === "invalid" || read.digits === digits ? [] : [`${way} ${digits} from ${from} is ${read.digits}`];
        }),
      ),
    );
    expect(wrong.join("\n")).toBe("");
  });
});

describe("countries", () => {
  it("guesses where a visitor is at home from the languages of the browser", () => {
    expect([countryOf(["it-IT", "it", "en-US"]), countryOf(["pt-BR"]), countryOf(["en-GB", "en"])]).toEqual(["IT", "BR", "GB"]);
    // Firefox in German says "de" without a country, and "en-US" right after it.
    expect([countryOf(["de", "en-US", "en"]), countryOf(["uk"]), countryOf(["hi"])]).toEqual(["DE", "UA", "IN"]);
    // Spanish as in all of Latin America is no country.
    expect([countryOf(["es-419", "pt-BR"]), countryOf(["es-419"]), countryOf([]), countryOf(["-", "x"])]).toEqual(["BR", "US", "US", "US"]);
  });
  it("asks the clock where the languages say little", () => {
    expect([countryOf(["en-US", "en"], "Asia/Calcutta"), countryOf(["en-US", "en"], "Asia/Kolkata"), countryOf(["en-GB"], "Africa/Nairobi")]).toEqual(["IN", "IN", "KE"]);
    expect([countryOf(["es-419"], "America/Bogota"), countryOf(["de"], "Europe/Vienna"), countryOf(["es"], "America/Argentina/Buenos_Aires")]).toEqual(["CO", "AT", "AR"]);
    // Somebody from Italy on a journey, and clocks that are on no list.
    expect([countryOf(["it-IT"], "America/Lima"), countryOf(["en-US"], "America/New_York"), countryOf(["en-US"], "UTC"), countryOf(["en-US"], "")]).toEqual(["IT", "US", "US", "US"]);
  });
  it("knows the clocks of the world as the browser does", () => {
    const named = (zone: string) => new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone;
    const inCountry = (code: string): string[] => {
      const locale = new Intl.Locale(`und-${code}`) as Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] };
      return (locale.getTimeZones?.() ?? locale.timeZones ?? []).map(named);
    };
    const clocks = Object.entries(zones).flatMap(([area, list]) => [...list.matchAll(/(\S+) (\S+)/g)].map(([, city, country]) => ({ zone: `${area}/${city}`, country })));
    expect(clocks.length).toBeGreaterThan(180);
    expect(clocks.filter(({ zone, country }) => !inCountry(country).includes(named(zone)))).toEqual([]);
  });
  it("carries the calling codes of the phone library, for every country it knows", () => {
    expect(Object.fromEntries([...countryCodes].sort().map((code) => [code, dialOf(code)]))).toEqual(Object.fromEntries([...getCountries()].sort().map((code) => [code, getCountryCallingCode(code) as string])));
  });
  it("finds them by name, by calling code and by letters, in the language of the page and in English", () => {
    const first = (query: string, language: string) => findCountries(countriesIn(language), query)[0]?.code;
    expect([first("germ", "en"), first("deutsch", "de"), first("49", "en"), first("+49", "en"), first("de", "en")].join()).toBe("DE,DE,DE,DE,DE");
    expect(first("espana", "es")).toBe("ES");
    expect(popularCountries.every((code) => countryCodes.includes(code))).toBe(true);
  });
  it("finds them by the name they have at home, and in the languages the visitor reads", () => {
    const first = (query: string, spoken: string[] = []) => findCountries(countriesIn("en"), query, spoken)[0]?.code;
    expect(["deut", "espan", "österr", "Suomi", "日本", "россия"].map((query) => first(query))).toEqual(["DE", "ES", "AT", "FI", "JP", "RU"]);
    expect([first("frankreich"), first("frankreich", ["de-AT", "en"])]).toEqual([undefined, "FR"]);
    // Whatever the language of the page finds still counts first.
    expect(first("germ")).toBe("DE");
  });
  it("reads countries as people write them into lists", () => {
    expect(["DE", "de", "Germany", "Deutschland", "+49", "0049", "UK", "USA"].map((text) => countryFrom(text, "de"))).toEqual(["DE", "DE", "DE", "DE", "DE", "DE", "GB", "US"]);
    expect(["Deutschland", "España", "Polska", "日本"].map((text) => countryFrom(text))).toEqual(["DE", "ES", "PL", "JP"]);
    expect([countryFrom("Atlantis"), countryFrom("")]).toEqual([null, null]);
  });
});
