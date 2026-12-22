import { appManifest } from "@/kit/manifest";
import { site } from "@/lib/site";

export const dynamic = "force-static";
export default function manifest() {
  return appManifest("chatlink", {
    description: site.description,
    themeColor: "#d8f3e3",
    backgroundColor: "#d8f3e3",
    shortcuts: [
      { name: "New link", url: "/" },
      { name: "Read a link", url: "/read/" },
      { name: "My links", url: "/links/" },
    ],
  });
}
