"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useId } from "react";
import type { CountryCode } from "libphonenumber-js";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CountryPicker } from "@/components/tool/country-picker";
import { cleanPhoneInput, type PhoneResult } from "@/lib/phone";
import { getCountry } from "@/lib/countries";
import { cn } from "@/lib/utils";

export function PhoneField({
  country,
  onCountryChange,
  value,
  onChange,
  result,
  label = "WhatsApp number",
}: {
  country: CountryCode;
  onCountryChange: (c: CountryCode) => void;
  value: string;
  onChange: (v: string) => void;
  result: PhoneResult;
  label?: string;
}) {
  const id = useId();
  const lang = useLocale();
  const statusId = `${id}-status`;
  const detected = result.country && result.country !== country ? getCountry(result.country, lang) : undefined;

  /** If the user typed a full international number, switch the picker to match. */
  const handleBlur = () => {
    if (result.country && result.country !== country && cleanPhoneInput(value).startsWith("+")) {
      onCountryChange(result.country);
      onChange(result.national || value);
    }
  };

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <CountryPicker value={country} onChange={onCountryChange} />
        <Input
          id={id}
          type="tel"
          dir="ltr"
          inputMode="tel"
          autoComplete="tel"
          placeholder="Phone number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={handleBlur}
          aria-invalid={result.status === "invalid" || undefined}
          aria-describedby={statusId}
          className="tabular-nums"
        />
      </div>
      <p
        id={statusId}
        aria-live="polite"
        className={cn(
          "flex min-h-5 items-start gap-1.5 text-xs",
          result.status === "valid" && "text-primary",
          result.status === "possible" && "text-warning",
          result.status === "invalid" && "text-destructive",
          result.status === "empty" && "text-muted-foreground",
        )}
      >
        {result.status === "valid" && <CheckCircle2 className="mt-px size-3.5 shrink-0" />}
        {result.status === "possible" && <AlertTriangle className="mt-px size-3.5 shrink-0" />}
        {result.status === "invalid" && <AlertTriangle className="mt-px size-3.5 shrink-0" />}
        {result.status === "empty" && <Info className="mt-px size-3.5 shrink-0" />}
        <span>
          {result.status === "empty"
            ? "Choose a country and enter the number, or paste a full international number starting with +."
            : result.status === "invalid"
              ? t(result.message)
              : (
                  <>
                    <span dir="ltr" className="font-medium tabular-nums">{result.international}</span>
                    {" · "}
                    {t(result.message)}
                    {detected ? ` · ${t("Detected country: {country}", { country: detected.name })}` : ""}
                  </>
                )}
        </span>
      </p>
    </div>
  );
}
