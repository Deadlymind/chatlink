import { Fragment } from "react";
import { type Line, readMarks, type Span } from "@/lib/format";
import "./marks.css";

const look = ({ bold, italic, strike, code, sign }: Span): string | undefined => [bold && "m-b", italic && "m-i", strike && "m-s", code && "m-c", sign && "m-sign"].filter(Boolean).join(" ") || undefined;
const Spans = ({ line }: { line: Line }) => line.spans.map((span, at) => (look(span) ? <span key={at} className={look(span)}>{span.text}</span> : <Fragment key={at}>{span.text}</Fragment>));

/** The words behind the field: every sign exactly where it is typed, only its look changes. */
export function Mirror({ message }: { message: string }) {
  return (
    <>
      {readMarks(message).map((line, at) => (
        <Fragment key={at}>
          {at ? "\n" : null}
          {line.lead ? <span className="m-lead">{line.lead}</span> : null}
          <Spans line={line} />
        </Fragment>
      ))}
      {"\u200b"}
    </>
  );
}

/** The words as they arrive in the chat: the signs are gone, lists have their dots. */
export function ChatText({ message }: { message: string }) {
  return readMarks(message).map((line, at) => (
    <p key={at} dir="auto" className={line.kind === "text" ? undefined : `m-${line.kind}`}>
      {line.kind === "bullet" ? <i aria-hidden="true">•</i> : line.kind === "number" ? <i>{line.lead.trim()}</i> : null}
      <span>
        {line.spans.map((span, step) => (span.sign ? null : <span key={step} className={look(span)}>{span.text}</span>))}
        {line.spans.length ? null : "\u200b"}
      </span>
    </p>
  ));
}
