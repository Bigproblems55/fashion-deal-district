import type { Metadata } from "next";
import localFont from "next/font/local";
import "@/assets/styles/globals.css";
import { APP_DESCRIPTION, APP_NAME, SERVER_URL } from '@/lib/constants'
import { themeNames } from '@/lib/themes';
import { ThemeProvider } from 'next-themes';
import {Sonner} from "@/components/ui/sonner"; // TOaster is deprecated now uses sonner

const inter = localFont({
  src: "../public/fonts/Inter_28pt-Regular.ttf",
  variable: "--font-inter",
  weight: "400",
  display: "swap",
});

const anton = localFont({
  src: "../public/fonts/Anton-Regular.ttf",
  variable: "--font-anton",
  weight: "400",
  display: "swap",
});

const bebas = localFont({
  src: "../public/fonts/BebasNeue-Regular.ttf",
  variable: "--font-bebas",
  weight: "400",
  display: "swap",
});

const oswald = localFont({
  src: "../public/fonts/Oswald-VariableFont_wght.ttf",
  variable: "--font-oswald",
  weight: "200 700",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    template: `%s | Sole Shoe Footwear`,
    default: APP_NAME
  },
  description: APP_DESCRIPTION,
  icons: { icon: '/images/whitebgLogo.webp', apple: '/images/whitebgLogo.webp' },
  metadataBase: new URL(SERVER_URL),
};

export default function RootLayout({ children }: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${anton.variable} ${bebas.variable} ${oswald.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased" suppressHydrationWarning>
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
