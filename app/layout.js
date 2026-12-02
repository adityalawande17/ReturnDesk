import "./globals.css";

export const metadata = {
  title: "ReturnDesk",
  description: "A workspace for managing customer returns.",
};

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
