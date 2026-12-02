import { redirect } from 'next/navigation';

// ยุบรวมหน้าแก้ไขโปรไฟล์เข้ากับ /profile หน้าเดียวเพื่อไม่ให้ซ้ำซ้อน
export default function EditProfileRedirectPage() {
  redirect('/profile');
}
