"use client";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { Kit } from "@/kit";
import { setCurrentApp } from "@/kit/save";
import { pages } from "@/lib/site";
import { WorkProvider } from "@/link/work";
import { Header } from "./header";

const app = "chatlink";
// <Kit> says this too, but only once the page above it has been drawn. "Send to…" needs it earlier.
setCurrentApp(app);

/** What stands around every page: the theme, the work that all tools share, and what all Loadout apps share. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <WorkProvider>
        <Header />
        {children}
      </WorkProvider>
      <Kit app={app} pages={pages} />
    </ThemeProvider>
  );
}
