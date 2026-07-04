import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "URL to Video Generator",
  description: "Generate a short promo video from a website URL."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
