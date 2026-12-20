import "./style.css";
import "./phase2.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";

export const metadata = {
  title: "SellerHisab | Marketplace accounting",
  description: "Explore orders, payouts and profit across Indian marketplaces.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
