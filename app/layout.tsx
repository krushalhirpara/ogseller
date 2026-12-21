import "./style.css";
import "./phase2.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";

export const metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  openGraph: {
    title: "OgSeller | Your Sales. Your Profits. Your Control.",
    description: "E-commerce accounting for Indian marketplaces.",
    images: ["/opengraph-image"],
  },
  title: "OgSeller | Marketplace accounting",
  description: "Explore orders, payouts and profit across Indian marketplaces.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
