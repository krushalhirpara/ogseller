import { siteOrigin } from "../lib/site";
import "./style.css";
import "./phase2.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";

export const metadata = {
  applicationName: "OgSeller",
  metadataBase: new URL(siteOrigin()),
  openGraph: {
    siteName: "OgSeller",
    title: "OgSeller | Your Sales. Your Profits. Your Control.",
    description: "E-commerce accounting for Indian marketplaces.",
    images: ["/opengraph-image"],
  },
  title: "OgSeller | E-commerce Accounting SaaS",
  description:
    "Your Sales. Your Profits. Your Control. Track orders, payouts and profit across Indian marketplaces with OgSeller.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
