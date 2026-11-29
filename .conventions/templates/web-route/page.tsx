'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface SampleItem {
  id: string;
  title: string;
}

/**
 * Template route unit (`sample-feature`).
 * Copy via `/add-unit` and replace `SampleFeature` with the target domain.
 */
export default function SampleFeaturePage() {
  const [items, setItems] = useState<SampleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        // Call typed helpers from `@/lib/` here instead of importing supabaseClient directly.
        if (active) setItems([]);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <p className="text-sm text-slate-500">กำลังโหลดข้อมูล...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <p className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{error}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Sample Feature</h1>
        <Link href="/main" className="text-sm font-medium text-blue-600 hover:underline">
          กลับหน้าหลัก
        </Link>
      </header>

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
          ยังไม่มีข้อมูล
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id} className="rounded-lg border border-slate-200 p-4 text-sm">
              {item.title}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
