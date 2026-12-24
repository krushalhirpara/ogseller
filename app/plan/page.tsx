import { Pricing } from "../marketing";
import { Logo } from "../shared";
export default function Plan() {
  return (
    <main className="wrap">
      <div className="between py-5">
        <Logo />
        <a href="/dashboard/subscription">My balance</a>
      </div>
      <Pricing />
    </main>
  );
}
