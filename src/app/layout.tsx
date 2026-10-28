import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CLOSOLI — closely, by Soli",
  description: "CLOSOLI — closely, by Soli. Create your own faceless 3D mannequin. Customize human proportions, skin, hair, and a wardrobe of textured dimensional clothing in CLOSOLI Studio.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
