import type { Metadata } from "next";
import "./base.css";
import { LanguageProvider } from "./language";
import { SoundscapeProvider } from "./soundscape";
import { ThemeProvider } from "./theme";

export async function generateMetadata(): Promise<Metadata> {
  // Share metadata must not trust arbitrary forwarded host/protocol headers.
  const origin = "https://liuker.space";

  return {
    metadataBase: new URL(origin),
    title: "LIUKER — Video Creator",
    description:
      "Film, motion design and AI/CGI work by LIUKER.",
    openGraph: {
      title: "LIUKER — Video Creator",
      description: "Selected moving-image work, process and experience.",
      type: "website",
      url: origin,
      images: [{ url: `${origin}/og.png`, width: 1536, height: 1024 }],
    },
    twitter: {
      card: "summary_large_image",
      title: "LIUKER — Video Creator",
      description: "Selected moving-image work, process and experience.",
      images: [`${origin}/og.png`],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('portfolio-theme');t=t==='light'||t==='dark'?t:'dark';document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t}catch(e){}",
          }}
        />
      </head>
      <body>
        <ThemeProvider>
          <LanguageProvider>
            <SoundscapeProvider>{children}</SoundscapeProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
