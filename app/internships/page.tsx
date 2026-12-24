import type { Metadata } from 'next';
import { InternshipExplorer } from '@/components/InternshipExplorer';

export const metadata: Metadata = {
  title: 'หาที่ฝึกงาน',
  description:
    'ดูสถานที่ฝึกงานทั้งหมดได้ทันที หรือสลับไปโหมดจับคู่จากข้อมูลและทักษะของคุณ',
};

export default function InternshipsPage() {
  return <InternshipExplorer />;
}
