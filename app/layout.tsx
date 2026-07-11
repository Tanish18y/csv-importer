import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = { title: "GrowEasy | Smart CSV Import", description: "AI-powered CRM lead importer" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
