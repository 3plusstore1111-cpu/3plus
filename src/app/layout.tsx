import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LangProvider } from "@/lib/i18n";
import PwaRegister from "@/components/PwaRegister";

export const metadata: Metadata = {
  title: "3PLUS — برنامج حسابات صيانة الهواتف",
  description:
    "3PLUS — برنامج محل صيانة هواتف: صيانة، درج وحسابات، تقفيل يومي، أرباح شهرية، مخزون، إيصالات، ودعم فني.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "3PLUS",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1220",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <LangProvider>{children}</LangProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
