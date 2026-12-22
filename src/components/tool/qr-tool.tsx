"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useMemo, useState } from "react";
import type { CountryCode } from "libphonenumber-js";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PhoneField } from "@/components/tool/phone-field";
import { MessageField } from "@/components/tool/message-field";
import { QrPanel } from "@/components/tool/qr-panel";
import { CopyButton } from "@/components/tool/link-output";
import { analyzePhone, isUsablePhone } from "@/lib/phone";
import { buildWaLink, parseWaLink } from "@/lib/whatsapp";
import { rememberCountry, usePreferredCountry } from "@/lib/preferences";
import { draftMessage, type MessageDraft } from "@/lib/templates";
import { useSavedLinks } from "@/lib/links";

export function QrTool() {
  const preferred = usePreferredCountry();
  const [source, setSource] = useState<string>("number");
  const [countryChoice, setCountry] = useState<CountryCode | null>(null);
  const country = countryChoice ?? preferred;
  const [phoneInput, setPhoneInput] = useState("");
  useLocale();
  const [draft, setDraft] = useState<MessageDraft>({ message: "" });
  const message = draftMessage(draft);
  const [pasted, setPasted] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  const links = useSavedLinks();

  const phone = useMemo(() => analyzePhone(phoneInput, country), [phoneInput, country]);
  const pastedLink = pasted.trim();
  const pastedParsed = parseWaLink(pastedLink === "" || /^https?:\/\//i.test(pastedLink) ? pastedLink : `https://${pastedLink}`);
  const saved = links.find((l) => l.id === savedId);

  let value = "";
  let filename = "whatsapp-qr";
  if (source === "number" && isUsablePhone(phone)) {
    value = buildWaLink(phone.digits, message);
    filename = `whatsapp-${phone.digits}`;
  } else if (source === "paste" && pastedParsed?.digits) {
    value = buildWaLink(pastedParsed.digits, pastedParsed.message);
    filename = `whatsapp-${pastedParsed.digits}`;
  } else if (source === "saved" && saved) {
    value = saved.url;
    filename = saved.label;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <Card>
        <CardHeader>
          <CardTitle>What should the code open?</CardTitle>
          <CardDescription>The QR code updates live as you type.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={source} onValueChange={(v) => setSource(String(v))}>
            <TabsList className="w-full">
              <TabsTrigger value="number">Number</TabsTrigger>
              <TabsTrigger value="paste">Paste link</TabsTrigger>
              <TabsTrigger value="saved">Saved</TabsTrigger>
            </TabsList>
            <TabsContent value="number" className="grid gap-5 pt-5">
              <PhoneField
                country={country}
                onCountryChange={(c) => {
                  setCountry(c);
                  rememberCountry(c);
                }}
                value={phoneInput}
                onChange={setPhoneInput}
                result={phone}
              />
              <MessageField value={message} onChange={(message, templateId) => setDraft({ message, templateId })} />
            </TabsContent>
            <TabsContent value="paste" className="grid gap-2 pt-5">
              <Label htmlFor="paste-link">wa.me or api.whatsapp.com link</Label>
              <Input
                id="paste-link"
                dir="ltr"
                placeholder={`https://wa.me/14155552671?text=${encodeURIComponent(t("Hello"))}`}
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                aria-invalid={(pasted.trim() !== "" && !pastedParsed?.digits) || undefined}
              />
              <p className="text-xs text-muted-foreground">
                {pasted.trim() && !pastedParsed?.digits
                  ? "That doesn't look like a WhatsApp click-to-chat link."
                  : "We re-encode the link in the standard wa.me format."}
              </p>
            </TabsContent>
            <TabsContent value="saved" className="grid gap-2 pt-5">
              <Label>Choose a saved link</Label>
              {links.length === 0 ? (
                <p className="text-sm text-muted-foreground">You have no saved links yet.</p>
              ) : (
                <Select value={savedId} onValueChange={(v) => setSavedId(v as string | null)}>
                  <SelectTrigger aria-label={t("Choose a saved link")} className="h-10 w-full">
                    <SelectValue placeholder="Select a link">
                      {() => saved ? <bdi translate="no">{saved.label}</bdi> : "Select a link"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {links.map((l) => (
                      <SelectItem translate="no" key={l.id} value={l.id}>
                        {l.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </TabsContent>
          </Tabs>

          {value && (
            <div className="mt-5 grid gap-2 border-t pt-5">
              <Label>Encoded link</Label>
              <div className="flex items-start gap-2">
                <code dir="ltr" className="min-w-0 flex-1 rounded-md bg-muted px-2.5 py-2 font-mono text-xs break-all">{value}</code>
                <CopyButton text={value} size="icon-sm" label="Copy link" toastMessage="Link copied" />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Design & download</CardTitle>
          <CardDescription>Dark on light with a quiet zone scans best. Test with a phone before printing.</CardDescription>
        </CardHeader>
        <CardContent>
          <QrPanel value={value} filename={filename} />
        </CardContent>
      </Card>
    </div>
  );
}
