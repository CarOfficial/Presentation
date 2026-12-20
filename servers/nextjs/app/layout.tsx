import type { Metadata } from "next";
import "./globals.css";
import "./motion.css";
import "./workspace.css";
import "katex/dist/katex.min.css";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { getLocaleDir } from "@/i18n/config";
import { Providers } from "./providers";
import { AppDirectionProvider } from "@/components/AppDirectionProvider";
import MixpanelInitializer from "./MixpanelInitializer";
import { Toaster } from "@/components/ui/sonner";
import TailwindBrowserRuntime from "@/components/runtime/TailwindBrowserRuntime";
export const metadata: Metadata = {
  title: "ارائه‌ساز هوشمند | ساخت ارائه با هوش مصنوعی",
  description:
    "سامانه محلی و آفلاین ساخت ارائه با هوش مصنوعی؛ تولید متن و تصویر با مدل‌های محلی و خروجی PPTX و PDF.",
  keywords: [
    "ارائه‌ساز هوشمند",
    "ساخت ارائه با هوش مصنوعی",
    "پاورپوینت فارسی",
    "هوش مصنوعی محلی",
  ],
  openGraph: {
    title: "ارائه‌ساز هوشمند | ساخت ارائه با هوش مصنوعی",
    description:
      "سامانه محلی و آفلاین ساخت ارائه با هوش مصنوعی؛ تولید متن و تصویر با مدل‌های محلی و خروجی PPTX و PDF.",
    siteName: "ارائه‌ساز هوشمند",
    locale: "fa_IR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ارائه‌ساز هوشمند | ساخت ارائه با هوش مصنوعی",
    description:
      "سامانه محلی و آفلاین ساخت ارائه با هوش مصنوعی؛ تولید متن و تصویر با مدل‌های محلی و خروجی PPTX و PDF.",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  const dir = getLocaleDir(locale);

  return (
    <html lang={locale} dir={dir}>
      <body className="antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AppDirectionProvider dir={dir}>
            <Providers>
              <MixpanelInitializer>

                {children}

              </MixpanelInitializer>
            </Providers>
          </AppDirectionProvider>
        </NextIntlClientProvider>
        <TailwindBrowserRuntime />
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
