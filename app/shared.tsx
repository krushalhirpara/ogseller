"use client";
import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
export function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => set(localStorage.theme === "dark"), []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  return (
    <button
      aria-label="Switch theme"
      onClick={() => {
        localStorage.theme = dark ? "light" : "dark";
        set(!dark);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
export function Logo() {
  return (
    <a href="/" className="logo">
      <img src="/bag.svg" alt="" width="34" height="36" className="mr-2" />
      Og<span>Seller</span>
    </a>
  );
}
