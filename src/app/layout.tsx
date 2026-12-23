import type { Metadata } from "next";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Agent Checkout", template: "%s - Agent Checkout" },
  description:
    "A test store that scores how AI agents handle checkout problems.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <footer className="container site-footer">
          Personal project with fake products and no real charges.
        </footer>
      </body>
    </html>
  );
}
