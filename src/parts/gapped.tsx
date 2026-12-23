import { Fragment } from "react";
import { t } from "@/i18n";
import { gapName } from "@/lib/templates";
import "./gapped.css";

/** A text whose gaps look like gaps: a line to write on, with the name of what belongs there. */
export function Gapped({ text }: { text: string }) {
  return (
    <span data-user-content="" dir="auto" className="gapped">
      {text.split(/(\{[\p{L}\p{N}_ -]{1,40}\})/u).map((part, at) => (at % 2 ? <mark key={at}>{t(gapName(part.slice(1, -1)))}</mark> : <Fragment key={at}>{part}</Fragment>))}
    </span>
  );
}
