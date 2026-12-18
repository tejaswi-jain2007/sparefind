import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n";
import { AmbientMechanical3D } from "@/components/three/AmbientMechanical3D";

export const metadata: Metadata = {
  title: "SpareFind — Hyperlocal Emergency Spare Parts Network",
  description: "Find the part. Confirm the stock. Restart the line.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className="min-h-screen bg-black text-zinc-100 antialiased"
        suppressHydrationWarning
      >
        <LanguageProvider>
          <AmbientMechanical3D />
          <div className="relative z-10" suppressHydrationWarning>
            {children}
          </div>
        </LanguageProvider>
      </body>
    </html>
  );
}
