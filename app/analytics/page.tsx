import { redirect } from 'next/navigation';

// /analytics ถูกยุบรวมเข้ากับแดชบอร์ด /main แล้ว — redirect ลิงก์เก่า/บุ๊กมาร์ก
// ไม่ให้เจอ 404
export default function AnalyticsPage() {
  redirect('/main');
}
