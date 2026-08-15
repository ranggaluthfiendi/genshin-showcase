import type { Metadata } from "next";
import { Lexend, New_Rocker, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import Navbar from "@/components/Navbar";
import { BackToTop } from "@/components/BackToTop";

const lexendSans = Lexend({
  variable: "--font-lexend",
  subsets: ["latin"],
});

const newRocker = New_Rocker({
  variable: "--font-new-rocker",
  subsets: ["latin"],
  weight: "400",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Lunette",
  description:
    "A Genshin Impact fan playground — damage math, character birthdays, and a wish simulator. Named for Lynette of Fontaine.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${lexendSans.variable} ${newRocker.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full">
        <ThemeProvider>
          <LanguageProvider>
            <div className="genshin-bg" />
            <Navbar />
            {children}
            <BackToTop />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
