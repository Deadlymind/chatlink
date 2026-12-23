"use client";
import { ArrowLeft, Check, SendHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "@/i18n";
import { initials } from "@/lib/html";
import { useLocale } from "@/use-locale";
import { ChatText } from "./marks";
import "./customer.css";

type Step = "waiting" | "sent" | "answered";

type PhoneProps = {
  message: string;
  name: string;
  number: string;
  answer: string;
  /** What stands below, with words and without. */
  below?: readonly [waiting: string, empty: string];
};
const usual = ["Nothing is sent until your customer taps the arrow.", "No words are filled in. Your customer starts with an empty field."] as const;

/**
 * What somebody sees who opens the link: the chat is there, the words stand in its field, and nothing has been
 * sent. Tapping the arrow here sends nothing either; it only shows how it goes on.
 */
export function CustomerPhone({ message, name, number, answer, below = usual }: PhoneProps) {
  useLocale();
  // Another message starts again from the beginning.
  const [state, setState] = useState<{ of: string; step: Step }>({ of: message, step: "waiting" });
  const step = state.of === message ? state.step : "waiting";
  useEffect(() => {
    if (step !== "sent") return;
    const timer = setTimeout(() => setState({ of: message, step: "answered" }), 1300);
    return () => clearTimeout(timer);
  }, [step, message]);
  const title = name.trim() || number;
  return (
    <figure className="customer">
      <div className="handset">
        <div className="handset-top">
          <ArrowLeft size={20} strokeWidth={2.5} aria-hidden="true" />
          <span className="face" aria-hidden="true" translate="no">
            {name.trim() ? initials(name) : "?"}
          </span>
          <span data-user-content="" dir="auto">
            {title}
          </span>
        </div>
        <div className="handset-chat" aria-live="polite">
          {step === "waiting" ? null : (
            <div className="bubble you said">
              <div className="chat-text" data-user-content="">
                <ChatText message={message} />
              </div>
              <Check size={16} strokeWidth={3} role="img" aria-label={t("Sent")} />
            </div>
          )}
          {step === "sent" ? (
            <div className="bubble them typing" role="img" aria-label={t("Is typing")}>
              <i />
              <i />
              <i />
            </div>
          ) : null}
          {step === "answered" ? <div className="bubble them said">{answer}</div> : null}
        </div>
        <div className="handset-field">
          <div className="chat-text" data-user-content="" tabIndex={0} role="group" aria-label={t("The words, ready to send")}>
            {step === "waiting" && message ? <ChatText message={message} /> : null}
          </div>
          <button type="button" aria-label={t("Tap as your customer would")} title={t("Tap as your customer would")} disabled={step !== "waiting" || !message} onClick={() => setState({ of: message, step: "sent" })}>
            <SendHorizontal size={20} strokeWidth={2.5} aria-hidden="true" />
          </button>
        </div>
      </div>
      <figcaption>
        {step === "waiting" ? (
          below[message ? 0 : 1]
        ) : (
          <button type="button" className="link-btn" onClick={() => setState({ of: message, step: "waiting" })}>
            Start again
          </button>
        )}
      </figcaption>
    </figure>
  );
}
