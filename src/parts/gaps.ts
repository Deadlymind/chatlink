"use client";
import { useState } from "react";
import { fillGaps } from "@/lib/templates";

/**
 * Filling the gaps of a message that only one tool uses. The text with its gaps is remembered as long as
 * nobody writes something else into the message.
 */
export function useGaps(message: string, onMessage: (text: string, label?: string) => void): { base?: string; fills?: Record<string, string>; onFill: (name: string, value: string) => void } {
  const [filling, setFilling] = useState<{ base: string; fills: Record<string, string> } | null>(null);
  const live = filling && fillGaps(filling.base, filling.fills) === message ? filling : null;
  return {
    base: live?.base,
    fills: live?.fills,
    onFill: (name, value) => {
      const base = live?.base ?? message;
      const fills = { ...live?.fills, [name]: value };
      setFilling({ base, fills });
      onMessage(fillGaps(base, fills), `gap ${name}`);
    },
  };
}
