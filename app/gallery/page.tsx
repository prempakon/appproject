import { redirect } from 'next/navigation';

// /gallery ถูกยุบรวมเข้ากับส่วนคลังผลงานใน /main แล้ว — redirect ลิงก์เก่า/บุ๊กมาร์ก
// ไปยังส่วนคลังผลงานโดยตรงเพื่อไม่ให้ซ้ำซ้อน
export default function GalleryPage() {
  redirect('/main#portfolio-vault');
}
