import Link from "next/link";
import { Logo } from "@/components/logo";
import { TOOLS } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-muted/40">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-sm text-sm text-muted-foreground">
            Free click-to-chat tools for businesses. No sign-up, no tracking, no servers — everything you create
            stays in your browser.
          </p>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Tools</h2>
          <ul className="grid gap-2 text-sm text-muted-foreground">
            {TOOLS.slice(0, 6).map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="hover:text-foreground">
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold">Resources</h2>
          <ul className="grid gap-2 text-sm text-muted-foreground">
            <li>
              <Link href="/links" className="hover:text-foreground">My saved links</Link>
            </li>
            <li>
              <Link href="/#faq" className="hover:text-foreground">FAQ</Link>
            </li>
            <li>
              <Link href="/#how-it-works" className="hover:text-foreground">How it works</Link>
            </li>
            <li>
              <a href="https://deadlymind.com/loadout" className="hover:text-foreground">More free tools</a>
            </li>
            <li>
              <a href="https://github.com/Deadlymind/chatlink" className="hover:text-foreground">Source on GitHub</a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs leading-relaxed text-muted-foreground">
          ChatLink is an independent tool and is not affiliated with, endorsed by or sponsored by WhatsApp or Meta
          Platforms, Inc. WhatsApp is a trademark of its respective owner. ChatLink builds links in the public
          wa.me format; it does not send messages and cannot check whether a number uses WhatsApp.
        </p>
      </div>
    </footer>
  );
}
