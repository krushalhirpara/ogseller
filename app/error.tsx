"use client";
import { Logo } from "./shared";
export default function ErrorPage({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <main className="wrap py-12">
      <Logo />
      <h1 className="my-6 text-3xl">This page could not load</h1>
      <button className="notice" onClick={retry}>
        Try again
      </button>
    </main>
  );
}
