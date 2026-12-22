"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useMemo, useState } from "react";
import type { CountryCode } from "libphonenumber-js";
import { Download, Monitor, Moon, RefreshCw, RotateCcw, Smartphone, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PhoneField } from "@/components/tool/phone-field";
import { MessageField } from "@/components/tool/message-field";
import { CopyButton } from "@/components/tool/link-output";
import { analyzePhone, isUsablePhone } from "@/lib/phone";
import { DEFAULT_BUTTON, generateEmbed, previewDocument, type ButtonConfig, type ButtonSize } from "@/lib/embed";
import { demoField, draftMessage, editDemo, type DemoDraft } from "@/lib/templates";
import { createLocalStore } from "@/lib/storage";
import { downloadText } from "@/lib/download";
import { usePreferredCountry, rememberCountry } from "@/lib/preferences";
import { isCountryCode } from "@/lib/countries";
import { cn } from "@/lib/utils";

type ToolState = Omit<ButtonConfig, "digits"> & DemoDraft & { phoneInput: string; country: CountryCode | null };

const DEFAULT_STATE: ToolState = { ...DEFAULT_BUTTON, phoneInput: "", country: null };

const store = createLocalStore<ToolState>("chatlink:button:v1", DEFAULT_STATE, (v) => {
  if (!v || typeof v !== "object") return DEFAULT_STATE;
  const merged = { ...DEFAULT_STATE, ...(v as Partial<ToolState>) };
  if (merged.country && !isCountryCode(merged.country)) merged.country = null;
  return merged;
});

const COLORS = ["#1fa855", "#128c7e", "#0b141a", "#2563eb", "#7c3aed", "#e11d48", "#f59e0b"];
const SIZES: { value: ButtonSize; label: string }[] = [
  { value: "sm", label: "Small" },
  { value: "md", label: "Medium" },
  { value: "lg", label: "Large" },
];

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label={t(label)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md px-2 py-1.5 text-sm transition",
            value === o.value ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ButtonTool() {
  const lang = useLocale();
  const raw = store.useValue();
  const state = {
    ...raw,
    label: demoField(raw, DEFAULT_STATE, "label"),
    agentName: demoField(raw, DEFAULT_STATE, "agentName"),
    welcomeText: demoField(raw, DEFAULT_STATE, "welcomeText"),
    message: raw.templateId ? draftMessage(raw) : demoField(raw, DEFAULT_STATE, "message"),
  };
  const preferred = usePreferredCountry();
  const country = state.country ?? preferred;
  const set = (patch: Partial<ToolState>) => store.write((prev) => editDemo(prev, patch));

  const phone = useMemo(() => analyzePhone(state.phoneInput, country), [state.phoneInput, country]);
  const ready = isUsablePhone(phone);
  const config: ButtonConfig = { ...state, digits: ready ? phone.digits : "" };
  const embed = generateEmbed(config);

  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [darkSite, setDarkSite] = useState(false);
  const [replay, setReplay] = useState(0);
  const preview = previewDocument(
    generateEmbed({ ...config, welcomeDelay: 0.4, rememberDismiss: false }).full,
    darkSite,
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <div className="grid content-start gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Number & message</CardTitle>
            <CardDescription>Where the button sends visitors.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Button style</CardTitle>
            <CardAction>
              <Button variant="ghost" size="sm" onClick={() => store.write({ ...DEFAULT_STATE, phoneInput: state.phoneInput, country: state.country })}>
                <RotateCcw /> Reset style
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid gap-2">
              <Label>Color</Label>
              <div className="flex flex-wrap items-center gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => set({ color: c })}
                    className={cn(
                      "size-8 rounded-full ring-2 ring-offset-2 ring-offset-background transition",
                      state.color.toLowerCase() === c ? "ring-ring" : "ring-transparent hover:ring-border",
                    )}
                    style={{ background: c }}
                    aria-label={t(`Color ${c}`)}
                    aria-pressed={state.color.toLowerCase() === c}
                  />
                ))}
                <label className="relative ms-1 size-8 overflow-hidden rounded-full ring-1 ring-border" title="Custom color">
                  <input
                    type="color"
                    value={state.color}
                    onChange={(e) => set({ color: e.target.value })}
                    className="absolute -inset-2 size-12 cursor-pointer"
                    aria-label="Custom color"
                  />
                </label>
                <span dir="ltr" className="font-mono text-xs uppercase text-muted-foreground">{state.color}</span>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Position</Label>
                <Segmented
                  label="Position"
                  value={state.position}
                  onChange={(position) => set({ position })}
                  options={[
                    { value: "left", label: "Bottom left" },
                    { value: "right", label: "Bottom right" },
                  ]}
                />
              </div>
              <div className="grid gap-2">
                <Label>Size</Label>
                <Segmented label="Size" value={state.size} onChange={(size) => set({ size })} options={SIZES} />
              </div>
            </div>
            <div className="grid gap-3">
              <div className="flex justify-between">
                <Label>Distance from edge</Label>
                <span dir="ltr" className="text-xs tabular-nums text-muted-foreground">{state.offset.toLocaleString(lang)}px</span>
              </div>
              <Slider
                min={8}
                max={64}
                step={2}
                value={state.offset}
                onValueChange={(v) => set({ offset: v as number })}
                aria-label="Distance from edge"
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="show-label">Show text label</Label>
                <Switch id="show-label" checked={state.showLabel} onCheckedChange={(showLabel) => set({ showLabel })} />
              </div>
              <Input
                aria-label="Button label (also used as accessible name)"
                dir="auto"
                value={state.label}
                maxLength={40}
                onChange={(e) => set({ label: e.target.value })}
                placeholder="Chat with us"
              />
              <p className="text-xs text-muted-foreground">Also used as the button&apos;s accessible name for screen readers.</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Welcome bubble</CardTitle>
            <CardAction>
              <Switch
                checked={state.welcomeEnabled}
                onCheckedChange={(welcomeEnabled) => set({ welcomeEnabled })}
                aria-label="Show welcome bubble"
              />
            </CardAction>
          </CardHeader>
          {state.welcomeEnabled && (
            <CardContent className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="agent-name">Title</Label>
                <Input dir="auto" id="agent-name" value={state.agentName} maxLength={40} onChange={(e) => set({ agentName: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="welcome-text">Welcome text</Label>
                <Textarea
                  id="welcome-text"
                  rows={3}
                  maxLength={240}
                  dir="auto"
                  value={state.welcomeText}
                  onChange={(e) => set({ welcomeText: e.target.value })}
                />
              </div>
              <div className="grid gap-3">
                <div className="flex justify-between">
                  <Label>Show after</Label>
                  <span className="text-xs tabular-nums text-muted-foreground">{new Intl.NumberFormat(lang, { style: "unit", unit: "second", unitDisplay: "narrow" }).format(state.welcomeDelay)}</span>
                </div>
                <Slider
                  min={0}
                  max={30}
                  step={1}
                  value={state.welcomeDelay}
                  onValueChange={(v) => set({ welcomeDelay: v as number })}
                  aria-label="Delay before showing welcome bubble, seconds"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="remember" className="font-normal">
                  Don&apos;t show again after closing (per visit)
                </Label>
                <Switch id="remember" checked={state.rememberDismiss} onCheckedChange={(rememberDismiss) => set({ rememberDismiss })} />
              </div>
            </CardContent>
          )}
        </Card>
      </div>

      <div className="grid content-start gap-6 lg:sticky lg:top-20">
        <Card>
          <CardHeader>
            <CardTitle>Live preview</CardTitle>
            <CardAction className="flex gap-1">
              <Button
                variant={device === "desktop" ? "secondary" : "ghost"}
                size="icon-sm"
                onClick={() => setDevice("desktop")}
                aria-label="Desktop preview"
                aria-pressed={device === "desktop"}
              >
                <Monitor />
              </Button>
              <Button
                variant={device === "mobile" ? "secondary" : "ghost"}
                size="icon-sm"
                onClick={() => setDevice("mobile")}
                aria-label="Mobile preview"
                aria-pressed={device === "mobile"}
              >
                <Smartphone />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => setDarkSite((d) => !d)} aria-label="Toggle preview site background">
                {darkSite ? <Sun /> : <Moon />}
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={() => setReplay((r) => r + 1)} aria-label="Replay animation">
                <RefreshCw />
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="flex justify-center rounded-xl bg-muted/60 p-3">
              <iframe
                key={replay}
                title="Website button preview"
                srcDoc={preview}
                sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
                className={cn(
                  "h-[420px] rounded-lg border bg-background shadow-sm transition-[width]",
                  device === "mobile" ? "w-[360px] max-w-full" : "w-full",
                )}
              />
            </div>
            {!ready && (
              <p className="mt-3 text-xs text-warning">Add a valid phone number — the button link is incomplete until then.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Embed code</CardTitle>
            <CardDescription>
              Paste the snippet just before <code dir="ltr" className="rounded bg-muted px-1">&lt;/body&gt;</code> on every page. No
              external scripts, cookies or tracking.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="full">
              <TabsList className="w-full">
                <TabsTrigger value="full">Snippet</TabsTrigger>
                <TabsTrigger value="html">HTML</TabsTrigger>
                <TabsTrigger value="css">CSS</TabsTrigger>
                <TabsTrigger value="js" disabled={!embed.js}>JS</TabsTrigger>
              </TabsList>
              {(
                [
                  ["full", embed.full],
                  ["html", embed.html],
                  ["css", embed.css],
                  ["js", embed.js],
                ] as const
              ).map(([key, code]) => (
                <TabsContent key={key} value={key} className="pt-3">
                  <pre dir="ltr" className="max-h-72 overflow-auto rounded-lg bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-100">
                    <code>{code || `// ${t("Not needed — no welcome bubble")}`}</code>
                  </pre>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <CopyButton text={code} label="Copy code" variant="default" toastMessage="Code copied" disabled={!ready} />
                    {key === "full" && (
                      <Button
                        variant="outline"
                        disabled={!ready}
                        onClick={() => downloadText(previewDocument(embed.full, false), "whatsapp-button-demo.html", "text/html")}
                      >
                        <Download /> Download demo page
                      </Button>
                    )}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
            <ul className="mt-4 grid gap-1 text-xs text-muted-foreground">
              <li>
                <strong className="text-foreground">WordPress:</strong> add it with a “Custom HTML” block in your footer, or a header/footer code plugin.
              </li>
              <li>
                <strong className="text-foreground">Shopify:</strong> Online Store → Themes → Edit code → theme.liquid, before{" "}
                <code dir="ltr">&lt;/body&gt;</code>.
              </li>
              <li>
                <strong className="text-foreground">Wix / Squarespace:</strong> use “Custom code” / “Code injection” in the footer.
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
