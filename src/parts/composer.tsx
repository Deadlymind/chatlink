"use client";
import { Bold, Code, Italic, List, ListOrdered, MessageSquareText, Search, SendHorizontal, Strikethrough, TextQuote } from "lucide-react";
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { plural, t } from "@/i18n";
import { find, printed, useApple, useCommands } from "@/kit";
import { type Edit, type ListButton, type MarkButton, nextLine, toggleList, toggleMark } from "@/lib/format";
import { categories, type Category, gapName, gapsIn, inLanguage, templates } from "@/lib/templates";
import { useLocale } from "@/use-locale";
import { Mirror } from "./marks";
import { Pop } from "./pop";
import "./fields.css";
import "./composer.css";

/** All opening lines with a search, to put one into the bubble. */
function Lines({ onPick }: { onPick: (id: string) => void }) {
  useLocale();
  const [query, setQuery] = useState("");
  const found = find(templates, query, (one) => [t(one.title), inLanguage(one.body), one.title, one.body, t(categories[one.category])]);
  const groups = (Object.keys(categories) as Category[]).map((category) => ({ category, items: found.filter((one) => one.category === category) })).filter(({ items }) => items.length);
  return (
    <div className="lines">
      <div className="find">
        <Search size={20} aria-hidden="true" />
        <input data-first="" type="search" value={query} placeholder="Search templates…" aria-label="Search templates" autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
      </div>
      {groups.map(({ category, items }) => (
        <section key={category}>
          <h3>{categories[category]}</h3>
          <ul>
            {items.map((one) => (
              <li key={one.id}>
                <button type="button" onClick={() => onPick(one.id)}>
                  <span>{one.title}</span>
                  <span data-user-content="">{inLanguage(one.body).replace(/\n+/g, " ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {found.length ? null : (
        <p role="status" className="hint">
          No templates match your search.
        </p>
      )}
    </div>
  );
}

type Tool = { id: string; title: string; icon: typeof Bold; keys?: string; run: (text: string, start: number, end: number) => Edit };
const mark = (sign: MarkButton) => (text: string, start: number, end: number) => toggleMark(text, start, end, sign);
const list = (kind: ListButton) => (text: string, start: number, end: number) => toggleList(text, start, end, kind);
const tools: readonly Tool[] = [
  { id: "bold", title: "Bold", icon: Bold, keys: "mod+b", run: mark("*") },
  { id: "italic", title: "Italic", icon: Italic, keys: "mod+i", run: mark("_") },
  { id: "strike", title: "Strikethrough", icon: Strikethrough, keys: "mod+shift+x", run: mark("~") },
  { id: "code", title: "Typewriter letters", icon: Code, run: mark("`") },
  { id: "bullets", title: "List with dots", icon: List, keys: "mod+shift+8", run: list("bullet") },
  { id: "numbers", title: "Numbered list", icon: ListOrdered, keys: "mod+shift+7", run: list("number") },
  { id: "quote", title: "Quote", icon: TextQuote, run: list("quote") },
];

/** Long texts get smaller letters, so that a bubble stays a bubble. */
const sizeOf = (message: string): string => {
  const weight = message.length + 24 * (message.split("\n").length - 1);
  return weight <= 64 ? "xl" : weight <= 130 ? "l" : weight <= 260 ? "m" : "s";
};
/** From here on a message is more than most people read before they send it, and its code gets very fine. */
export const longMessage = 1000;

export type ComposerProps = {
  message: string;
  onMessage: (message: string, label?: string) => void;
  label: string;
  id?: string;
  /** The text with its gaps, while they are being filled. */
  base?: string;
  fills?: Readonly<Record<string, string>>;
  onFill?: (name: string, value: string) => void;
  onTemplate?: (id: string) => void;
  /** The words are only an example: the first click marks them all, so that typing replaces them. */
  example?: boolean;
  onSend?: () => void;
  /** Things that can be put in where the cursor stands, such as the columns of a list. */
  inserts?: readonly string[];
  onFocus?: () => void;
  onBlur?: () => void;
  children?: ReactNode;
};

/** The big bubble: one writes on it, and bold is bold while it is being typed. */
export function Composer({ message, onMessage, label, id = "words", base, fills = {}, onFill, onTemplate, example = false, onSend, inserts, onFocus, onBlur, children }: ComposerProps) {
  useLocale();
  const apple = useApple();
  const area = useRef<HTMLTextAreaElement>(null);
  const select = useRef<Pick<Edit, "start" | "end"> | null>(null);
  const held = useRef(false);
  const gaps = useMemo(() => gapsIn(base ?? message), [base, message]);
  const open = gaps.find((gap) => !fills[gap]?.trim());

  useLayoutEffect(() => {
    if (!select.current || !area.current) return;
    area.current.focus();
    area.current.setSelectionRange(select.current.start, select.current.end);
    select.current = null;
  }, [message]);
  const apply = (edit: Edit) => {
    select.current = edit;
    if (edit.text !== message) onMessage(edit.text);
    else {
      area.current?.focus();
      area.current?.setSelectionRange(edit.start, edit.end);
      select.current = null;
    }
  };
  const press = (tool: Tool) => {
    const field = area.current;
    if (field) apply(tool.run(message, field.selectionStart, field.selectionEnd));
  };
  useCommands(tools.map((tool) => ({ id: `${id}-${tool.id}`, title: tool.title, group: "Message", keys: tool.keys, run: () => press(tool) })));

  return (
    <div className="words" data-size={sizeOf(message)}>
      <label htmlFor={id}>{label}</label>
      <div className="editor">
        <div>
          <textarea
            ref={area}
            id={id}
            dir="auto"
            translate="no"
            rows={1}
            value={message}
            placeholder={t("No words. The chat opens empty.")}
            onChange={(event) => onMessage(event.target.value, "typing")}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
              const { selectionStart, selectionEnd } = event.currentTarget;
              const edit = nextLine(message, selectionStart, selectionEnd);
              if (!edit) return;
              event.preventDefault();
              apply(edit);
            }}
            onFocus={onFocus}
            onBlur={onBlur}
            onClick={(event) => {
              if (!example || held.current) return;
              held.current = true;
              event.currentTarget.select();
            }}
          />
          <div className="editor-mirror" aria-hidden="true" dir="auto">
            {/* An empty field is as high as what stands in it for the words. */}
            {message ? <Mirror message={message} /> : <span className="editor-hint">{t("No words. The chat opens empty.")}</span>}
          </div>
        </div>
      </div>
      {inserts?.length ? (
        <div className="inserts" role="group" aria-label={t("Put in a column")}>
          {inserts.map((text) => (
            <button
              key={text}
              type="button"
              data-user-content=""
              title={t("Put in a column")}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                const { selectionStart: from, selectionEnd: to } = area.current ?? { selectionStart: message.length, selectionEnd: message.length };
                apply({ text: message.slice(0, from) + text + message.slice(to), start: from + text.length, end: from + text.length });
              }}
            >
              {text}
            </button>
          ))}
        </div>
      ) : null}
      {onFill && gaps.length ? (
        <fieldset className="gaps">
          <legend>Fill in the placeholders</legend>
          {gaps.map((gap) => (
            <label key={gap}>
              <span data-user-content="">{t(gapName(gap))}</span>
              <input type="text" dir="auto" autoComplete="off" value={fills[gap] ?? ""} onChange={(event) => onFill(gap, event.target.value)} />
            </label>
          ))}
          {open ? <p data-user-content="">{t("Leave it empty, and your customer reads {gap}.", { gap: `{${open}}` })}</p> : null}
        </fieldset>
      ) : null}
      <div className="words-tools">
        <div role="group" aria-label="Formatting" className="marks">
          {tools.map((tool) => (
            <button key={tool.id} type="button" className="icon-btn" aria-label={t(tool.title)} title={tool.keys ? `${t(tool.title)} (${printed(tool.keys, apple).join(apple ? "" : "+")})` : t(tool.title)} onMouseDown={(event) => event.preventDefault()} onClick={() => press(tool)}>
              <tool.icon size={20} strokeWidth={2.5} aria-hidden="true" />
            </button>
          ))}
        </div>
        {onTemplate ? (
          <Pop
            label={t("Message templates")}
            wide
            button={(opener) => (
              <button type="button" className="btn small on-yellow" {...opener}>
                <MessageSquareText size={20} strokeWidth={2.25} aria-hidden="true" />
                <span>Templates</span>
              </button>
            )}
          >
            {(close) => (
              <Lines
                onPick={(one) => {
                  onTemplate(one);
                  close();
                }}
              />
            )}
          </Pop>
        ) : null}
        <p className={message.length > longMessage ? "count long" : "count"}>{message.length > longMessage ? t("{count} letters: that is long. The QR code gets very fine.", { count: message.length }) : plural(message.length, "{count} letter", "{count} letters")}</p>
        {children}
        {onSend ? (
          <button type="button" className="send" aria-label="See how it arrives at your customer" title="See how it arrives at your customer" onClick={onSend}>
            <SendHorizontal size={28} strokeWidth={2.25} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
