"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useMemo } from "react";
import type { CountryCode } from "libphonenumber-js";
import { Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PhoneField } from "@/components/tool/phone-field";
import { MessageField } from "@/components/tool/message-field";
import { CopyButton } from "@/components/tool/link-output";
import { analyzePhone, isUsablePhone } from "@/lib/phone";
import { DEFAULT_CARD, generateCard, type CardConfig } from "@/lib/card";
import { demoField, draftMessage, editDemo, type DemoDraft } from "@/lib/templates";
import { createLocalStore } from "@/lib/storage";
import { downloadText, slugify } from "@/lib/download";
import { rememberCountry, usePreferredCountry } from "@/lib/preferences";
import { isCountryCode } from "@/lib/countries";
import { cn } from "@/lib/utils";

type ToolState = Omit<CardConfig, "digits" | "displayPhone"> & DemoDraft & { phoneInput: string; country: CountryCode | null };
const DEFAULT_STATE: ToolState = { ...DEFAULT_CARD, phoneInput: "", country: null };

const store = createLocalStore<ToolState>("chatlink:card:v1", DEFAULT_STATE, (v) => {
  if (!v || typeof v !== "object") return DEFAULT_STATE;
  const merged = { ...DEFAULT_STATE, ...(v as Partial<ToolState>) };
  if (merged.country && !isCountryCode(merged.country)) merged.country = null;
  return merged;
});

const ACCENTS = ["#1fa855", "#128c7e", "#2563eb", "#7c3aed", "#e11d48", "#ea580c", "#0b141a"];

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input dir="auto" id={id} type={type} value={value} placeholder={placeholder} maxLength={120} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function CardTool() {
  useLocale();
  const raw = store.useValue();
  const state = {
    ...raw,
    name: demoField(raw, DEFAULT_STATE, "name"),
    title: demoField(raw, DEFAULT_STATE, "title"),
    company: demoField(raw, DEFAULT_STATE, "company"),
    buttonText: demoField(raw, DEFAULT_STATE, "buttonText"),
    message: raw.templateId ? draftMessage(raw) : demoField(raw, DEFAULT_STATE, "message"),
  };
  const preferred = usePreferredCountry();
  const country = state.country ?? preferred;
  const set = (patch: Partial<ToolState>) => store.write((prev) => editDemo(prev, patch));
  const phone = useMemo(() => analyzePhone(state.phoneInput, country), [state.phoneInput, country]);
  const ready = isUsablePhone(phone);

  const html = generateCard({
    ...state,
    digits: ready ? phone.digits : "",
    displayPhone: ready ? phone.international : "",
  });
  const filename = `${slugify(state.name || state.company, "contact-card")}.html`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="grid content-start gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Who&apos;s on the card</CardTitle>
            <CardAction>
              <Button variant="ghost" size="sm" onClick={() => store.write(DEFAULT_STATE)}>
                <RotateCcw /> Reset
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Field id="card-name" label="Name" value={state.name} onChange={(name) => set({ name })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="card-title" label="Role" value={state.title} onChange={(title) => set({ title })} placeholder="Owner" />
              <Field id="card-company" label="Business" value={state.company} onChange={(company) => set({ company })} />
            </div>
            <PhoneField
              country={country}
              onCountryChange={(c) => {
                set({ country: c });
                rememberCountry(c);
              }}
              value={state.phoneInput}
              onChange={(phoneInput) => set({ phoneInput })}
              result={phone}
            />
            <MessageField value={state.message} onChange={(message, templateId) => set({ message, templateId })} />
            <Field id="card-cta" label="Button text" value={state.buttonText} onChange={(buttonText) => set({ buttonText })} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Extra details</CardTitle>
            <CardDescription>Optional. Leave blank to hide.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="card-email" type="email" label="Email" value={state.email} onChange={(email) => set({ email })} placeholder={t("hello@example.com")} />
              <Field id="card-web" label="Website" value={state.website} onChange={(website) => set({ website })} placeholder="example.com" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="card-address">Address</Label>
              <Textarea dir="auto" id="card-address" rows={2} maxLength={200} value={state.address} onChange={(e) => set({ address: e.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label>Accent color</Label>
              <div className="flex flex-wrap items-center gap-2">
                {ACCENTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set({ accent: c })}
                    className={cn(
                      "size-7 rounded-full ring-2 ring-offset-2 ring-offset-background",
                      state.accent.toLowerCase() === c ? "ring-ring" : "ring-transparent hover:ring-border",
                    )}
                    style={{ background: c }}
                    aria-label={t(`Accent ${c}`)}
                    aria-pressed={state.accent.toLowerCase() === c}
                  />
                ))}
                <label className="relative ms-1 size-7 overflow-hidden rounded-full ring-1 ring-border" title="Custom color">
                  <input
                    type="color"
                    value={state.accent}
                    onChange={(e) => set({ accent: e.target.value })}
                    className="absolute -inset-2 size-12 cursor-pointer"
                    aria-label="Custom accent color"
                  />
                </label>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="card-dark" className="font-normal">Dark card</Label>
              <Switch id="card-dark" checked={state.theme === "dark"} onCheckedChange={(d) => set({ theme: d ? "dark" : "light" })} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="card-qr" className="font-normal">Include QR code</Label>
              <Switch id="card-qr" checked={state.showQr} onCheckedChange={(showQr) => set({ showQr })} />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid content-start gap-6 lg:sticky lg:top-20">
        <Card>
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>A single self-contained HTML file — host it anywhere or send it as an attachment.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <iframe
              title="Contact card preview"
              srcDoc={html}
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              className="h-[560px] w-full rounded-xl border bg-muted"
            />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => downloadText(html, filename, "text/html")}>
                <Download /> Download .html
              </Button>
              <CopyButton text={html} label="Copy HTML" toastMessage="HTML copied" />
            </div>
            {!ready && <p className="text-xs text-warning">Add a valid number to include the chat button and QR code.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
