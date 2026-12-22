"use client";

import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

import { useState } from "react";
import type { CountryCode } from "libphonenumber-js";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { countriesFor, POPULAR_COUNTRIES, flagSrc, getCountry } from "@/lib/countries";
import { cn } from "@/lib/utils";

export function Flag({ code, className }: { code: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny local SVGs, no optimisation needed
    <img
      src={flagSrc(code)}
      alt=""
      width={21}
      height={14}
      loading="lazy"
      decoding="async"
      className={cn("h-3.5 w-[21px] shrink-0 rounded-[2px] object-cover ring-1 ring-black/10", className)}
    />
  );
}

export function CountryPicker({
  value,
  onChange,
  id,
  className,
}: {
  value: CountryCode;
  onChange: (code: CountryCode) => void;
  id?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const lang = useLocale();
  const selected = getCountry(value, lang);
  const popular = POPULAR_COUNTRIES.map((c) => getCountry(c, lang)).filter((c) => !!c);

  const select = (code: CountryCode) => {
    onChange(code);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            aria-label={t("Country: {country} (+{code}). Change country", { country: selected?.name ?? value, code: selected?.dialCode ?? "" })}
            className={cn("h-10 shrink-0 justify-between gap-2 px-2.5 font-normal", className)}
          />
        }
      >
        <Flag code={value} />
        <span dir="ltr" className="tabular-nums">+{selected?.dialCode}</span>
        <ChevronsUpDown className="size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent className="w-[min(320px,calc(100vw-2rem))] p-0" align="start">
        <Command label={t("Search country or code…")}>
          <CommandInput placeholder="Search country or code…" />
          <CommandList label={t("All countries")} className="max-h-72">
            <CommandEmpty>No country found.</CommandEmpty>
            <CommandGroup heading={t("Popular")}>
              {popular.map((c) => (
                <CommandItem key={`p-${c.code}`} value={`popular ${c.name} ${c.code} +${c.dialCode}`} keywords={[getCountry(c.code)?.name ?? c.code]} onSelect={() => select(c.code)}>
                  <Flag code={c.code} />
                  <span translate="no" className="truncate">{c.name}</span>
                  <span dir="ltr" className="ms-auto text-xs tabular-nums text-muted-foreground">+{c.dialCode}</span>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading={t("All countries")}>
              {countriesFor(lang).all.map((c) => (
                <CommandItem key={c.code} value={`${c.name} ${c.code} +${c.dialCode}`} keywords={[getCountry(c.code)?.name ?? c.code]} onSelect={() => select(c.code)}>
                  <Flag code={c.code} />
                  <span translate="no" className="truncate">{c.name}</span>
                  <span dir="ltr" className="ms-auto text-xs tabular-nums text-muted-foreground">+{c.dialCode}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
