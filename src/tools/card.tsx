"use client";
import { Download } from "lucide-react";
import { t } from "@/i18n";
import { copy, fileName, useCommands } from "@/kit";
import { ToolNumber } from "@/link/own";
import { cardSeed, type CardWork, changed, isExample, isUntouched, shown } from "@/link/seeds";
import { UndoButtons } from "@/link/undo";
import { isReal, useClassicPart, useLink, useWork } from "@/link/work";
import { cardFile, type CardInput, makeCard, makeContact } from "@/lib/card";
import { isEmail, safeUrl } from "@/lib/html";
import { inLanguage, templateOf } from "@/lib/templates";
import { useDrawing } from "@/parts/code";
import { Composer } from "@/parts/composer";
import { CustomerPhone } from "@/parts/customer";
import { AreaField, ColourField, type Swatch, TextField, Toggle } from "@/parts/fields";
import { Fold } from "@/parts/fold";
import { useGaps } from "@/parts/gaps";
import { Pop } from "@/parts/pop";
import { Desk } from "@/shell/desk";
import { useLocale } from "@/use-locale";
import { answerTo } from "./answer";
import { saveFile, textFile } from "./export";
import { LookControls } from "./look";
import "./card.css";

const accents: readonly Swatch[] = [
  { value: "#007a53", name: "Green" },
  { value: "#1fa855", name: "Light green" },
  { value: "#128c7e", name: "Teal" },
  { value: "#2563eb", name: "Blue" },
  { value: "#7c3aed", name: "Violet" },
  { value: "#e11d48", name: "Red" },
  { value: "#ea580c", name: "Orange" },
  { value: "#0b141a", name: "Black" },
];

export function CardTool() {
  useLocale();
  const { work, change } = useWork();
  const { card } = work;
  useClassicPart("card");
  const alter = (patch: Partial<CardWork>, label?: string) => change("card", (now) => ({ card: changed(now.card, patch) }), label);
  const text = (key: "name" | "title" | "company" | "message" | "buttonText") => shown(card, cardSeed, key);
  const message = text("message");
  const view = useLink(message, card.own);
  const say = (words: string, label?: string) => alter({ message: words }, label);
  const gaps = useGaps(message, say);
  const code = useDrawing(view.url, work.look);

  const whole: CardInput = { ...card, name: text("name"), title: text("title"), company: text("company"), message, buttonText: text("buttonText"), digits: view.digits, displayPhone: view.written, look: work.look };
  const html = makeCard(whole);
  const name = whole.name.trim() || whole.company.trim() || t("Contact card");
  const saveCard = () => {
    if (isReal(view)) saveFile(textFile(html, "text/html"), cardFile(name));
  };
  const saveContact = () => {
    if (isReal(view)) saveFile(textFile(makeContact(whole), "text/vcard"), fileName(name, "vcf"));
  };
  const copyHtml = () => {
    if (isReal(view)) void copy(html, t("HTML copied"));
  };
  useCommands([
    { id: "card", title: "Download the card", group: "Result", keys: "mod+s", run: saveCard },
    { id: "contact", title: "Download for the address book", group: "Result", run: saveContact, also: "vcf vcard contact" },
    { id: "copy-html", title: "Copy HTML", group: "Result", run: copyHtml },
  ]);

  return (
    <Desk
      className="card-desk"
      title="Contact card"
      lead="Your business card as one small file. Put it on any web space, or send it: it opens in every browser."
      tools={<UndoButtons areas={["card", "number", "look"]} />}
      controls={
        <>
          <div className="link-fields">
            <ToolNumber area="card" view={view} only="Number for this card" />
            <div className="bubble you words-bubble">
              <Composer id="card-words" label="What your customer will say" message={message} base={gaps.base} fills={gaps.fills} onFill={gaps.onFill} onMessage={say} onTemplate={(id) => say(inLanguage(templateOf(id)?.body ?? ""))} example={isExample(card, cardSeed, "message")} />
            </div>
          </div>
          <div className="folds">
            <Fold title="Who you are" open>
              <TextField label="Name" dir="auto" maxLength={80} value={whole.name} onText={(value) => alter({ name: value }, "name")} />
              <TextField label="Role" dir="auto" maxLength={80} value={whole.title} onText={(title) => alter({ title }, "title")} />
              <TextField label="Business" dir="auto" maxLength={80} value={whole.company} onText={(company) => alter({ company }, "company")} />
            </Fold>
            <Fold title="Other ways to reach you" open>
              <TextField label="Email" type="email" dir="ltr" maxLength={120} value={card.email} placeholder={t("hello@example.com")} onText={(email) => alter({ email }, "email")} fault={card.email.trim() && !isEmail(card.email) ? "This address is not complete, so the card goes without it." : null} />
              <TextField label="Website" inputMode="url" dir="ltr" maxLength={200} value={card.website} placeholder="example.com" onText={(website) => alter({ website }, "website")} fault={card.website.trim() && !safeUrl(card.website) ? "This is no web address, so the card goes without it." : null} />
              <AreaField label="Address" dir="auto" rows={2} maxLength={200} value={card.address} onText={(address) => alter({ address }, "address")} />
            </Fold>
            <Fold title="Look" open>
              <ColourField label="Colour" value={card.accent} swatches={accents} onColour={(accent) => alter({ accent }, "colour")} />
              <TextField label="Button text" dir="auto" maxLength={60} value={whole.buttonText} onText={(buttonText) => alter({ buttonText }, "button")} />
              <Toggle label="Dark card" on={card.theme === "dark"} onChange={(dark) => alter({ theme: dark ? "dark" : "light" })} />
              <Toggle label="Include QR code" on={card.showQr} onChange={(showQr) => alter({ showQr })} />
              {card.showQr && !code ? <p className="fault">The words are too long for a QR code, so the card goes without one.</p> : null}
              {card.showQr && code ? (
                <Pop
                  label={t("Look of the code")}
                  button={(opener) => (
                    <button type="button" className="link-btn" {...opener}>
                      Look of the code
                    </button>
                  )}
                >
                  <LookControls />
                </Pop>
              ) : null}
            </Fold>
          </div>
          {isUntouched(work, "card") ? null : (
            <button type="button" className="link-btn" onClick={() => change("card", { card: cardSeed })}>
              Back to the example
            </button>
          )}
        </>
      }
      stage={
        <div className="stage">
          <iframe className="card-page" title={t("Contact card preview")} srcDoc={html} sandbox="allow-popups allow-popups-to-escape-sandbox" />
        </div>
      }
      main={{ label: "Download the card", icon: Download, run: saveCard }}
      more={
        <>
          <button type="button" className="btn paper" onClick={saveContact}>
            For the address book
          </button>
          <button type="button" className="btn paper" onClick={copyHtml}>
            Copy HTML
          </button>
          <p className="hint">The file for the address book (.vcf) puts you among the contacts of a phone or a computer.</p>
        </>
      }
      phone={<CustomerPhone message={message} name={whole.company.trim() || whole.name.trim()} number={whole.displayPhone} answer={answerTo(false)} />}
    />
  );
}
