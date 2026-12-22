import { ArrowLeft, Mic, Paperclip, SendHorizontal, Smile } from "lucide-react";
import { cn } from "@/lib/utils";

function initials(text: string) {
  const parts = text.replace(/[^\p{L}\p{N}\s]/gu, "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/**
 * Illustrative chat screen showing what the customer sees after tapping the link:
 * the chat opens with the prefilled text in the composer, ready to send.
 */
export function ChatMockup({
  title,
  subtitle,
  message,
  className,
}: {
  title: string;
  subtitle?: string;
  message: string;
  className?: string;
}) {
  const text = message.trim();
  const avatar = initials(title);
  return (
    <figure
      className={cn(
        "mx-auto w-full max-w-[320px] overflow-hidden rounded-[2rem] border-[6px] border-foreground/90 bg-chat-bg shadow-xl dark:border-foreground/20",
        className,
      )}
      aria-label="Preview of the chat your customer will see"
    >
      <div className="flex items-center gap-2 bg-chat-header px-3 py-2.5 text-white">
        <ArrowLeft className="size-4 opacity-80 rtl:rotate-180" aria-hidden="true" />
        <div className="grid size-8 shrink-0 place-items-center rounded-full bg-white/20 text-xs font-semibold">
          <bdi translate="no">{avatar || "?"}</bdi>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium leading-tight">{title ? <bdi translate="no" dir={title.startsWith("+") ? "ltr" : "auto"}>{title}</bdi> : "Your business"}</p>
          <p className="line-clamp-2 text-[11px] leading-snug opacity-75">{subtitle?.startsWith("+") ? <bdi dir="ltr">{subtitle}</bdi> : subtitle || "Chat"}</p>
        </div>
      </div>

      <div className="chat-wallpaper flex h-64 flex-col justify-end gap-2 px-3 py-3">
        <span className="mx-auto rounded-md bg-chat-in/90 px-2 py-0.5 text-[10px] text-muted-foreground shadow-sm">
          Today
        </span>
        {text ? (
          <div className="ms-auto max-w-[85%] rounded-lg rounded-se-none bg-chat-out px-2.5 py-1.5 text-[13px] leading-snug text-foreground shadow-sm opacity-60">
            <p translate="no" dir="auto" className="max-h-36 overflow-hidden whitespace-pre-wrap break-words">{text}</p>
            <p className="mt-0.5 text-end text-[10px] text-muted-foreground">after sending</p>
          </div>
        ) : (
          <p className="mx-auto max-w-[85%] rounded-md bg-chat-in/90 px-2.5 py-1.5 text-center text-[11px] text-muted-foreground shadow-sm">
            No prefilled message. The chat will open with an empty message box.
          </p>
        )}
      </div>

      <figcaption className="flex items-end gap-1.5 bg-chat-bg px-2 pb-3 pt-1">
        <div className="flex min-h-9 flex-1 items-end gap-2 rounded-2xl bg-chat-in px-3 py-2 shadow-sm">
          <Smile className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p
            className={cn(
              "line-clamp-3 flex-1 whitespace-pre-wrap break-words text-[13px] leading-snug",
              !text && "text-muted-foreground",
            )}
          >
            {text ? <bdi translate="no">{text}</bdi> : "Message"}
          </p>
          <Paperclip className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </div>
        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm">
          {text ? <SendHorizontal className="size-4 rtl:rotate-180" aria-hidden="true" /> : <Mic className="size-4" aria-hidden="true" />}
        </div>
      </figcaption>
    </figure>
  );
}
