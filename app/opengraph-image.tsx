import { ImageResponse } from "next/og";
import { siteName } from "@/lib/site";

export const alt = "Screenshot It. Capture full-page website screenshots.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#fafafa", color: "#171717", padding: 72 }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: "100%", padding: 62, border: "2px solid #dedede", borderRadius: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 30, fontWeight: 600 }}>
          <svg width="52" height="52" viewBox="0 0 48 48" fill="none">
            <rect width="48" height="48" rx="11" fill="#171717" />
            <path d="M13 19v-4a2 2 0 0 1 2-2h4m10 0h4a2 2 0 0 1 2 2v4m0 10v4a2 2 0 0 1-2 2h-4m-10 0h-4a2 2 0 0 1-2-2v-4m0-5h22" stroke="#fafafa" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {siteName}
        </div>
        <div style={{ fontSize: 70, letterSpacing: -3, marginTop: 27 }}>Screenshot a website.</div>
        <div style={{ fontSize: 30, color: "#525252", marginTop: 12 }}>Full-page and viewport captures with PNG export.</div>
      </div>
    </div>,
    size,
  );
}
