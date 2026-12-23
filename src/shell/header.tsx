"use client";
import { Menu, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageMenu } from "@/app/language";
import { DesignSwitch } from "@/design/DesignSwitch";
import { LoadoutButton } from "@/kit";
import { tools } from "@/lib/site";
import { Pop } from "@/parts/pop";
import "./shell.css";

export function Header() {
  const path = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const current = (href: string) => (path === href || path === href.replace(/\/$/, "") ? "page" : undefined);
  return (
    <header className="top">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Link className="mark" href="/" translate="no" aria-label="ChatLink">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/kit/icons/chatlink.svg" alt="" width={38} height={38} />
        <span>ChatLink</span>
      </Link>
      <nav aria-label="Main" className="top-pages">
        {tools.map(({ href, title }) => (
          <Link key={href} href={href} aria-current={current(href)}>
            {title}
          </Link>
        ))}
      </nav>
      <div className="top-tools">
        <DesignSwitch here="new" />
        <LanguageMenu />
        <button type="button" className="icon-btn theme" aria-label="Change between light and dark" title="Change between light and dark" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Sun className="sun" size={22} strokeWidth={2.25} aria-hidden="true" />
          <Moon className="moon" size={22} strokeWidth={2.25} aria-hidden="true" />
        </button>
        <Pop
          label="Pages"
          className="menu"
          button={(opener) => (
            <button type="button" className="icon-btn menu-btn" aria-label="Open menu" {...opener}>
              <Menu size={24} strokeWidth={2.5} aria-hidden="true" />
            </button>
          )}
        >
          {(close) => (
            <nav aria-label="Pages">
              {tools.map(({ href, title }) => (
                <Link key={href} href={href} aria-current={current(href)} onClick={close}>
                  {title}
                </Link>
              ))}
              <DesignSwitch here="new" row className="menu-design" />
            </nav>
          )}
        </Pop>
        <LoadoutButton />
      </div>
    </header>
  );
}
