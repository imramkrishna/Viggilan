import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

// Favicons come from app/icon.png and app/apple-icon.png.
export const metadata: Metadata = {
  metadataBase: new URL("https://viggilan.com"),
  title: {
    default: "Viggilan — Deployment Failure Evaluation & Fix Copilot",
    template: "%s",
  },
  description:
    "AI copilot that correlates recent GitHub deploys, live Google Cloud logs, and indexed runbooks to diagnose deployment failures and suggest fixes.",
  applicationName: "Viggilan",
  authors: [{ name: "Ram Krishna Yadav", url: "https://yadavram.com.np" }],
  creator: "Ram Krishna Yadav",
  publisher: "Ram Krishna Yadav",
  openGraph: {
    type: "website",
    url: "https://viggilan.com",
    siteName: "Viggilan",
    title: "Viggilan — Deployment Failure Evaluation & Fix Copilot",
    description:
      "Ranked root causes and runnable fixes, grounded in your deploys, logs and runbooks.",
  },
  twitter: {
    card: "summary",
    title: "Viggilan — Deployment Failure Evaluation & Fix Copilot",
    description:
      "Ranked root causes and runnable fixes, grounded in your deploys, logs and runbooks.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-ink text-fg">
        <Navbar />
        {children}
      </body>
    </html>
  );
}
