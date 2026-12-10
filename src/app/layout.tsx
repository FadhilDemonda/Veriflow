import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ruang DTO | Form Request, UAT & Workspace Tim DTO",
  description:
    "Portal pengajuan request unit, review UAT via link, dan workspace pengerjaan & rekapan Tim DTO.",
};

const themeInitScript = `
(function(){
  try {
    var saved = localStorage.getItem('ruang-dto-theme');
    var theme = saved === 'light' || saved === 'dark' ? saved : 'light';
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen antialiased grid-canvas font-sans">{children}</body>
    </html>
  );
}
