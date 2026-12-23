"use client";
import { type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, useId, useState } from "react";
import { t } from "@/i18n";
import { latinDigits } from "@/lib/digits";
import { fullHex, isHex } from "@/qr/colour";
import { useLocale } from "@/use-locale";
import "./fields.css";

type Frame = { label: string; hint?: ReactNode; fault?: ReactNode; className?: string };

/** A label, its field, and what there is to say about it, tied together for everybody who cannot see them. */
function Framed({ label, hint, fault, className = "", children }: Frame & { children: (ids: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode }) {
  const id = useId();
  const told = hint || fault;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children({ id, "aria-describedby": told ? `${id}-hint` : undefined, "aria-invalid": fault ? true : undefined })}
      {told ? (
        <p id={`${id}-hint`} className={fault ? "fault" : "hint"}>
          {fault || hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({ label, hint, fault, className, onText, ...input }: Frame & { onText: (text: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "className">) {
  return (
    <Framed label={label} hint={hint} fault={fault} className={className}>
      {(ids) => <input type="text" autoComplete="off" {...input} {...ids} onChange={(event) => onText(event.target.value)} />}
    </Framed>
  );
}

export function AreaField({ label, hint, fault, className, onText, ...area }: Frame & { onText: (text: string) => void } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "className">) {
  return (
    <Framed label={label} hint={hint} fault={fault} className={className}>
      {(ids) => <textarea rows={3} {...area} {...ids} onChange={(event) => onText(event.target.value)} />}
    </Framed>
  );
}

export type Option<T> = { value: T; label: string; /** Names and codes that are not to be translated. */ own?: boolean };

export function SelectField<T extends string>({ label, hint, value, options, onPick, className }: Frame & { value: T; options: readonly Option<T>[]; onPick: (value: T) => void }) {
  return (
    <Framed label={label} hint={hint} className={className}>
      {(ids) => (
        <select {...ids} value={value} onChange={(event) => onPick(event.target.value as T)}>
          {options.map((option) => (
            <option key={option.value} value={option.value} data-user-content={option.own ? "" : undefined}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Framed>
  );
}

export function Toggle({ label, hint, on, onChange }: { label: string; hint?: ReactNode; on: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="toggle">
      <label>
        <input type="checkbox" role="switch" checked={on} aria-describedby={hint ? id : undefined} onChange={(event) => onChange(event.target.checked)} />
        <span className="track" aria-hidden="true" />
        <span>{label}</span>
      </label>
      {hint ? (
        <p id={id} className="hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** One of a few: real radio buttons, so arrows and screen readers work by themselves. */
export function Choice<T extends string | number>({ label, value, options, onPick, className = "" }: { label: string; value: T; options: readonly { value: T; label: string; art?: ReactNode }[]; onPick: (value: T) => void; className?: string }) {
  const name = useId();
  return (
    <fieldset className={`choice ${className}`}>
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} checked={option.value === value} onChange={() => onPick(option.value)} />
            <span>
              {option.art}
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** "12,5" and "١٢" are numbers too. */
const numberIn = (text: string): number => Number(latinDigits(text).replace(/[,٫]/, "."));

/** A slider with a field for the exact number. The field keeps what is being typed until it makes sense. */
export function SliderField({ label, hint, value, min, max, step = 1, unit, onNumber }: { label: string; hint?: ReactNode; value: number; min: number; max: number; step?: number; unit?: string; onNumber: (value: number) => void }) {
  const id = useId();
  const [typing, setTyping] = useState<string | null>(null);
  const give = (text: string) => {
    const number = numberIn(text);
    if (text.trim() && Number.isFinite(number) && number >= min && number <= max) onNumber(number);
  };
  return (
    <div className="field slider">
      <label htmlFor={id}>{label}</label>
      <div>
        <input id={id} type="range" min={min} max={max} step={step} value={value} aria-describedby={hint ? `${id}-hint` : undefined} onChange={(event) => onNumber(Number(event.target.value))} />
        <input
          type="text"
          inputMode="decimal"
          aria-label={label}
          value={typing ?? String(value)}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            setTyping(event.target.value);
            give(event.target.value);
          }}
          onBlur={() => {
            const number = numberIn(typing ?? "");
            if (typing?.trim() && Number.isFinite(number)) onNumber(Math.min(max, Math.max(min, number)));
            setTyping(null);
          }}
        />
        {unit ? <span>{unit}</span> : null}
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export type Swatch = { value: string; name: string; /** Something else than a plain colour. */ paint?: string };

/** Ready colours, and any other one by picker or by its code. */
export function ColourField({ label, value, swatches, onColour, special }: { label: string; value: string; swatches: readonly Swatch[]; onColour: (value: string) => void; /** A swatch that stands for something else than its colour is chosen. */ special?: string | null }) {
  useLocale();
  const name = useId();
  const [typing, setTyping] = useState<string | null>(null);
  const chosen = special ?? value.toLowerCase();
  const own = !swatches.some((swatch) => swatch.value === chosen);
  return (
    <fieldset className="colour">
      <legend>{label}</legend>
      <div className="swatches">
        {swatches.map((swatch) => (
          <label key={swatch.value} title={t(swatch.name)}>
            <input type="radio" name={name} checked={swatch.value === chosen} aria-label={t(swatch.name)} onChange={() => onColour(swatch.value)} />
            <span style={{ background: swatch.paint ?? swatch.value }} aria-hidden="true" />
          </label>
        ))}
      </div>
      <div className={`own-colour${own ? " chosen" : ""}`}>
        <input type="color" aria-label={t("Choose any colour")} value={fullHex(value)} onChange={(event) => onColour(event.target.value)} />
        <input
          type="text"
          dir="ltr"
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          aria-label={t("{label} as a code", { label: t(label) })}
          value={typing ?? value}
          onChange={(event) => {
            const text = event.target.value;
            setTyping(text);
            // Three digits are only the start of six while somebody is typing.
            if (/^#?[0-9a-f]{6}$/i.test(text.trim())) onColour(fullHex(text));
          }}
          onBlur={() => {
            if (typing !== null && isHex(typing)) onColour(fullHex(typing));
            setTyping(null);
          }}
        />
      </div>
    </fieldset>
  );
}
