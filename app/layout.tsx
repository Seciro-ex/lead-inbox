import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Onest } from "next/font/google";
import Providers from "./providers";

const body = Onest({ variable: "--font-body", subsets: ["latin", "latin-ext"] });
const heading = Bricolage_Grotesque({ variable: "--font-heading", subsets: ["latin", "latin-ext"] });

export const metadata: Metadata = {
  title: "Piesaki konsultāciju",
  description: "Atstāj pieteikumu, un mēs tev piezvanīsim.",
};

export const viewport: Viewport = { themeColor: "#14213D" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="lv" className={`${body.variable} ${heading.variable}`}>
      <body>
        <AppRouterCacheProvider>
          <Providers>{children}</Providers>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
