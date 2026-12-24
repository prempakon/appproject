export interface ParsedSeniorCsvRow {
  name: string;
  province: string;
  major: string;
  year: number;
  skills: string[];
  allowance: string;
  mode: string;
}

export function parseSeniorCsv(text: string): {
  rows: ParsedSeniorCsvRow[];
  error?: string;
} {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      rows: [],
      error: 'ไฟล์ CSV ต้องมีหัวตารางและข้อมูลอย่างน้อย 1 แถว',
    };
  }

  const rows: ParsedSeniorCsvRow[] = [];
  for (const line of lines.slice(1)) {
    const cols = line
      .split(',')
      .map((c) => c.trim().replace(/^"|"$/g, ''));
    const name = cols[0] ?? '';
    if (!name) continue;
    const province = cols[1] || 'เลย';
    const major = cols[2] || 'วิทยาการคอมพิวเตอร์';
    const yearNum = Number.parseInt(cols[3] || '2568', 10);
    const year = Number.isFinite(yearNum) && yearNum > 2500 ? yearNum : 2568;
    const skills = (cols[4] || '')
      .split(/[|;/]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const allowance = cols[5] || 'สอบถามหน่วยงาน';
    const mode = cols[6] || 'เข้าสำนักงาน (Onsite)';

    rows.push({
      name,
      province,
      major,
      year,
      skills: skills.length > 0 ? skills : ['SQL', 'Git'],
      allowance,
      mode,
    });
  }

  if (rows.length === 0) {
    return { rows: [], error: 'ไม่พบแถวข้อมูลที่มีชื่อหน่วยงานในไฟล์ CSV' };
  }

  return { rows };
}

export function downloadSeniorCsvTemplate(): void {
  if (typeof window === 'undefined') return;
  const header = 'name,province,major,year,skills,allowance,mode';
  const sampleRows = [
    '"บริษัท เลยดิจิทัล โซลูชัน จำกัด","เลย","วิทยาการคอมพิวเตอร์","2568","React|TypeScript|SQL","เบี้ยเลี้ยง 300 บ./วัน","เข้าสำนักงาน (Onsite)"',
    '"โรงพยาบาลสมเด็จพระยุพราชด่านซ้าย","เลย","เทคโนโลยีสารสนเทศ","2568","Network|IT Support|SQL","หน่วยงานภาครัฐ","เข้าสำนักงาน (Onsite)"',
    '"สำนักงานสิ่งแวดล้อมภาคที่ 9 อุดรธานี","อุดรธานี","วิทยาศาสตร์สิ่งแวดล้อม","2568","GIS / QGIS|ตรวจวิเคราะห์น้ำ|EIA","หน่วยงานภาครัฐ","เข้าสำนักงาน (Onsite)"',
  ];
  const csv = `\uFEFF${[header, ...sampleRows].join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lru-senior-internships-template.csv';
  a.click();
  URL.revokeObjectURL(url);
}
