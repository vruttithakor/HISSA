import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ToastProvider";
import { OfflineQueueProvider } from "@/components/OfflineQueueProvider";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });

export const metadata: Metadata = {
  title: "HISSA — Money talks. Friendship stays.",
  description:
    "Social group expense sharing, automatic debt simplification, group funds, recurring bills, personal lending, and travel expense management.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <body className="font-sans min-h-screen antialiased">
        <ThemeProvider>
          <ToastProvider>
            <OfflineQueueProvider>{children}</OfflineQueueProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
