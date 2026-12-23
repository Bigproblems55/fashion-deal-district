import type { Metadata } from "next";
import localFont from "next/font/local";
import "@/assets/styles/globals.css";
import { APP_DESCRIPTION, APP_NAME, SERVER_URL } from '@/lib/constants'
import { themeNames } from '@/lib/themes';
import { ThemeProvider } from 'next-themes';
import {Sonner} from "@/components/ui/sonner"; // TOaster is deprecated now uses sonner

const montserrat = localFont({
  src: [
    { path: "../public/fonts/Montserrat-VariableFont_wght.ttf", weight: "100 900", style: "normal" },
    { path: "../public/fonts/Montserrat-Italic-VariableFont_wght.ttf", weight: "100 900", style: "italic" },
  ],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    template: `%s | Sole Shoe Footwear`,
    default: APP_NAME
  },
  description: APP_DESCRIPTION,
  icons: { icon: '/images/soleshoefootwearlogo.webp', apple: '/images/soleshoefootwearlogo.webp' },
  metadataBase: new URL(SERVER_URL),
};

export default function RootLayout({ children }: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${montserrat.className} antialiased`} suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          themes={themeNames}
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          {children}
          <Sonner />
        </ThemeProvider>
      </body>
    </html>
  );
}
