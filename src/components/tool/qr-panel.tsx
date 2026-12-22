"use client";

import { plural, t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Copy, Download, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_QR_OPTIONS,
  contrastRatio,
  createMatrix,
  modulesPath,
  toPngBlob,
  toSvgString,
  type ErrorLevel,
  type QrOptions,
} from "@/lib/qr";
import { copyText, downloadBlob, downloadText, slugify } from "@/lib/download";
import { cn } from "@/lib/utils";

const PNG_SIZES = [256, 512, 1024, 2048] as const;
const LEVELS: { value: ErrorLevel; label: string }[] = [
  { value: "L", label: "Low (7%)" },
  { value: "M", label: "Medium (15%)" },
  { value: "Q", label: "Quartile (25%)" },
  { value: "H", label: "High (30%)" },
];
const SWATCHES = ["#0b141a", "#1fa855", "#075e54", "#1d4ed8", "#7c3aed", "#b91c1c"];

export function QrPreview({ value, options, className }: { value: string; options: QrOptions; className?: string }) {
  useLocale();
  const matrix = useMemo(() => createMatrix(value, options.errorCorrection), [value, options.errorCorrection]);
  if (!matrix) {
    return (
      <div
        className={cn(
          "grid aspect-square w-full place-items-center rounded-xl border border-dashed bg-muted/40 p-6 text-center text-sm text-muted-foreground",
          className,
        )}
      >
        <div className="grid justify-items-center gap-2">
          <QrCode className="size-8 opacity-50" aria-hidden="true" />
          {value ? "Content is too long for a QR code. Shorten the message." : "Enter a valid number to see the QR code."}
        </div>
      </div>
    );
  }
  const total = matrix.size + options.margin * 2;
  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label={t("QR code for the WhatsApp link")}
      shapeRendering={options.rounded ? "geometricPrecision" : "crispEdges"}
      className={cn("aspect-square w-full rounded-xl shadow-sm ring-1 ring-black/5", className)}
    >
      <rect width={total} height={total} fill={options.background} />
      <path d={modulesPath(matrix, options.margin, options.rounded)} fill={options.foreground} />
    </svg>
  );
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="relative size-8 shrink-0 overflow-hidden rounded-md ring-1 ring-border">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute -inset-2 size-12 cursor-pointer border-0 p-0"
          aria-label={t(`${label} color`)}
        />
      </span>
      <span className="grid leading-tight">
        <span>{label}</span>
        <span dir="ltr" className="font-mono text-xs uppercase text-muted-foreground">{value}</span>
      </span>
    </label>
  );
}

export function QrPanel({
  value,
  filename = "whatsapp-qr",
  compact = false,
  options: controlled,
  onOptionsChange,
}: {
  value: string;
  filename?: string;
  compact?: boolean;
  options?: QrOptions;
  onOptionsChange?: (o: QrOptions) => void;
}) {
  useLocale();
  const [local, setLocal] = useState<QrOptions>(DEFAULT_QR_OPTIONS);
  const options = controlled ?? local;
  const setOptions = (patch: Partial<QrOptions>) => {
    const next = { ...options, ...patch };
    if (onOptionsChange) onOptionsChange(next);
    else setLocal(next);
  };
  const [pngSize, setPngSize] = useState<number>(1024);
  const ratio = contrastRatio(options.foreground, options.background);
  const lowContrast = ratio < 3;
  const inverted = contrastRatio(options.foreground, "#000000") > contrastRatio(options.background, "#000000");
  const disabled = !value || !createMatrix(value, options.errorCorrection);
  const name = slugify(filename, "whatsapp-qr");

  const downloadPng = async () => {
    const blob = await toPngBlob(value, options, pngSize).catch(() => null);
    if (!blob) return toast.error(t("Could not create the PNG."));
    downloadBlob(blob, `${name}-${pngSize}.png`);
  };
  const downloadSvg = () => {
    const svg = toSvgString(value, options, 1024);
    if (!svg) return;
    downloadText(svg, `${name}.svg`, "image/svg+xml");
  };
  const copySvg = async () => {
    const svg = toSvgString(value, options, 512);
    if (svg && (await copyText(svg))) toast.success(t("SVG code copied"));
    else toast.error(t("Copy failed — select the text and copy it manually."));
  };

  return (
    <div className={cn("grid gap-5", !compact && "md:grid-cols-[minmax(0,320px)_1fr] md:items-start")}>
      <div className="grid gap-3">
        <QrPreview value={value} options={options} className={compact ? "mx-auto max-w-56" : undefined} />
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={downloadPng} disabled={disabled}>
            <Download /> PNG
          </Button>
          <Button variant="outline" onClick={downloadSvg} disabled={disabled}>
            <Download /> SVG
          </Button>
        </div>
        {!compact && (
          <Button variant="ghost" size="sm" onClick={copySvg} disabled={disabled}>
            <Copy /> Copy SVG code
          </Button>
        )}
      </div>

      <div className="grid content-start gap-5">
        <div className="grid gap-2">
          <Label>Colors</Label>
          <div className="flex flex-wrap items-center gap-4">
            <ColorInput label="Foreground" value={options.foreground} onChange={(foreground) => setOptions({ foreground })} />
            <ColorInput label="Background" value={options.background} onChange={(background) => setOptions({ background })} />
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preset foreground colors">
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setOptions({ foreground: c, background: "#ffffff" })}
                className={cn(
                  "size-6 rounded-full ring-2 ring-offset-2 ring-offset-background transition",
                  options.foreground === c ? "ring-ring" : "ring-transparent hover:ring-border",
                )}
                style={{ background: c }}
                aria-label={t(`Use ${c}`)}
              />
            ))}
          </div>
          {(lowContrast || inverted) && (
            <p className="flex items-start gap-1.5 text-xs text-warning">
              <AlertTriangle className="mt-px size-3.5 shrink-0" />
              {lowContrast
                ? "Low contrast — some phones may not scan this code."
                : "Light-on-dark codes don't scan on every phone. Dark on light is safest."}
            </p>
          )}
        </div>

        {!compact && (
          <>
            <div className="grid gap-2">
              <Label>Error correction</Label>
              <Select value={options.errorCorrection} onValueChange={(v) => v && setOptions({ errorCorrection: v as ErrorLevel })}>
                <SelectTrigger aria-label={t("Error correction")} className="h-10 w-full">
                  <SelectValue>{(v: ErrorLevel) => LEVELS.find((l) => l.value === v)?.label}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {LEVELS.map((l) => (
                    <SelectItem key={l.value} value={l.value}>
                      {l.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Higher levels survive damage and dirt, but make the code denser.</p>
            </div>

            <div className="grid gap-3">
              <div className="flex justify-between">
                <Label>Quiet zone</Label>
                <span className="text-xs tabular-nums text-muted-foreground">{plural(options.margin, "{count} module", "{count} modules")}</span>
              </div>
              <Slider
                min={0}
                max={8}
                step={1}
                value={options.margin}
                onValueChange={(v) => setOptions({ margin: v as number })}
                aria-label="Quiet zone"
              />
            </div>

            <div className="grid gap-2">
              <Label>PNG size</Label>
              <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="PNG size">
                {PNG_SIZES.map((s) => (
                  <Button
                    key={s}
                    type="button"
                    size="sm"
                    variant={pngSize === s ? "default" : "outline"}
                    role="radio"
                    aria-checked={pngSize === s}
                    onClick={() => setPngSize(s)}
                  >
                    {s}px
                  </Button>
                ))}
              </div>
            </div>
          </>
        )}

        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="qr-rounded" className="font-normal">
            Rounded dots
          </Label>
          <Switch id="qr-rounded" checked={!!options.rounded} onCheckedChange={(rounded) => setOptions({ rounded })} />
        </div>
      </div>
    </div>
  );
}
