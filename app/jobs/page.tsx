'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function JobsRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/');
  }, [router]);

  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 text-sm font-semibold text-[var(--ink-2)]">
      กำลังนำทางไปยังหน้าสำรวจสถานที่ฝึกงาน...
    </main>
  );
}
