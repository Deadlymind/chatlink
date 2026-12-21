"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { CountryCode } from "libphonenumber-js";
import { toast } from "sonner";
import { Bookmark, BookmarkCheck, Eraser, QrCode, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PhoneField } from "@/components/tool/phone-field";
import { MessageField } from "@/components/tool/message-field";
import { ChatMockup } from "@/components/tool/chat-mockup";
import { LinkOutput } from "@/components/tool/link-output";
import { QrPanel } from "@/components/tool/qr-panel";
import { RecentLinks } from "@/components/tool/recent-links";
import { analyzePhone, isUsablePhone } from "@/lib/phone";
import { buildWaLink } from "@/lib/whatsapp";
import { saveLink, type SavedLink } from "@/lib/links";
import { rememberCountry, usePreferredCountry, useQueryParam } from "@/lib/preferences";
import { getLink } from "@/lib/links";
import { draftMessage, TEMPLATES } from "@/lib/templates";

type Draft = {
  editingId: string | null;
  templateId?: string;
  country: CountryCode | null;
  phone: string;
  message: string;
  label: string;
};

const EMPTY_DRAFT: Draft = { editingId: null, country: null, phone: "", message: "", label: "" };

function draftFromLink(link: SavedLink): Draft {
  return {
    editingId: link.id,
    country: link.country,
    phone: link.phoneInput || link.digits,
    message: link.message,
    label: link.label,
  };
}

/** Reads ?edit= / ?template= once after hydration, then hands an initial draft to the form. */
export function LinkGenerator() {
  const editId = useQueryParam("edit");
  const templateId = useQueryParam("template");
  const [loaded, setLoaded] = useState<{ key: string; draft: Draft } | null>(null);

  let initial: { key: string; draft: Draft } = { key: "new", draft: EMPTY_DRAFT };
  if (loaded) {
    initial = loaded;
  } else if (editId) {
    const link = getLink(editId);
    if (link) initial = { key: `edit-${editId}`, draft: draftFromLink(link) };
  } else if (templateId) {
    const tpl = TEMPLATES.find((t) => t.id === templateId);
    if (tpl) initial = { key: `tpl-${templateId}`, draft: { ...EMPTY_DRAFT, message: tpl.body, templateId: tpl.id } };
  }

  return (
    <GeneratorForm
      key={initial.key}
      initial={initial.draft}
      onLoad={(link) => {
        setLoaded({ key: `load-${link.id}-${Date.now()}`, draft: draftFromLink(link) });
        document.getElementById("generator")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
      onReset={() => setLoaded({ key: `reset-${Date.now()}`, draft: EMPTY_DRAFT })}
    />
  );
}

function GeneratorForm({
  initial,
  onLoad,
  onReset,
}: {
  initial: Draft;
  onLoad: (link: SavedLink) => void;
  onReset: () => void;
}) {
  const preferred = usePreferredCountry();
  useLocale();
  const [source, setDraft] = useState<Draft>(initial);
  const draft = { ...source, message: draftMessage(source) };
  const country = draft.country ?? preferred;
  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const phone = useMemo(() => analyzePhone(draft.phone, country), [draft.phone, country]);
  const ready = isUsablePhone(phone);
  const url = ready ? buildWaLink(phone.digits, draft.message) : "";
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const isSaved = ready && savedSnapshot === `${url}|${draft.label}`;

  const handleSave = () => {
    if (!ready) return;
    const saved = saveLink(
      {
        label: draft.label.trim() || phone.international,
        country: phone.country ?? country,
        phoneInput: draft.phone,
        digits: phone.digits,
        message: draft.message,
        url,
      },
      draft.editingId ?? undefined,
    );
    if (!saved) {
      toast.error(t("My links is full (500 links). Delete some links first."));
      return;
    }
    update({ editingId: saved.id });
    setSavedSnapshot(`${url}|${draft.label}`);
    toast.success(t(draft.editingId ? "Link updated" : "Link saved on this device"));
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl">
            {draft.editingId ? "Edit saved link" : "Create your WhatsApp link"}
          </CardTitle>
          <CardDescription>Works with any WhatsApp or WhatsApp Business number. No sign-up needed.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <PhoneField
            country={country}
            onCountryChange={(c) => {
              update({ country: c });
              rememberCountry(c);
            }}
            value={draft.phone}
            onChange={(v) => update({ phone: v })}
            result={phone}
          />
          <MessageField value={draft.message} onChange={(message, templateId) => update({ message, templateId })} />
          <div className="grid gap-2">
            <Label htmlFor="link-label">Name (for your saved links)</Label>
            <Input
              id="link-label"
              dir="auto"
              placeholder="e.g. Instagram bio, Store counter, Support"
              value={draft.label}
              onChange={(e) => update({ label: e.target.value })}
            />
          </div>

          <div className="grid gap-3 border-t pt-5">
            <LinkOutput url={url} ready={ready} />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={handleSave} disabled={!ready || isSaved}>
                {isSaved ? <BookmarkCheck /> : <Bookmark />}
                {isSaved ? "Saved" : draft.editingId ? "Save changes" : "Save link"}
              </Button>
              {draft.editingId && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    update({ editingId: null });
                    setSavedSnapshot(null);
                  }}
                >
                  <RotateCcw /> Save as new
                </Button>
              )}
              <Button variant="ghost" onClick={onReset} className="ms-auto">
                <Eraser /> Clear
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 content-start gap-6">
        <Tabs defaultValue="preview">
          <TabsList className="w-full">
            <TabsTrigger value="preview">Chat preview</TabsTrigger>
            <TabsTrigger value="qr">
              <QrCode /> QR code
            </TabsTrigger>
          </TabsList>
          <TabsContent value="preview" className="pt-4">
            <ChatMockup
              title={draft.label.trim() || (ready ? phone.international : "")}
              subtitle={ready && draft.label.trim() ? phone.international : "Tap send to start the chat"}
              message={draft.message}
            />
            <p className="mt-3 text-center text-xs text-muted-foreground">
              The chat opens with your message in the text box. Nothing is sent until the customer taps send.
            </p>
          </TabsContent>
          <TabsContent value="qr" className="pt-4">
            <Card>
              <CardContent className="pt-1">
                <QrPanel value={url} filename={draft.label || phone.digits || "whatsapp-qr"} compact />
                <p className="mt-4 text-center text-xs text-muted-foreground">
                  More styling and sizes in the{" "}
                  <Link className="underline underline-offset-2 hover:text-foreground" href="/qr-code">
                    QR code generator
                  </Link>
                  .
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        <RecentLinks onEdit={onLoad} activeId={draft.editingId} />
      </div>
    </div>
  );
}
