"use client";

import { plural, t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useMemo, useRef, useState } from "react";
import type { CountryCode } from "libphonenumber-js";
import { toast } from "sonner";
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Download,
  FileUp,
  QrCode,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CountryPicker, Flag } from "@/components/tool/country-picker";
import { CopyButton } from "@/components/tool/link-output";
import { TemplatePicker } from "@/components/tool/message-field";
import { draftMessage, type MessageDraft } from "@/lib/templates";
import { sampleCsv, describeCsvError, guessColumns, parseCsv, toCsv, type ColumnKey } from "@/lib/csv";
import { analyzePhone, isUsablePhone, type PhoneStatus } from "@/lib/phone";
import { buildWaLink } from "@/lib/whatsapp";
import { isCountryCode } from "@/lib/countries";
import { addLinks } from "@/lib/links";
import { rememberCountry, usePreferredCountry } from "@/lib/preferences";
import { downloadBlob, downloadText, slugify } from "@/lib/download";
import { DEFAULT_QR_OPTIONS, toPngBlob } from "@/lib/qr";

const MAX_ROWS = 5000;
const PAGE = 100;
const NONE = "__none";

const FIELD_LABELS: Record<ColumnKey, string> = {
  phone: "Phone column",
  country: "Country column (ISO code)",
  message: "Message column",
  label: "Name column",
};

type Row = {
  index: number;
  label: string;
  input: string;
  country: CountryCode;
  status: PhoneStatus;
  note: string;
  international: string;
  e164: string;
  digits: string;
  message: string;
  url: string;
};

function varKey(header: string) {
  return header.trim().toLowerCase().replace(/\s+/g, "_");
}

export function BulkTool() {
  const lang = useLocale();
  const preferred = usePreferredCountry();
  const [countryChoice, setCountry] = useState<CountryCode | null>(null);
  const defaultCountry = countryChoice ?? preferred;
  // null represents a live sample. Editing even one character turns it into user data.
  const [rawCsv, setCsvText] = useState<string | null>("");
  const csvText = rawCsv ?? sampleCsv();
  const [fileName, setFileName] = useState<string | null>(null);
  const [mappingOverride, setMapping] = useState<Partial<Record<ColumnKey, string>> | null>(null);
  const [draft, setDraft] = useState<MessageDraft>({ message: "" });
  const defaultMessage = draftMessage(draft);
  const [visible, setVisible] = useState(PAGE);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => (csvText.trim() ? parseCsv(csvText) : null), [csvText]);
  const mapping = mappingOverride ?? (parsed ? guessColumns(parsed.headers) : {});
  const tooMany = (parsed?.rows.length ?? 0) > MAX_ROWS;

  const rows: Row[] = useMemo(() => {
    if (!parsed || !mapping.phone) return [];
    return parsed.rows.slice(0, MAX_ROWS).map((r, i) => {
      const rawCountry = mapping.country ? r[mapping.country]?.trim().toUpperCase() : "";
      const country = (rawCountry && isCountryCode(rawCountry) ? rawCountry : defaultCountry) as CountryCode;
      const input = (r[mapping.phone!] ?? "").trim();
      const result = analyzePhone(input, country);
      const vars: Record<string, string> = {};
      for (const [k, v] of Object.entries(r)) vars[varKey(k)] = v ?? "";
      const rowMessage = mapping.message ? (r[mapping.message] ?? "").trim() : "";
      const template = rowMessage || defaultMessage;
      const message = template.replace(/\{([^{}\n]+)\}/g, (whole, key: string) => {
        // Own columns only: {constructor} used to find a built-in function and crash the page.
        const k = varKey(key);
        const v: unknown = Object.hasOwn(vars, k) ? vars[k] : undefined;
        return typeof v === "string" && v.trim() ? v.trim() : whole;
      });
      const ok = isUsablePhone(result);
      return {
        index: i + 1,
        label: mapping.label ? (r[mapping.label] ?? "").trim() : "",
        input,
        country: result.country ?? country,
        status: result.status,
        note: result.status === "empty" ? "Missing number" : result.message,
        international: result.international,
        e164: result.e164,
        digits: result.digits,
        message,
        url: ok ? buildWaLink(result.digits, message) : "",
      };
    });
  }, [parsed, mapping.phone, mapping.country, mapping.message, mapping.label, defaultCountry, defaultMessage]);

  const counts = rows.reduce(
    (acc, r) => {
      if (r.status === "valid") acc.valid++;
      else if (r.status === "possible") acc.possible++;
      else acc.invalid++;
      return acc;
    },
    { valid: 0, possible: 0, invalid: 0 },
  );
  const usable = rows.filter((r) => r.url);

  const loadText = (text: string, name: string | null, sample = false) => {
    // Keep a manual column choice while the header row stays the same (fixing a typo in a row must not reset it).
    const header = (t: string) => t.split(/\r?\n/, 1)[0];
    if (header(text) !== header(csvText)) setMapping(null);
    setCsvText(sample ? null : text);
    setFileName(name);
    setVisible(PAGE);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t("That file is over 5 MB. Split it into smaller files."));
      return;
    }
    try {
      loadText(await file.text(), file.name);
    } catch {
      toast.error(t("Could not read this file."));
    }
  };

  const exportCsv = () => {
    const csv = toCsv(
      ["row", "name", "input", "country", "e164", "status", "message", "whatsapp_link"],
      rows.map((r) => [r.index, r.label, r.input, r.country, r.e164, r.status, r.message, r.url]),
    );
    downloadText(csv, `${slugify(fileName?.replace(/\.csv$/i, "") ?? "", "whatsapp")}-links.csv`, "text/csv");
  };

  const saveAll = () => {
    const added = addLinks(
      usable.map((r) => ({
        label: r.label || r.international,
        country: r.country,
        phoneInput: r.international,
        digits: r.digits,
        message: r.message,
        url: r.url,
      })),
    );
    if (added === 0) toast.error(t("My links is full (500 links). Delete some links first."));
    else if (added < usable.length) toast.warning(t("Saved {added} of {total} links. My links holds 500 links at most.", { added, total: usable.length }));
    else toast.success(plural(added, "{count} link saved to My links", "{count} links saved to My links"));
  };

  const downloadQr = async (r: Row) => {
    const blob = await toPngBlob(r.url, DEFAULT_QR_OPTIONS, 1024).catch(() => null);
    if (!blob) {
      toast.error(t("This link is too long for a QR code. Shorten the message."));
      return;
    }
    downloadBlob(blob, `${slugify(r.label || "", r.digits || "chatlink")}-qr.png`);
  };

  const setField = (key: ColumnKey, value: string | null) => {
    setMapping({ ...mapping, [key]: !value || value === NONE ? undefined : value });
  };

  return (
    <div className="grid gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>1. Add your CSV</CardTitle>
            <CardDescription>
              One contact per row with a phone column. Optional: name, country (ISO code like US, GB) and message.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div
              className="grid place-items-center gap-2 rounded-xl border-2 border-dashed bg-muted/30 px-4 py-6 text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                onFile(e.dataTransfer.files?.[0]);
              }}
            >
              <FileUp className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm">
                Drop a .csv file here or{" "}
                <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => fileRef.current?.click()}>
                  browse
                </button>
              </p>
              {fileName && <p className="text-xs text-muted-foreground">Loaded: <bdi translate="no">{fileName}</bdi></p>}
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv,text/plain"
                className="sr-only"
                onChange={(e) => {
                  onFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
                aria-label="Upload CSV file"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="csv-paste">…or paste CSV</Label>
              <Textarea
                id="csv-paste"
                rows={5}
                className="max-h-48 font-mono text-xs"
                dir="ltr"
                translate="no"
                placeholder={`name,phone,country,message\n${t("Store")},+1 415 555 2671,US,${t("Hello!")}`}
                value={csvText}
                onChange={(e) => loadText(e.target.value, null)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => loadText(sampleCsv(), "sample.csv", true)}>
                <Sparkles /> Try sample data
              </Button>
              <Button variant="ghost" size="sm" onClick={() => downloadText("﻿" + sampleCsv(), "chatlink-sample.csv", "text/csv")}>
                <Download /> Download template
              </Button>
            </div>
            {parsed?.errors.length ? (
              <p className="text-xs text-warning">{parsed.errors.map(describeCsvError).join(" · ")}</p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Map columns & message</CardTitle>
            <CardDescription>Columns are detected automatically. Adjust if needed.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label>Default country (for numbers without +code)</Label>
              <CountryPicker
                value={defaultCountry}
                onChange={(c) => {
                  setCountry(c);
                  rememberCountry(c);
                }}
                className="w-fit"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(FIELD_LABELS) as ColumnKey[]).map((key) => (
                <div key={key} className="grid gap-1.5">
                  <Label className="text-xs">
                    {FIELD_LABELS[key]}
                    {key === "phone" && <span className="text-destructive"> *</span>}
                  </Label>
                  <Select
                    value={mapping[key] ?? NONE}
                    onValueChange={(v) => setField(key, v as string | null)}
                    disabled={!parsed}
                  >
                    <SelectTrigger aria-label={t(FIELD_LABELS[key])} className="h-9 w-full">
                      <SelectValue>{(v: string) => (v === NONE ? "— None —" : <bdi translate="no">{v}</bdi>)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {key !== "phone" && <SelectItem value={NONE}>— None —</SelectItem>}
                      {(parsed?.headers ?? []).filter(Boolean).map((h) => (
                        <SelectItem translate="no" key={h} value={h}>
                          {h}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            <div className="grid gap-2">
              <div className="flex items-end justify-between gap-2">
                <Label htmlFor="bulk-message">Default message</Label>
                <TemplatePicker onPick={(message, templateId) => setDraft({ message, templateId })} />
              </div>
              <Textarea
                id="bulk-message"
                rows={3}
                value={defaultMessage}
                dir="auto"
                onChange={(e) => setDraft({ message: e.target.value })}
                placeholder={t("Hi {name}! Thanks for visiting.")}
              />
              <p className="text-xs text-muted-foreground">
                {t("Use {column_name} to insert a column value. This message applies only to rows without their own message.")}
                {parsed?.headers.length ? (
                  <>
                    <span className="mt-2 block font-medium">{t("Available fields")}</span>
                    {parsed.headers.filter(Boolean).map((h) => (
                      <code dir="auto" key={h} className="mx-0.5 inline-block max-w-full rounded bg-muted px-1 [overflow-wrap:anywhere]">{`{${varKey(h)}}`}</code>
                    ))}
                  </>
                ) : null}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>3. Your links</CardTitle>
          <CardDescription>
            Format checks use international numbering rules. They can&apos;t tell whether a number has WhatsApp.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {!parsed ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Add a CSV to generate links.</p>
          ) : !mapping.phone ? (
            <p className="py-6 text-center text-sm text-warning">Choose which column holds the phone numbers.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="gap-1">
                  <CheckCircle2 className="text-primary" /> {t("{count} valid", { count: counts.valid.toLocaleString(lang) })}
                </Badge>
                <Badge variant="secondary" className="gap-1">
                  <AlertTriangle className="text-warning" /> {t("{count} to check", { count: counts.possible.toLocaleString(lang) })}
                </Badge>
                <Badge variant="secondary" className="gap-1">
                  <XCircle className="text-destructive" /> {t("{count} invalid", { count: counts.invalid.toLocaleString(lang) })}
                </Badge>
                {tooMany && (
                  <span className="text-xs text-warning">{t("Only the first {count} rows are processed.", { count: MAX_ROWS.toLocaleString(lang) })}</span>
                )}
                <div className="ms-auto flex flex-wrap gap-2">
                  <CopyButton
                    text={usable.map((r) => r.url).join("\n")}
                    label="Copy all links"
                    size="sm"
                    toastMessage={plural(usable.length, "{count} link copied", "{count} links copied")}
                  />
                  <Button size="sm" variant="outline" onClick={saveAll} disabled={usable.length === 0}>
                    <BookmarkPlus /> Save to My links
                  </Button>
                  <Button size="sm" onClick={exportCsv} disabled={rows.length === 0}>
                    <Download /> Export CSV
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Number</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="min-w-64">Link</TableHead>
                      <TableHead className="text-end">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.slice(0, visible).map((r) => (
                      <TableRow key={r.index}>
                        <TableCell className="text-muted-foreground tabular-nums">{r.index}</TableCell>
                        <TableCell translate="no" dir="auto" className="max-w-40 truncate">{r.label || "—"}</TableCell>
                        <TableCell>
                          <span className="flex items-center gap-2 tabular-nums">
                            <Flag code={r.country} />
                            <bdi translate="no" dir="ltr">{r.international || r.input || "—"}</bdi>
                          </span>
                        </TableCell>
                        <TableCell>
                          {r.status === "valid" ? (
                            <Badge className="bg-primary/15 text-primary">Valid</Badge>
                          ) : r.status === "possible" ? (
                            <Badge className="bg-warning/15 text-warning" title={t(r.note)}>Check</Badge>
                          ) : (
                            <Badge variant="destructive" title={t(r.note)}>Invalid</Badge>
                          )}
                        </TableCell>
                        <TableCell className="max-w-80">
                          {r.url ? (
                            <span translate="no" dir="ltr" className="block truncate font-mono text-xs" title={r.url}>{r.url}</span>
                          ) : (
                            <span className="text-xs text-muted-foreground">{t(r.note)}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <CopyButton text={r.url} size="icon-sm" variant="ghost" label={t("Copy link for row {row}", { row: r.index })} />
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              disabled={!r.url}
                              onClick={() => downloadQr(r)}
                              aria-label={t("Download QR code for row {row}", { row: r.index })}
                            >
                              <QrCode />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {rows.length > visible && (
                <Button variant="outline" className="mx-auto" onClick={() => setVisible((v) => v + PAGE * 5)}>
                  {t("Show more ({count} remaining)", { count: rows.length - visible })}
                </Button>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
