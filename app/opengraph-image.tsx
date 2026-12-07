import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { siteName } from "@/lib/site";

export const alt = "Screenshot It. Capture full-page website screenshots.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const scanIconPath =
  "M5.67127 4.25705L13.4142 12L12 13.4142L8.55382 9.96803C8.20193 10.5635 8 11.2582 8 12C8 14.2091 9.79086 16 12 16C14.2091 16 16 14.2091 16 12C16 9.87494 14.3429 8.13693 12.2503 8.00771L10.4459 6.20323C10.9416 6.07067 11.4625 6 12 6C15.3137 6 18 8.68629 18 12C18 15.3137 15.3137 18 12 18C8.68629 18 6 15.3137 6 12C6 10.7042 6.41079 9.50428 7.10925 8.52347L5.68014 7.09436C4.62708 8.44904 4 10.1513 4 12C4 16.4183 7.58172 20 12 20C16.4183 20 20 16.4183 20 12C20 7.58172 16.4183 4 12 4C10.8915 4 9.83557 4.22547 8.8757 4.63306L7.37443 3.13179C8.75768 2.40883 10.3311 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 8.87842 3.43029 6.09091 5.67127 4.25705Z";

const OpenGraphImage = async () => {
  const fontsDir = join(process.cwd(), "assets", "fonts");
  const [geistPixelRegular, interRegular, interMedium, interSemibold] =
    await Promise.all([
      readFile(join(fontsDir, "geist-pixel-regular.ttf")),
      readFile(join(fontsDir, "inter-regular.ttf")),
      readFile(join(fontsDir, "inter-medium.ttf")),
      readFile(join(fontsDir, "inter-semibold.ttf")),
    ]);

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: "100%",
          height: "100%",
          fontFamily: "Inter",
          backgroundColor: "#F8F8F8",
          backgroundImage:
            "radial-gradient(circle at 50% 24%, rgba(112, 234, 196, 0.24) 0%, rgba(189, 209, 198, 0.12) 40%, rgba(248, 248, 248, 0) 70%)",
          color: "#1A1A1A",
          padding: "44px 72px 0",
        }}
      >
        {/* Brand Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
            <path d={scanIconPath} fill="#1A1A1A" />
          </svg>
          <span
            style={{
              fontFamily: "Geist Pixel",
              fontSize: 30,
              fontWeight: 400,
              letterSpacing: "0em",
              color: "#1A1A1A",
            }}
          >
            {siteName}
          </span>
        </div>

        {/* Hero Headline & Subtitle */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginTop: 22,
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: "Geist Pixel",
              fontSize: 58,
              fontWeight: 400,
              letterSpacing: "0em",
              lineHeight: 1.1,
              color: "#1A1A1A",
            }}
          >
            Screenshot any website.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              color: "#7C7C7C",
              marginTop: 10,
            }}
          >
            Full-page & viewport captures, pixel crop, and crisp PNG export.
          </div>
        </div>

        {/* AI Agent Composer Card */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
            width: 820,
            marginTop: 30,
            backgroundColor: "#FFFFFF",
            border: "1px solid rgba(0, 0, 0, 0.1)",
            borderRadius: 24,
            boxShadow: "0 4px 18px rgba(0, 0, 0, 0.06)",
            padding: "20px 22px 18px",
          }}
        >
          {/* URL Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "2px 4px",
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M18.364 15.5355L16.9497 14.1213L18.364 12.7071C20.3166 10.7545 20.3166 7.58866 18.364 5.63604C16.4113 3.68342 13.2455 3.68342 11.2929 5.63604L9.87868 7.05025L8.46447 5.63604L9.87868 4.22183C12.6124 1.48816 17.0445 1.48816 19.7782 4.22183C22.5118 6.9555 22.5118 11.3877 19.7782 14.1213L18.364 15.5355ZM15.5355 18.364L14.1213 19.7782C11.3877 22.5118 6.9555 22.5118 4.22183 19.7782C1.48816 17.0445 1.48816 12.6124 4.22183 9.87868L5.63604 8.46447L7.05025 9.87868L5.63604 11.2929C3.68342 13.2455 3.68342 16.4113 5.63604 18.364C7.58866 20.3166 10.7545 20.3166 12.7071 18.364L14.1213 16.9497L15.5355 18.364ZM14.8284 7.75736L16.2426 9.17157L9.17157 16.2426L7.75736 14.8284L14.8284 7.75736Z"
                fill="#7C7C7C"
              />
            </svg>
            <span style={{ fontSize: 22, color: "#1A1A1A" }}>
              https://example.com
            </span>
          </div>

          {/* Pill Toolbar Row */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              {/* Viewport Pill */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  backgroundColor: "#F0F0F0",
                  border: "1px solid rgba(0, 0, 0, 0.08)",
                  borderRadius: 999,
                  padding: "8px 14px",
                  fontSize: 15,
                  color: "#1A1A1A",
                }}
              >
                <span>Desktop · 1440 × 900</span>
              </div>

              {/* Theme Segmented Pill */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  backgroundColor: "#F0F0F0",
                  border: "1px solid rgba(0, 0, 0, 0.08)",
                  borderRadius: 999,
                  padding: 4,
                  fontSize: 14,
                }}
              >
                <span
                  style={{
                    backgroundColor: "#FFFFFF",
                    color: "#1A1A1A",
                    borderRadius: 999,
                    padding: "4px 12px",
                    fontWeight: 500,
                  }}
                >
                  Default
                </span>
                <span style={{ color: "#7C7C7C", padding: "4px 10px" }}>
                  Light
                </span>
                <span style={{ color: "#7C7C7C", padding: "4px 10px" }}>
                  Dark
                </span>
              </div>

              {/* Full Page Toggle Pill */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  backgroundColor: "#F0F0F0",
                  border: "1px solid rgba(0, 0, 0, 0.08)",
                  borderRadius: 999,
                  padding: "8px 14px",
                  fontSize: 15,
                  color: "#1A1A1A",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    width: 30,
                    height: 18,
                    borderRadius: 999,
                    backgroundColor: "#369B80",
                    padding: 2,
                  }}
                >
                  <div
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 999,
                      backgroundColor: "#FFFFFF",
                    }}
                  />
                </div>
                <span>Full page</span>
              </div>
            </div>

            {/* Capture CTA Pill */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                backgroundColor: "#1A1A1A",
                color: "#F5F7F6",
                borderRadius: 999,
                padding: "10px 22px",
                fontSize: 16,
                fontWeight: 600,
              }}
            >
              <span>Capture</span>
              <span>↑</span>
            </div>
          </div>
        </div>

        {/* Browser Preview Peek Card */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            width: 960,
            flex: 1,
            marginTop: 28,
            backgroundColor: "#FFFFFF",
            border: "1px solid rgba(0, 0, 0, 0.1)",
            borderBottom: "none",
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: "16px 20px 0",
            overflow: "hidden",
          }}
        >
          {/* Preview Toolbar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}
            >
              <span style={{ fontSize: 16, fontWeight: 600, color: "#1A1A1A" }}>
                example.com
              </span>
              <span
                style={{
                  backgroundColor: "#F0F0F0",
                  color: "#7C7C7C",
                  borderRadius: 999,
                  padding: "3px 10px",
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.08em",
                }}
              >
                FULL PAGE
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              <span
                style={{
                  border: "1px solid rgba(0, 0, 0, 0.1)",
                  borderRadius: 999,
                  padding: "6px 14px",
                  color: "#1A1A1A",
                }}
              >
                Crop
              </span>
              <span
                style={{
                  backgroundColor: "#1A1A1A",
                  color: "#F5F7F6",
                  borderRadius: 999,
                  padding: "6px 14px",
                }}
              >
                Download PNG
              </span>
            </div>
          </div>

          {/* Recessed Stage + Browser Frame Peek */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              backgroundColor: "#F0F0F0",
              borderTopLeftRadius: 14,
              borderTopRightRadius: 14,
              border: "1px solid rgba(0, 0, 0, 0.08)",
              borderBottom: "none",
              padding: "14px 24px 0",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                flex: 1,
                backgroundColor: "#FFFFFF",
                borderTopLeftRadius: 12,
                borderTopRightRadius: 12,
                border: "1px solid rgba(0, 0, 0, 0.1)",
                borderBottom: "none",
                overflow: "hidden",
              }}
            >
              {/* Browser Chrome Bar */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  position: "relative",
                  height: 34,
                  borderBottom: "1px solid rgba(0, 0, 0, 0.08)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    position: "absolute",
                    left: 14,
                  }}
                >
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 999,
                      backgroundColor: "rgba(37, 37, 34, 0.2)",
                    }}
                  />
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 999,
                      backgroundColor: "rgba(37, 37, 34, 0.2)",
                    }}
                  />
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 999,
                      backgroundColor: "rgba(37, 37, 34, 0.2)",
                    }}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    backgroundColor: "#F0F0F0",
                    color: "#7C7C7C",
                    borderRadius: 6,
                    padding: "3px 16px",
                    fontSize: 12,
                  }}
                >
                  example.com
                </div>
              </div>

              {/* Subtle Preview Body */}
              <div
                style={{
                  display: "flex",
                  flex: 1,
                  backgroundImage:
                    "linear-gradient(135deg, #1A1A1A 0%, #243831 62%, #369B80 100%)",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geist Pixel", data: geistPixelRegular, style: "normal", weight: 400 },
        { name: "Inter", data: interRegular, style: "normal", weight: 400 },
        { name: "Inter", data: interMedium, style: "normal", weight: 500 },
        { name: "Inter", data: interSemibold, style: "normal", weight: 600 },
      ],
    },
  );
};

export default OpenGraphImage;
