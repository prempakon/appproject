import type { Metadata } from 'next';
import PostLoginDashboard from '../components/PostLoginDashboard';

export const metadata: Metadata = {
  title: 'LRU Portfolio — แพลตฟอร์มวิเคราะห์ทักษะและจับคู่อาชีพสำหรับทุกคน',
  description:
    'วิเคราะห์ทักษะ 6 มิติด้วย AI จับคู่งานจริงที่เหมาะสม และสร้างเรซูเม่พร้อม QR Code สาธารณะสำหรับคนหางานและผู้พัฒนาสายอาชีพทุกคน',
};

export default function HomePage() {
  return <PostLoginDashboard />;
}
