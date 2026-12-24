import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { AdminStudentBlocker } from "@/components/AdminStudentBlocker";
import { ThemeProvider } from "@/context/ThemeContext";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const ibmPlexThai = IBM_Plex_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "LRU Intern — ระบบจัดหาสถานที่ฝึกงานและสร้างเรซูเม่ คณะวิทยาศาสตร์และเทคโนโลยี มรภ.เลย",
    template: "%s · LRU Intern",
  },
  description:
    "ระบบจัดหาสถานที่ฝึกงาน 2 ชั้น (ฐานข้อมูลฝึกงานจริงของคณะฯ และประกาศรับฝึกงานภายนอก) พร้อมระบบยื่นใบสมัคร ออกหนังสือราชการ และสร้างเรซูเม่ A4 สำหรับนักศึกษาคณะวิทยาศาสตร์และเทคโนโลยี มหาวิทยาลัยราชภัฏเลย",
};

const THEME_INIT_SCRIPT = `try{if(localStorage.getItem('lru-theme')==='dark'){document.documentElement.dataset.theme='dark';}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${ibmPlexThai.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <Navbar />
          <AdminStudentBlocker>{children}</AdminStudentBlocker>
        </ThemeProvider>
      </body>
    </html>
  );
}
