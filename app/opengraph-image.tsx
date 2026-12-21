import { ImageResponse } from "next/og";
export default function Og() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 80,
        color: "white",
        background: "#0f172a",
      }}
    >
      <div style={{ display: "flex", fontSize: 95 }}>
        Og<span style={{ color: "#6498ff" }}>Seller</span>
      </div>
      <p style={{ fontSize: 56 }}>Your Sales. Your Profits. Your Control.</p>
    </div>,
    { width: 1200, height: 630 },
  );
}
