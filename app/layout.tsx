import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BreakTheHook AI — Digital-Arrest Scam Protection",
  description:
    "Recognize the scam. Break the pressure. Stay safe. Get immediate precautionary guidance if someone claiming to be police or CBI threatens you or demands money.",
  openGraph: {
    title: "BreakTheHook AI — Digital-Arrest Scam Protection",
    description:
      "Immediate AI-assisted semantic warning checks and safe next steps for digital-arrest and police impersonation scams in India.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f6f8fb] text-slate-900 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-slate-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
