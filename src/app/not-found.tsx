import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata = {
  title: { absolute: "Page not found · ChatLink" },
  robots: { index: false },
};
export default function NotFound() {
  return (
    <div className="mx-auto grid max-w-md justify-items-center gap-4 px-4 py-24 text-center">
      <p className="text-sm font-medium text-primary">404</p>
      <h1 className="text-2xl font-semibold">This page doesn&apos;t exist</h1>
      <p className="text-muted-foreground">
        The link may be broken, or the page may have moved.
      </p>
      <Link href="/" className={buttonVariants()}>
        Go to the link generator
      </Link>
    </div>
  );
}
