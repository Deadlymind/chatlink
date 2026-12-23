"use client";
import { ScanQrCode } from "lucide-react";
import { useMemo, useState } from "react";
import { t } from "@/i18n";
import { copy, toast, useCommands, useIntake } from "@/kit";
import { exampleOf } from "@/link/phones";
import { CodeArt } from "@/parts/code";
import { CustomerPhone } from "@/parts/customer";
import { defaultLook, drawQr } from "@/qr/draw";
import { Desk } from "@/shell/desk";
import { answerTo } from "@/tools/answer";
import { useLocale } from "@/use-locale";
import { ReaderIn, ReaderOut, type Sample, useReader } from "./reader";
import "./tool.css";

const plain = { ...defaultLook, colours: "one" } as const;

/** The same words in the code of the old link and in the one of the new link: fewer letters, larger squares. */
function Codes({ before, after }: { before: string; after: string }) {
  useLocale();
  const [old, clean] = useMemo(() => [drawQr(before.trim(), plain), drawQr(after, defaultLook)], [before, after]);
  if (!old || !clean || old.size <= clean.size) return null;
  return (
    <div className="codes">
      <h3>The new code is easier to scan</h3>
      <div>
        {[old, clean].map((drawing, at) => (
          <figure key={at}>
            <CodeArt drawing={drawing} label={at ? t("The new code") : t("The old code")} />
            <figcaption>{t("{count} squares on each side", { count: drawing.size - 2 * drawing.look.margin })}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

export function ReadTool({ sample }: { sample: Sample }) {
  useLocale();
  const state = useReader(sample);
  const { reading, swap, mine } = state;
  const [busy, setBusy] = useState(false);
  const { pick, field } = useIntake({
    accept: "image/*,.png,.jpg,.jpeg,.webp,.gif,.svg",
    dropText: t("Drop the picture of a QR code"),
    onFiles: ([file]) => {
      setBusy(true);
      void import("./picture")
        .then(({ readPicture }) => readPicture(file))
        .then(
          (text) => {
            if (text) swap(text);
            else toast.error(t("No QR code was found in this picture."), { id: "scan", description: t("Try a sharper photo, straight from the front, with the whole code on it.") });
          },
          () => toast.error(t("This picture could not be opened."), { id: "scan" }),
        )
        .finally(() => setBusy(false));
    },
  });
  const clean = reading?.clean ?? null;
  const copyLink = () => {
    if (clean && mine()) void copy(clean, t("Link copied"));
  };
  useCommands([
    { id: "copy-link", title: "Copy link", group: "Result", keys: ["mod+s", "mod+enter"], run: copyLink, when: !!clean },
    { id: "scan", title: "Read a QR code from a picture", group: "Link", keys: "mod+o", run: pick },
  ]);
  const digits = reading?.phone?.digits ?? "";
  const known = reading?.phone?.country ? exampleOf(reading.phone.country) : null;
  return (
    <Desk
      className="read-desk"
      title="Read a link"
      lead="Paste a chat link from a website, a flyer or a mail. You see its parts, what is wrong with it, and a version that works."
      controls={
        <ReaderIn state={state}>
          <button type="button" className="btn paper" onClick={pick} disabled={busy}>
            <ScanQrCode size={22} strokeWidth={2.25} aria-hidden="true" />
            <span>{busy ? "Looking for a code…" : "Read a QR code from a picture"}</span>
          </button>
          {field}
        </ReaderIn>
      }
      stage={<ReaderOut state={state} copying={false}>{clean ? <Codes before={state.text} after={clean} /> : null}</ReaderOut>}
      main={{ label: "Copy link", run: copyLink, disabled: !clean }}
      more={clean ? null : <p className="hint">There is no link to copy yet. A working one needs a whole number.</p>}
      phone={<CustomerPhone message={reading?.message ?? ""} name={known && known.digits === digits ? t("Santos Bakery") : ""} number={reading?.phone?.international ?? ""} answer={answerTo(false)} />}
    />
  );
}
