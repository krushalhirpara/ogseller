import { Logo } from "./shared";
export default function NotFound() {
  return (
    <main className="wrap py-12">
      <Logo />
      <h1 className="my-6 text-3xl">Page not found</h1>
      <p>
        Check the address or <a href="/">return to OgSeller</a>.
      </p>
    </main>
  );
}
