"use client";
export default function GlobalError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <html lang="en">
      <head>
        <title>OgSeller | Application error</title>
      </head>
      <body
        style={{
          background: "#F6F8FC",
          color: "#0F172A",
          fontFamily: "Arial,sans-serif",
          padding: 32,
        }}
      >
        <img src="/ogseller-light.svg" width="194" height="48" alt="OgSeller" />
        <h1>We could not load OgSeller</h1>
        <button
          style={{
            background: "#2563EB",
            color: "#FFFFFF",
            padding: "12px 20px",
            border: 0,
            borderRadius: 8,
          }}
          onClick={retry}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
