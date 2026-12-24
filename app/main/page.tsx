'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function MainRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/applications');
  }, [router]);

  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 text-sm font-semibold text-[var(--ink-2)]">
      กำลังนำทางไปยังหน้าใบสมัครและติดตามสถานะ...
    </main>
  );
}
