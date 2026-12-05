import Link from "next/link";
import { FreshLink } from "./fresh-link";

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <nav>
          <Link href="/">home</Link> | <Link href="/a">a</Link> | <FreshLink />
        </nav>
        {children}
      </body>
    </html>
  );
}
