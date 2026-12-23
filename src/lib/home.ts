import { type CountryCode, fallbackCountry, isCountryCode } from "./countries";

/** Cities that give a time zone its name, each with its country. Zones that few people live in are left out. */
export const zones: Record<string, string> = {
  Africa:
    "Abidjan CI Accra GH Addis_Ababa ET Algiers DZ Bamako ML Banjul GM Bissau GW Blantyre MW Brazzaville CG Bujumbura BI Cairo EG Casablanca MA Conakry GN Dakar SN Dar_es_Salaam TZ Djibouti DJ Douala CM Freetown SL Gaborone BW Harare ZW Johannesburg ZA Juba SS Kampala UG Khartoum SD Kigali RW Kinshasa CD Lagos NG Libreville GA Lome TG Luanda AO Lubumbashi CD Lusaka ZM Maputo MZ Mogadishu SO Monrovia LR Nairobi KE Ndjamena TD Niamey NE Nouakchott MR Ouagadougou BF Porto-Novo BJ Tripoli LY Tunis TN Windhoek NA",
  America:
    "Argentina/Buenos_Aires AR Asuncion PY Bahia BR Bogota CO Buenos_Aires AR Cancun MX Caracas VE Costa_Rica CR Edmonton CA El_Salvador SV Fortaleza BR Guatemala GT Guayaquil EC Guyana GY Halifax CA Havana CU Jamaica JM La_Paz BO Lima PE Managua NI Manaus BR Mexico_City MX Monterrey MX Montevideo UY Panama PA Paramaribo SR Port-au-Prince HT Port_of_Spain TT Puerto_Rico PR Recife BR Santiago CL Santo_Domingo DO Sao_Paulo BR Tegucigalpa HN Tijuana MX Toronto CA Vancouver CA Winnipeg CA",
  Asia: "Almaty KZ Amman JO Ashgabat TM Baghdad IQ Bahrain BH Baku AZ Bangkok TH Beirut LB Bishkek KG Calcutta IN Colombo LK Damascus SY Dhaka BD Dubai AE Dushanbe TJ Ho_Chi_Minh VN Hong_Kong HK Jakarta ID Jerusalem IL Kabul AF Karachi PK Kathmandu NP Katmandu NP Kolkata IN Kuala_Lumpur MY Kuwait KW Macau MO Makassar ID Manila PH Muscat OM Nicosia CY Novosibirsk RU Phnom_Penh KH Qatar QA Rangoon MM Riyadh SA Saigon VN Seoul KR Shanghai CN Singapore SG Taipei TW Tashkent UZ Tbilisi GE Tehran IR Tokyo JP Ulaanbaatar MN Vientiane LA Yangon MM Yekaterinburg RU Yerevan AM",
  Australia: "Adelaide AU Brisbane AU Darwin AU Hobart AU Melbourne AU Perth AU Sydney AU",
  Europe:
    "Amsterdam NL Athens GR Belgrade RS Berlin DE Bratislava SK Brussels BE Bucharest RO Budapest HU Chisinau MD Copenhagen DK Dublin IE Helsinki FI Istanbul TR Kiev UA Kyiv UA Lisbon PT Ljubljana SI London GB Luxembourg LU Madrid ES Malta MT Minsk BY Moscow RU Oslo NO Paris FR Podgorica ME Prague CZ Riga LV Rome IT Samara RU Sarajevo BA Skopje MK Sofia BG Stockholm SE Tallinn EE Tirane AL Vienna AT Vilnius LT Warsaw PL Zagreb HR Zurich CH",
  Indian: "Antananarivo MG Mauritius MU Reunion RE",
  Pacific: "Auckland NZ Fiji FJ Port_Moresby PG",
};

/** The country of a clock that is set to "Asia/Kolkata". */
function countryOfClock(zone: string): CountryCode | undefined {
  const cut = zone.indexOf("/");
  const list = (zones[zone.slice(0, cut)] ?? "").split(" ");
  const at = list.indexOf(zone.slice(cut + 1));
  return at < 0 ? undefined : list[at + 1];
}

/**
 * Where a visitor is at home, as far as the browser tells without asking anybody. "it-IT" says it. English browsers
 * run all over the world just as they were delivered ("en-US"), and "es" is spoken in twenty countries: there the
 * clock knows better. A number that is read for the wrong country can still look right.
 */
export function countryOf(languages: readonly string[], zone = ""): CountryCode {
  const locales = languages.flatMap((language) => {
    try {
      return [new Intl.Locale(language)];
    } catch {
      return [];
    }
  });
  const [first] = locales;
  if (first && first.language !== "en" && isCountryCode(first.region)) return first.region;
  const near = countryOfClock(zone);
  if (near) return near;
  for (const locale of locales) {
    const likely = locale.region ?? locale.maximize().region;
    if (isCountryCode(likely)) return likely;
  }
  return fallbackCountry;
}
