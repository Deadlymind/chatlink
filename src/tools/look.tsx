"use client";
import { CircleAlert } from "lucide-react";
import { useWork } from "@/link/work";
import { Choice, ColourField, SelectField, SliderField, type Swatch, Toggle } from "@/parts/fields";
import type { ModuleShape } from "@/qr/outline";
import { type Doubt, doubtsAbout, type Drawing, partInks, type QrLook } from "@/qr/draw";
import type { Level } from "@/qr/encode";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import "./look.css";

/** A swatch with the colours of the three pieces side by side. */
const three = `linear-gradient(90deg, ${partInks.address} 0 34%, ${partInks.number} 34% 67%, ${partInks.words} 67%)`;
const inks: readonly Swatch[] = [
  { value: "parts", name: "One colour for each part of the link", paint: three },
  { value: "#0d2e22", name: "Forest green" },
  { value: "#0b141a", name: "Black" },
  { value: "#075e54", name: "Dark green" },
  { value: "#1d4ed8", name: "Blue" },
  { value: "#7c3aed", name: "Violet" },
  { value: "#b91c1c", name: "Red" },
  { value: "#1fa855", name: "Light green" },
];
const grounds: readonly Swatch[] = [
  { value: "#ffffff", name: "White" },
  { value: "#ffe07a", name: "Yellow" },
  { value: "#d8f3e3", name: "Mint" },
];

const dots = (d: string) => (
  <svg viewBox="0 0 12 12" width="18" height="18" aria-hidden="true">
    <path d={d} fill="currentColor" />
  </svg>
);
const round = (x: number, y: number) => `M${x} ${y - 2}a2 2 0 1 1 0 4a2 2 0 1 1 0-4z`;
const shapes: readonly { value: ModuleShape; label: string; art: ReturnType<typeof dots> }[] = [
  { value: "square", label: "Squares", art: dots("M0 0h8v4h4v8H8V8H4V4H0z") },
  { value: "joined", label: "Rounded", art: dots("M2 0h6a2 2 0 0 1 2 2v2a2 2 0 0 1 2 2v4a2 2 0 0 1-4 0a2 2 0 0 0-2-2a2 2 0 0 1-2-2a2 2 0 0 0-2-2a2 2 0 0 1 0-4z") },
  { value: "dots", label: "Dots", art: dots(`${round(2, 2)}${round(6, 2)}${round(6, 6)}${round(10, 6)}${round(10, 10)}`) },
];
const levels: readonly { value: Level; label: string }[] = [
  { value: "L", label: "Low (7%)" },
  { value: "M", label: "Medium (15%)" },
  { value: "Q", label: "Quartile (25%)" },
  { value: "H", label: "High (30%)" },
];

/** How the code looks. `full` also has the things only somebody who prints it thinks about. */
export function LookControls({ full = false }: { full?: boolean }) {
  const { work, change } = useWork();
  const { look } = work;
  const set = (patch: Partial<QrLook>, label?: string) => change("look", (now) => ({ look: { ...now.look, ...patch } }), label);
  return (
    <div className="look">
      <ColourField label="Colour of the code" value={look.foreground} special={look.colours === "parts" ? "parts" : null} swatches={inks} onColour={(value) => (value === "parts" ? set({ colours: "parts" }) : set({ colours: "one", foreground: value }, "ink"))} />
      <ColourField label="Colour behind it" value={look.background} swatches={grounds} onColour={(background) => set({ background }, "ground")} />
      <Choice label="Shape" value={look.shape} options={shapes} onPick={(shape) => set({ shape })} />
      <Toggle label="A speech bubble in the middle" on={look.bubble} onChange={(bubble) => set({ bubble })} hint={full ? "It covers a few squares. More repair data makes up for that, so the code still reads." : undefined} />
      {full ? (
        <>
          <SliderField label="Quiet border" value={look.margin} min={0} max={8} unit="squares" onNumber={(margin) => set({ margin: Math.round(margin) }, "margin")} hint="Four squares are the standard. Scanners need the empty border to find the code." />
          <SelectField label="Error correction" value={look.level} options={levels} onPick={(level) => set({ level })} hint="Higher levels survive damage and dirt, but make the code denser." />
        </>
      ) : null}
    </div>
  );
}

const doubtTexts: Record<Doubt, string> = {
  contrast: "Low contrast — some phones may not scan this code.",
  inverted: "Light-on-dark codes don't scan on every phone. Dark on light is safest.",
  margin: "The empty border is narrower than two squares. Some phones will not find the code.",
  dense: "Many words make very small squares. Print this code large, or shorten the words.",
};

/** What could go wrong with a code, beside the code and wherever it leaves the page. */
export function Doubts({ drawing }: { drawing: Drawing }) {
  useLocale();
  const { look, level } = drawing;
  const doubts = doubtsAbout(drawing);
  if (!doubts.length && level === look.level) return null;
  return (
    <ul className="doubts">
      {doubts.map((doubt) => (
        <li key={doubt} className={`doubt-${doubt}`}>
          <CircleAlert size={20} strokeWidth={2.25} aria-hidden="true" />
          <span>{doubtTexts[doubt]}</span>
        </li>
      ))}
      {level === look.level ? null : (
        <li className="doubt-note">
          <span>{t("Error correction was raised to {level} to make up for the bubble.", { level: t(levels.find((one) => one.value === level)?.label ?? level) })}</span>
        </li>
      )}
    </ul>
  );
}
