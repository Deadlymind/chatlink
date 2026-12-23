"use client";
import { ArrowDown, ArrowUp, Copy, Monitor, Moon, Plus, RotateCw, Smartphone, Sun, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { t } from "@/i18n";
import { copy, fileName, toast, useCommands } from "@/kit";
import { ToolNumber } from "@/link/own";
import { useHomeCountry, usable, usePhones } from "@/link/phones";
import { buttonSeed, type ButtonWork, changed, isExample, isUntouched, shown } from "@/link/seeds";
import { UndoButtons } from "@/link/undo";
import { isReal, useClassicPart, useLink, useShop, useWork } from "@/link/work";
import { demoPage, type EmbedInput, makeEmbed, type Person, type Reachable } from "@/lib/embed";
import { dayName, faultOf, isZone, nextOpening, openAt, spansOf, weekMinute } from "@/lib/hours";
import { inLanguage, templateOf } from "@/lib/templates";
import { Composer } from "@/parts/composer";
import { CustomerPhone } from "@/parts/customer";
import { AreaField, Choice, ColourField, SelectField, SliderField, type Swatch, TextField, Toggle } from "@/parts/fields";
import { Fold } from "@/parts/fold";
import { useGaps } from "@/parts/gaps";
import { NumberField } from "@/parts/number";
import { Tabs } from "@/parts/tabs";
import { Desk } from "@/shell/desk";
import { useLocale } from "@/use-locale";
import { answerTo } from "./answer";
import { useMinute } from "./clock";
import { saveFile, textFile } from "./export";
import "./button.css";

export const buttonColours: readonly Swatch[] = [
  { value: "#007a53", name: "Green" },
  { value: "#1fa855", name: "Light green" },
  { value: "#128c7e", name: "Teal" },
  { value: "#2563eb", name: "Blue" },
  { value: "#7c3aed", name: "Violet" },
  { value: "#e11d48", name: "Red" },
  { value: "#f59e0b", name: "Orange" },
  { value: "#0b141a", name: "Black" },
];
const mostPeople = 8;

/** The settings of the button, and a way to change them that marks what the owner has written. */
export function useButton() {
  const { work, change } = useWork();
  const button = work.button;
  const alter = (patch: Partial<ButtonWork>, label?: string) => change("button", (now) => ({ button: changed(now.button, patch) }), label);
  return { button, alter };
}

/** Zones as the browser knows them, with the one of this device first in line. */
const zonesOf = (own: string): string[] => {
  const all = Intl.supportedValuesOf("timeZone");
  return own && !all.includes(own) ? [own, ...all] : all;
};
const homeZone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** The next moment at which the clocks of a zone show this weekday and time. */
function momentOf(day: number, minute: number, zone: string): Date {
  let at = Date.now();
  // A second round takes back an hour of summer time in between.
  for (let round = 0; round < 2; round += 1) at += (day * 1440 + minute - weekMinute(new Date(at), zone)) * 60_000;
  return new Date(at);
}

function Hours({ button, alter }: ReturnType<typeof useButton>) {
  const language = useLocale();
  const { week } = button;
  const setDay = (day: number, spans: ButtonWork["week"][number], label?: string) => alter({ week: week.map((one, at) => (at === day ? spans : one)) }, label);
  const zones = useMemo(() => zonesOf(button.zone), [button.zone]);
  return (
    <>
      <div className="week">
        {week.map((spans, day) => {
          const name = dayName(day, language);
          const fault = faultOf(spans);
          return (
            <div key={day} role="group" aria-label={name} className="day">
              <label className="day-name">
                <input type="checkbox" checked={spans.length > 0} onChange={(event) => setDay(day, event.target.checked ? [{ from: "09:00", to: "18:00" }] : [])} />
                <span data-user-content="">{dayName(day, language, "short")}</span>
              </label>
              {spans.length ? (
                <div className="day-spans">
                  {spans.map((span, at) => (
                    <div key={at}>
                      <input type="time" aria-label={t("{day}, opens", { day: name })} value={span.from} onChange={(event) => setDay(day, spans.map((one, index) => (index === at ? { ...one, from: event.target.value } : one)), `from ${day} ${at}`)} />
                      <span aria-hidden="true">–</span>
                      <input type="time" aria-label={t("{day}, closes", { day: name })} value={span.to} onChange={(event) => setDay(day, spans.map((one, index) => (index === at ? { ...one, to: event.target.value } : one)), `to ${day} ${at}`)} />
                      {at ? (
                        <button type="button" className="icon-btn" aria-label={t("Remove this time on {day}", { day: name })} title={t("Remove")} onClick={() => setDay(day, spans.filter((_, index) => index !== at))}>
                          <Trash2 size={18} strokeWidth={2.25} aria-hidden="true" />
                        </button>
                      ) : spans.length < 3 ? (
                        <button type="button" className="icon-btn" aria-label={t("Add a second time on {day}", { day: name })} title={t("After a break")} onClick={() => setDay(day, [...spans, { from: "14:00", to: "18:00" }])}>
                          <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {fault ? <p className="fault">{fault === "same" ? "It opens and closes at the same time." : "These times overlap."}</p> : null}
                </div>
              ) : (
                <span className="hint">Closed</span>
              )}
            </div>
          );
        })}
      </div>
      <button type="button" className="link-btn" onClick={() => alter({ week: week.map((spans, day) => (day < 5 ? week[0] : spans)) })}>
        Use the times of Monday from Tuesday to Friday
      </button>
      <SelectField label="Time zone of your business" value={button.zone} options={zones.map((zone) => ({ value: zone, label: zone.replaceAll("_", " "), own: true }))} onPick={(zone) => alter({ zone })} hint="The button works out what time it is there, wherever the visitor is." />
      <Choice
        label="When you are closed"
        value={button.hideClosed ? "hide" : "tell"}
        options={[
          { value: "tell", label: "Say when you open" },
          { value: "hide", label: "Hide the button" },
        ]}
        onPick={(value) => alter({ hideClosed: value === "hide" })}
      />
      {button.hideClosed ? null : <AreaField label="Words while you are closed" dir="auto" maxLength={240} rows={3} value={shown(button, buttonSeed, "away")} onText={(away) => alter({ away }, "away")} hint="{day} and {time} become your next opening. The words stand in the greeting." />}
    </>
  );
}

function People({ button, alter }: ReturnType<typeof useButton>) {
  useLocale();
  const phones = usePhones();
  const home = useHomeCountry();
  const { people } = button;
  const set = (next: Person[], label?: string) => alter({ people: next }, label);
  const patch = (at: number, part: Partial<Person>, label?: string) => set(people.map((one, index) => (index === at ? { ...one, ...part } : one)), label && `${label} ${at}`);
  const move = (at: number, by: number) => {
    const next = [...people];
    const [one] = next.splice(at, 1);
    next.splice(at + by, 0, one);
    set(next);
  };
  return (
    <>
      <ol className="people">
        {people.map((person, at) => {
          const country = person.country ?? home;
          const phone = phones && person.phone.trim() ? phones.analyzePhone(person.phone, country) : null;
          const called = person.name.trim() || t("Person {number}", { number: at + 1 });
          return (
            <li key={at}>
              <div className="person-top">
                <strong data-user-content="" dir="auto">
                  {called}
                </strong>
                <button type="button" className="icon-btn" disabled={!at} aria-label={t("Move {name} up", { name: called })} title={t("Move up")} onClick={() => move(at, -1)}>
                  <ArrowUp size={20} strokeWidth={2.25} aria-hidden="true" />
                </button>
                <button type="button" className="icon-btn" disabled={at === people.length - 1} aria-label={t("Move {name} down", { name: called })} title={t("Move down")} onClick={() => move(at, 1)}>
                  <ArrowDown size={20} strokeWidth={2.25} aria-hidden="true" />
                </button>
                <button type="button" className="icon-btn" aria-label={t("Remove {name}", { name: called })} title={t("Remove")} onClick={() => set(people.filter((_, index) => index !== at))}>
                  <Trash2 size={20} strokeWidth={2.25} aria-hidden="true" />
                </button>
              </div>
              <div className="person-two">
                <TextField label="Name" dir="auto" maxLength={40} value={person.name} onText={(name) => patch(at, { name }, "name")} />
                <TextField label="Role" dir="auto" maxLength={40} value={person.role} onText={(role) => patch(at, { role }, "role")} />
              </div>
              <div className="number-bubble small">
                <NumberField
                  id={`person-${at}`}
                  label="WhatsApp number"
                  view={{ country, phone, state: !person.phone.trim() ? "example" : !phone ? "reading" : usable(phone) ? "ready" : "unfinished" }}
                  value={person.phone}
                  onWrite={(text, code) => patch(at, { phone: text, country: code }, "phone")}
                  onChoose={(code) => patch(at, { country: code })}
                />
              </div>
              <AreaField label="What your customer will say" dir="auto" rows={2} maxLength={1000} value={person.message} placeholder={t("The same words as above")} onText={(message) => patch(at, { message }, "message")} />
            </li>
          );
        })}
      </ol>
      {people.length < mostPeople ? (
        <button type="button" className="btn paper" onClick={() => set([...people, { name: "", role: "", country: null, phone: "", message: "" }])}>
          <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
          <span>Add a person</span>
        </button>
      ) : (
        <p className="hint">Eight people are the most this button shows.</p>
      )}
    </>
  );
}

/** The page in the frame starts again with every change, so it waits until the typing stops. */
function useSettled<T>(value: T, wait: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait);
    return () => clearTimeout(timer);
  }, [value, wait]);
  return settled;
}

type Shown = "full" | "html" | "css" | "js";

export function ButtonTool() {
  const language = useLocale();
  const { work, change } = useWork();
  const { button, alter } = useButton();
  useClassicPart("button");
  const phones = usePhones();
  const home = useHomeCountry();
  const message = shown(button, buttonSeed, "message");
  const view = useLink(message, button.own);
  const shop = useShop(view);
  /** A page needs a name. The one of a link is only for its owner. */
  const site = shop || t("Your website");
  const say = (text: string, label?: string) => alter({ message: text }, label);
  const gaps = useGaps(message, say);
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [dark, setDark] = useState(false);
  const [replay, setReplay] = useState(0);
  const [part, setPart] = useState<Shown>("full");
  /** A moment to try out, as weekday and minute. */
  const [trying, setTrying] = useState<{ day: number; time: string } | null>(null);
  const minute = useMinute();

  const reachable: Reachable[] = !phones
    ? []
    : button.people.flatMap(({ name, role, country, phone, message: own }) => {
        if (!name.trim() || !phone.trim()) return [];
        const read = phones.analyzePhone(phone, country ?? home);
        return usable(read) ? [{ name, role, digits: read.digits, message: own.trim() ? own : message }] : [];
      });
  const missing = button.team ? button.people.length - reachable.length : 0;
  const input: EmbedInput = { ...button, label: shown(button, buttonSeed, "label"), agentName: shown(button, buttonSeed, "agentName"), welcomeText: shown(button, buttonSeed, "welcomeText"), away: shown(button, buttonSeed, "away"), digits: view.digits, message, reachable };
  const embed = makeEmbed(input);

  const zone = isZone(button.zone) ? button.zone : "UTC";
  const spans = button.hours ? spansOf(button.week) : [];
  const watched = spans.length > 0;
  const tried = watched && trying ? trying.day * 1440 + Number(trying.time.slice(0, 2)) * 60 + Number(trying.time.slice(3, 5)) : null;
  const current = !watched || minute === null ? null : (tried ?? weekMinute(new Date(minute * 60_000), zone));
  const open = current === null ? true : openAt(spans, current);
  const next = current === null ? null : nextOpening(button.week, current);

  // In the preview nobody wants to wait for the greeting, and closing it must not hide it for good.
  const page = demoPage(makeEmbed({ ...input, welcomeDelay: Math.min(input.welcomeDelay, 0.4), rememberDismiss: false }, tried === null || !trying ? null : momentOf(trying.day, tried % 1440, zone)).full, dark, site);
  const settled = useSettled(page, 250);

  const ready = (): boolean => {
    if (!button.team) return isReal(view);
    if (reachable.length) return true;
    toast(button.people.length ? t("Nobody in your team has a name and a whole number yet.") : t("Add the people first, each with a name and a number."), { id: "number" });
    return false;
  };
  const copyCode = (which: Shown = "full") => {
    if (ready()) void copy(embed[which], t("Code copied"));
  };
  const saveDemo = () => {
    if (ready()) saveFile(textFile(demoPage(embed.full, false, site), "text/html"), fileName("whatsapp-button-demo", "html"));
  };
  useCommands([
    { id: "copy-code", title: "Copy code", group: "Result", keys: ["mod+s", "mod+enter"], run: () => copyCode() },
    { id: "demo", title: "Download demo page", group: "Result", run: saveDemo },
    { id: "replay", title: "Play the greeting again", group: "Preview", run: () => setReplay(replay + 1) },
  ]);

  return (
    <Desk
      className="button-desk"
      title="WhatsApp button for your website"
      lead="A few lines of code, and visitors can write to you from every page. Nothing is loaded from here or anywhere else."
      tools={<UndoButtons areas={["button", "number"]} />}
      controls={
        <>
          <div className="link-fields">
            <ToolNumber area="button" view={view} only="Number for this button" />
            <div className="bubble you words-bubble">
              <Composer id="button-words" label="What your customer will say" message={message} base={gaps.base} fills={gaps.fills} onFill={gaps.onFill} onMessage={say} onTemplate={(id) => say(inLanguage(templateOf(id)?.body ?? ""))} example={isExample(button, buttonSeed, "message")} />
            </div>
          </div>
          <div className="folds">
            <Fold title="Look" open>
              <ColourField label="Colour" value={button.color} swatches={buttonColours} onColour={(color) => alter({ color }, "colour")} />
              <Choice
                label="Position"
                value={button.position}
                options={[
                  { value: "left", label: "Bottom left" },
                  { value: "right", label: "Bottom right" },
                ]}
                onPick={(position) => alter({ position })}
              />
              <Choice
                label="Size"
                value={button.size}
                options={[
                  { value: "sm", label: "Small" },
                  { value: "md", label: "Medium" },
                  { value: "lg", label: "Large" },
                ]}
                onPick={(size) => alter({ size })}
              />
              <SliderField label="Distance from edge" unit="px" value={button.offset} min={8} max={64} step={1} onNumber={(offset) => alter({ offset: Math.round(offset) }, "offset")} />
              <TextField label="Button label" dir="auto" maxLength={40} value={input.label} onText={(label) => alter({ label }, "label")} hint="Also used as the button's accessible name for screen readers." />
              <Toggle label="Show text label" on={button.showLabel} onChange={(showLabel) => alter({ showLabel })} />
            </Fold>
            <Fold title="Greeting" open={button.welcomeEnabled} note={button.welcomeEnabled || button.team ? null : t("Off")}>
              {button.team ? <p className="hint">With several people, these words stand above their names.</p> : <Toggle label="Show welcome bubble" on={button.welcomeEnabled} onChange={(welcomeEnabled) => alter({ welcomeEnabled })} />}
              {button.welcomeEnabled || button.team ? (
                <>
                  <TextField label="Title" dir="auto" maxLength={40} value={input.agentName} onText={(agentName) => alter({ agentName }, "title")} />
                  <AreaField label="Welcome text" dir="auto" maxLength={240} rows={3} value={input.welcomeText} onText={(welcomeText) => alter({ welcomeText }, "welcome")} />
                </>
              ) : null}
              {button.welcomeEnabled && !button.team ? (
                <>
                  <SliderField label="Show after" unit={t("seconds")} value={button.welcomeDelay} min={0} max={30} onNumber={(welcomeDelay) => alter({ welcomeDelay: Math.round(welcomeDelay) }, "delay")} />
                  <Toggle label="Don't show again after closing (per visit)" on={button.rememberDismiss} onChange={(rememberDismiss) => alter({ rememberDismiss })} />
                </>
              ) : null}
            </Fold>
            <Fold title="Several people" note={button.team ? null : t("Off")}>
              <Toggle label="Let visitors choose whom to write to" on={button.team} onChange={(team) => alter({ team, people: team && !button.people.length ? [{ name: "", role: "", country: null, phone: "", message: "" }] : button.people })} hint="A tap on the button opens a list of names." />
              {button.team ? <People button={button} alter={alter} /> : null}
            </Fold>
            <Fold title="Opening hours" note={button.hours ? null : t("Off")}>
              <Toggle label="The button knows your opening hours" on={button.hours} onChange={(hours) => alter({ hours, zone: button.zone || homeZone() })} />
              {button.hours ? <Hours button={button} alter={alter} /> : null}
              {button.hours && !watched ? <p className="fault">All seven days are closed, so the hours are left out of the code.</p> : null}
              {button.hours && !button.hideClosed && !button.welcomeEnabled && !button.team ? <p className="fault">The words for closed times stand in the greeting. Switch it on, or hide the button instead.</p> : null}
            </Fold>
          </div>
          {isUntouched({ ...work, button: { ...button, own: null } }, "button") ? null : (
            <button type="button" className="link-btn" onClick={() => change("button", (now) => ({ button: { ...buttonSeed, own: now.button.own } }))}>
              Back to the usual button
            </button>
          )}
        </>
      }
      stage={
        <div className="button-stage">
          <div className="stage">
            <div className="stage-tools">
              <Choice
                label="Preview on"
                value={device}
                options={[
                  { value: "desktop", label: "Computer", art: <Monitor size={20} strokeWidth={2.25} aria-hidden="true" /> },
                  { value: "phone", label: "Phone", art: <Smartphone size={20} strokeWidth={2.25} aria-hidden="true" /> },
                ]}
                onPick={setDevice}
              />
              <button type="button" className="icon-btn" aria-pressed={dark} aria-label="Dark website" title={t("Dark website")} onClick={() => setDark(!dark)}>
                {dark ? <Sun size={22} strokeWidth={2.25} aria-hidden="true" /> : <Moon size={22} strokeWidth={2.25} aria-hidden="true" />}
              </button>
              <button type="button" className="icon-btn" aria-label="Play the greeting again" title={t("Play the greeting again")} onClick={() => setReplay(replay + 1)}>
                <RotateCw size={22} strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>
            <iframe key={`${replay} ${device}`} className={`site ${device}`} title={t("Website button preview")} srcDoc={settled} sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" />
            {watched && current !== null ? (
              <div className="moment">
                <p role="status" data-user-content="">
                  {open ? t("Open at this moment.") : next ? t("Closed at this moment. Opens on {day} at {time}.", { day: dayName(next.day, language), time: next.time }) : t("Closed at this moment.")}
                  {!open && button.hideClosed ? ` ${t("The button is hidden.")}` : ""}
                </p>
                <div>
                  <SelectField label="Try another moment" value={trying ? String(trying.day) : "now"} options={[{ value: "now", label: t("Now") }, ...button.week.map((_, day) => ({ value: String(day), label: dayName(day, language) }))]} onPick={(day) => setTrying(day === "now" ? null : { day: Number(day), time: trying?.time ?? "20:00" })} />
                  {trying ? <TextField label="Time" type="time" value={trying.time} onText={(time) => time && setTrying({ ...trying, time })} /> : null}
                </div>
              </div>
            ) : null}
            {missing > 0 ? <p className="stage-note">{t("{count} of your people still need a name and a whole number. They are left out of the code.", { count: missing })}</p> : null}
            {!button.team && view.state !== "ready" ? <p className="stage-note">{view.state === "example" ? "The button leads to a made-up number until you write yours." : "Add a valid phone number — the button link is incomplete until then."}</p> : null}
          </div>
          <section className="panel code-out" aria-label={t("Embed code")}>
            <Tabs<Shown>
              label="Embed code"
              value={part}
              onPick={setPart}
              tabs={[
                { value: "full", label: "All of it" },
                { value: "html", label: "HTML" },
                { value: "css", label: "CSS" },
                { value: "js", label: "JavaScript" },
              ]}
            >
              <Listing code={embed[part]} empty={t("Not needed for these settings.")}>
                {part === "full" || !embed[part] ? null : (
                  <button type="button" className="btn small paper" onClick={() => copyCode(part)}>
                    <Copy size={18} strokeWidth={2.25} aria-hidden="true" />
                    <span>Copy this part</span>
                  </button>
                )}
              </Listing>
            </Tabs>
          </section>
        </div>
      }
      main={{ label: "Copy code", icon: Copy, run: () => copyCode() }}
      more={
        <>
          <button type="button" className="btn paper" onClick={saveDemo}>
            Download demo page
          </button>
          <dl className="where">
            <dt>Where it goes</dt>
            <dd data-user-content="">{t("Paste it just before {tag} on every page.", { tag: "</body>" })}</dd>
            <dt translate="no">WordPress</dt>
            <dd>A “Custom HTML” block in the footer, or a plugin for header and footer code.</dd>
            <dt translate="no">Shopify</dt>
            <dd>Online Store, Themes, Edit code, then theme.liquid.</dd>
            <dt translate="no">Wix, Squarespace</dt>
            <dd>“Custom code” or “Code injection”, in the footer.</dd>
          </dl>
        </>
      }
      phone={<CustomerPhone message={message} name={shop} number={view.written} answer={answerTo(false)} />}
    />
  );
}

function Listing({ code, empty, children }: { code: string; empty: string; children?: ReactNode }) {
  useLocale();
  return (
    <div className="listing">
      {code ? (
        <pre dir="ltr" tabIndex={0} role="region" aria-label={t("Embed code")}>
          <code>{code}</code>
        </pre>
      ) : (
        <p className="hint" data-user-content="">
          {empty}
        </p>
      )}
      {children}
    </div>
  );
}
