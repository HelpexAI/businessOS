import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "businessOS — Multi-Vertical Business Operating System",
  description:
    "Unified POS, Khata, Inventory, Invoicing, and Operations platform built for Kiryana, Medical, Electronics, Wholesale, and Real Estate businesses.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("businessos-theme");var d=document.documentElement;if(t==="dark"){d.setAttribute("data-theme","dark");d.classList.add("dark");}else{d.setAttribute("data-theme","light");d.classList.remove("dark");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${manrope.variable} h-full`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-[var(--bg-page)] text-[var(--text-primary)] font-sans antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
