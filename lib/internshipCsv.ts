export interface ParsedSeniorCsvRow {
  name: string;
  province: string;
  major: string;
  year: number;
  skills: string[];
  allowance: string;
  mode: string;
}

export interface MergedCsvOrg {
  name: string;
  province: string;
  majors: string[];
  year: number;
  skills: string[];
  allowance: string;
  mode: string;
  seniorCount: number;
}

export interface CsvDuplicateSummary {
  mergedRows: MergedCsvOrg[];
  newCount: number;
  duplicateCount: number;
  duplicateNames: string[];
  collapsedFromRows: number;
}

/** Normalize Thai/English organization names so "บริษัท X จำกัด" matches "บจก. X". */
export function normalizeOrgKey(name: string): string {
  const stripped = name
    .toLowerCase()
    .trim()
    .replace(/บริษัท|บจก\.?|หจก\.?|จำกัด|\(มหาชน\)|มหาชน|co\.?,?\s*ltd\.?|ltd\.?|inc\.?/gi, '')
    .replace(/[\s.,()\-_/]+/g, '');
  return stripped || name.toLowerCase().trim().replace(/\s+/g, '');
}

export function unionUniqueStrings(a: string[], b: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...a, ...b]) {
    const clean = item.trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function dedupeCsvRows(rows: ParsedSeniorCsvRow[]): MergedCsvOrg[] {
  const map = new Map<string, MergedCsvOrg>();
  for (const row of rows) {
    const key = normalizeOrgKey(row.name);
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        name: row.name.trim(),
        province: row.province,
        majors: unionUniqueStrings([row.major], []),
        year: row.year,
        skills: unionUniqueStrings(row.skills, []),
        allowance: row.allowance,
        mode: row.mode,
        seniorCount: 1,
      });
      continue;
    }
    existing.majors = unionUniqueStrings(existing.majors, [row.major]);
    existing.skills = unionUniqueStrings(existing.skills, row.skills);
    existing.year = Math.max(existing.year, row.year);
    existing.seniorCount += 1;
    if (existing.allowance === 'สอบถามหน่วยงาน' && row.allowance !== 'สอบถามหน่วยงาน') {
      existing.allowance = row.allowance;
    }
    if (existing.province === 'เลย' && row.province && row.province !== 'เลย') {
      existing.province = row.province;
    }
  }
  return Array.from(map.values());
}

export function analyzeCsvDuplicates(
  rows: ParsedSeniorCsvRow[],
  existingPlaces: { tier: number; name: string }[],
): CsvDuplicateSummary {
  const mergedRows = dedupeCsvRows(rows);
  const existingKeys = new Set(
    existingPlaces.filter((p) => p.tier === 1).map((p) => normalizeOrgKey(p.name)),
  );
  const duplicateNames: string[] = [];
  let newCount = 0;
  for (const org of mergedRows) {
    if (existingKeys.has(normalizeOrgKey(org.name))) duplicateNames.push(org.name);
    else newCount += 1;
  }
  return {
    mergedRows,
    newCount,
    duplicateCount: duplicateNames.length,
    duplicateNames,
    collapsedFromRows: rows.length,
  };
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
