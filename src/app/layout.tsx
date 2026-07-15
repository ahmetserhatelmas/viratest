import type { Metadata } from "next";
import { DM_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Vira AI Auditor",
  description:
    "ITSM süreç dokümanı ve operasyonel veri denetimi — Standard, Growth, Enterprise",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`${dmSans.variable} ${instrument.variable} h-full`}
    >
      <body
        className="min-h-full flex flex-col"
        style={
          {
            "--font-body": "var(--font-dm-sans), system-ui, sans-serif",
            "--font-display": "var(--font-instrument), Georgia, serif",
          } as React.CSSProperties
        }
      >
        {children}
      </body>
    </html>
  );
}
