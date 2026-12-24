import type { Metadata } from 'next';
import { IntroLanding } from '@/components/IntroLanding';

export const metadata: Metadata = {
  title: 'LRU Intern — ระบบจัดหาสถานที่ฝึกงานและสร้างเรซูเม่ คณะวิทยาศาสตร์และเทคโนโลยี มรภ.เลย',
  description:
    'แนะนำการใช้งานระบบจัดหาสถานที่ฝึกงาน 2 ชั้น จากฐานข้อมูลฝึกงานจริงของคณะฯ และประกาศเปิดรับใหม่ พร้อมระบบยื่นใบสมัครและสร้างเรซูเม่ A4',
};

export default function HomePage() {
  return <IntroLanding />;
}
