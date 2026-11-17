import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CLOSOLI — closely, by Soli",
  description:
    "Your after-hours fashion atelier. Style glossy white, black, and purple 3D mannequins with satin, leather, and knits, or import your own detailed GLB model into CLOSOLI Studio.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
