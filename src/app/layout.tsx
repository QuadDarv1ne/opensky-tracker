import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "OpenSky Tracker — Мониторинг воздушного трафика",
  description: "Дашборд мониторинга воздушного трафика в реальном времени на основе данных OpenSky Network.",
  keywords: ["OpenSky", "air traffic", "flight tracker", "авиатрафик", "мониторинг рейсов", "ADS-B"],
  authors: [{ name: "OpenSky Tracker" }],
  icons: {
    icon: "https://z-cdn.chatglm.cn/z-ai/static/logo.svg",
  },
  openGraph: {
    title: "OpenSky Tracker",
    description: "Мониторинг воздушного трафика в реальном времени",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "OpenSky Tracker",
    description: "Мониторинг воздушного трафика в реальном времени",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
