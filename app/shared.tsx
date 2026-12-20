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
      <svg width="34" height="36" viewBox="0 0 34 36" fill="none">
        <path d="M10 11V9a7 7 0 0114 0v2" stroke="#4385ff" strokeWidth="3" />
        <path
          d="M3 13Q3 9 7 9H27Q31 9 31 13L33 30Q33 35 28 35H6Q1 35 1 30Z"
          fill="#2563eb"
        />
        <path
          d="M9 25l5-5 5 4 6-8"
          stroke="white"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      Seller<span>Hisab</span>
    </a>
  );
}
