import { supabase } from './supabaseClient';

export interface FacultyItem {
  id: string;
  name: string;
  majors: { id: string; faculty_id: string; name: string }[];
}

export interface AdvisorDirectoryItem {
  id: string;
  name: string;
  email: string;
  faculty: string | null;
  major: string | null;
}

const DEFAULT_LRU_FACULTIES: { name: string; majors: string[] }[] = [
  {
    name: 'คณะวิทยาศาสตร์และเทคโนโลยี',
    majors: ['วิทยาการคอมพิวเตอร์', 'เทคโนโลยีสารสนเทศ', 'วิทยาศาสตร์สิ่งแวดล้อม', 'สาธารณสุขศาสตร์'],
  },
  {
    name: 'คณะวิทยาการจัดการ',
    majors: ['การบัญชี', 'การตลาดดิจิทัล', 'การบริหารธุรกิจ', 'นิเทศศาสตร์ดิจิทัล'],
  },
  {
    name: 'คณะครุศาสตร์',
    majors: ['คอมพิวเตอร์ศึกษา', 'ภาษาอังกฤษ', 'ประถมศึกษา'],
  },
  {
    name: 'คณะมนุษยศาสตร์และสังคมศาสตร์',
    majors: ['ภาษาไทย', 'รัฐประศาสนศาสตร์', 'การพัฒนาชุมชน'],
  },
  {
    name: 'คณะเทคโนโลยีอุตสาหกรรม',
    majors: ['วิศวกรรมการจัดการอุตสาหกรรม', 'เทคโนโลยีไฟฟ้าและอิเล็กทรอนิกส์'],
  },
];

const LOCAL_FACULTIES_KEY = 'lru_academic_faculties_v1';

function fallbackFaculties(): FacultyItem[] {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_FACULTIES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FacultyItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fall back to default LRU master data below.
    }
  }
  return DEFAULT_LRU_FACULTIES.map((f, fi) => {
    const fid = `seed-fac-${fi + 1}`;
    return {
      id: fid,
      name: f.name,
      majors: f.majors.map((m, mi) => ({
        id: `seed-maj-${fi + 1}-${mi + 1}`,
        faculty_id: fid,
        name: m,
      })),
    };
  });
}

function saveLocalFaculties(items: FacultyItem[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_FACULTIES_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors.
  }
}

export async function listFacultiesWithMajors(): Promise<{ items: FacultyItem[]; persistedInDb: boolean }> {
  const { data: facRows, error: facErr } = await supabase
    .from('faculties')
    .select('id,name')
    .order('name', { ascending: true });
  if (facErr || !facRows) {
    return { items: fallbackFaculties(), persistedInDb: false };
  }
  const { data: majRows, error: majErr } = await supabase
    .from('majors')
    .select('id,faculty_id,name')
    .order('name', { ascending: true });
  if (majErr) {
    return { items: fallbackFaculties(), persistedInDb: false };
  }
  const majors = (majRows ?? []) as { id: string; faculty_id: string; name: string }[];
  const items: FacultyItem[] = (facRows as { id: string; name: string }[]).map((f) => ({
    id: f.id,
    name: f.name,
    majors: majors.filter((m) => m.faculty_id === f.id),
  }));
  return { items: items.length > 0 ? items : fallbackFaculties(), persistedInDb: true };
}

export async function createFaculty(name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) throw new Error('กรุณาระบุชื่อคณะ');
  const { error } = await supabase.from('faculties').insert({ name: clean });
  if (error) {
    const current = fallbackFaculties();
    if (current.some((f) => f.name === clean)) throw new Error('มีคณะนี้อยู่แล้ว');
    saveLocalFaculties([...current, { id: `local-fac-${Date.now()}`, name: clean, majors: [] }]);
  }
}

export async function renameFaculty(facultyId: string, name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) throw new Error('กรุณาระบุชื่อคณะ');
  if (facultyId.startsWith('seed-') || facultyId.startsWith('local-')) {
    saveLocalFaculties(fallbackFaculties().map((f) => (f.id === facultyId ? { ...f, name: clean } : f)));
    return;
  }
  const { error } = await supabase.from('faculties').update({ name: clean }).eq('id', facultyId);
  if (error) throw error;
}

export async function deleteFaculty(facultyId: string): Promise<void> {
  if (facultyId.startsWith('seed-') || facultyId.startsWith('local-')) {
    saveLocalFaculties(fallbackFaculties().filter((f) => f.id !== facultyId));
    return;
  }
  const { error } = await supabase.from('faculties').delete().eq('id', facultyId);
  if (error) throw error;
}

export async function createMajor(facultyId: string, name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) throw new Error('กรุณาระบุชื่อสาขาวิชา');
  if (facultyId.startsWith('seed-') || facultyId.startsWith('local-')) {
    saveLocalFaculties(
      fallbackFaculties().map((f) =>
        f.id === facultyId
          ? { ...f, majors: [...f.majors, { id: `local-maj-${Date.now()}`, faculty_id: facultyId, name: clean }] }
          : f,
      ),
    );
    return;
  }
  const { error } = await supabase.from('majors').insert({ faculty_id: facultyId, name: clean });
  if (error) throw error;
}

export async function deleteMajor(majorId: string): Promise<void> {
  if (majorId.startsWith('seed-') || majorId.startsWith('local-')) {
    saveLocalFaculties(
      fallbackFaculties().map((f) => ({ ...f, majors: f.majors.filter((m) => m.id !== majorId) })),
    );
    return;
  }
  const { error } = await supabase.from('majors').delete().eq('id', majorId);
  if (error) throw error;
}

/** Infer faculty name from major when legacy profile rows only stored `major`. */
export function resolveFacultyForMajor(
  explicitFaculty: string | null | undefined,
  major: string | null | undefined,
  faculties: FacultyItem[],
): string {
  if (explicitFaculty && explicitFaculty.trim() && explicitFaculty !== '-') {
    return explicitFaculty.trim();
  }
  const cleanMajor = (major ?? '').trim();
  if (cleanMajor && cleanMajor !== '-') {
    const matched = faculties.find((f) => f.majors.some((m) => m.name === cleanMajor));
    if (matched) return matched.name;
  }
  return 'ไม่ระบุคณะ';
}

export async function listAdvisorsDirectory(): Promise<AdvisorDirectoryItem[]> {
  const rpcRes = await supabase.rpc('list_advisors_directory');
  if (!rpcRes.error && Array.isArray(rpcRes.data)) {
    return rpcRes.data as AdvisorDirectoryItem[];
  }
  const { data } = await supabase
    .from('profiles')
    .select('id,name,email,faculty,major')
    .eq('role', 'advisor')
    .order('name', { ascending: true });
  return (data ?? []) as AdvisorDirectoryItem[];
}
