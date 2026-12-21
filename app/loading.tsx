import { Logo } from "./shared";
export default function Loading() {
  return (
    <div role="status" className="wrap animate-pulse py-12">
      <div>
        <Logo />
      </div>
      Loading OgSeller…
      <div className="mt-6 h-72 rounded-xl bg-slate-200" />
    </div>
  );
}
