import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./theme.css";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Natsuki Scholar — Academic Research Flow Workspace",
  description: "Không gian làm việc nghiên cứu học thuật tập trung (Khám phá từ khóa & Đọc hiểu tại chỗ không mất context)",
  icons: {
    icon: [
      { url: "/logos/natsuki-icon.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/logos/natsuki-icon.png",
    apple: "/logos/natsuki-icon.png",
  },
};

// Khôi phục chế độ Sáng/Tối trước khi vẽ trang để tránh nháy màu (mặc định: Sáng)
const THEME_BOOTSTRAP = `try{if(localStorage.getItem("natsuki_theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={beVietnamPro.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body className="font-sans bg-slate-50 text-slate-900 h-screen flex overflow-hidden antialiased">
        {children}
      </body>
    </html>
  );
}
