// Local NLP Matching Engine (TF-IDF + Cosine Similarity)
// Runs locally in pure TypeScript (< 10ms, zero Cloud LLM API calls, $0 cost, PDPA-safe).

const THAI_AND_TECH_STOPWORDS = new Set([
  'และ',
  'หรือ',
  'ของ',
  'ใน',
  'ที่',
  'การ',
  'งาน',
  'ด้าน',
  'สำหรับ',
  'เพื่อ',
  'กับ',
  'โดย',
  'เป็น',
  'ได้',
  'ให้',
  'มี',
  'จาก',
  'ไป',
  'มา',
  'และอื่นๆ',
  'the',
  'and',
  'for',
  'with',
  'from',
  'that',
  'this',
  'into',
  'using',
]);

const TERM_SYNONYMS: Record<string, string> = {
  reactjs: 'react',
  'react.js': 'react',
  nextjs: 'next.js',
  nodejs: 'node.js',
  ts: 'typescript',
  js: 'javascript',
  postgres: 'sql',
  postgresql: 'sql',
  mysql: 'sql',
  database: 'sql',
  ฐานข้อมูล: 'sql',
  qgis: 'gis',
  arcgis: 'gis',
  แผนที่: 'gis',
  frontend: 'front-end',
  fullstack: 'full-stack',
  backend: 'back-end',
  developer: 'software',
  programmer: 'software',
  พัฒนาเว็บ: 'web',
  เว็บไซต์: 'web',
  ซอฟต์แวร์: 'software',
  คอมพิวเตอร์: 'computer',
  สารสนเทศ: 'it',
  เครือข่าย: 'network',
  ห้องปฏิบัติการ: 'lab',
  สิ่งแวดล้อม: 'environment',
};

/**
 * Tokenizes mixed Thai + English technical text into normalized tokens.
 * Splits Latin tech words cleanly and extracts overlapping 3-char Thai grams
 * alongside space-delimited Thai phrases so unsegmented Thai text matches reliably.
 */
export function tokenizeForNlp(rawText: string): string[] {
  const lower = rawText.toLowerCase();
  const segments = lower
    .replace(/[^a-z0-9ก-๙.#+\-/\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const tokens: string[] = [];
  for (const seg of segments) {
    const mapped = TERM_SYNONYMS[seg] ?? seg;
    if (mapped.length < 2 || THAI_AND_TECH_STOPWORDS.has(mapped)) continue;
    tokens.push(mapped);

    // For longer unsegmented Thai words (>= 6 chars), add 4-char shingles
    // so compound Thai terms (e.g. พัฒนาเว็บแอปพลิเคชัน) overlap cleanly.
    if (/^[ก-๙]{6,}$/.test(mapped)) {
      for (let i = 0; i <= mapped.length - 4; i += 2) {
        const gram = mapped.slice(i, i + 4);
        if (!THAI_AND_TECH_STOPWORDS.has(gram)) tokens.push(gram);
      }
    }
  }
  return tokens;
}

export interface TfIdfCorpus {
  docCount: number;
  docFreq: Map<string, number>;
}

/** Builds document-frequency index across all candidate documents. */
export function buildTfIdfCorpus(documents: string[]): TfIdfCorpus {
  const docFreq = new Map<string, number>();
  for (const doc of documents) {
    const uniqueTerms = new Set(tokenizeForNlp(doc));
    for (const term of uniqueTerms) {
      docFreq.set(term, (docFreq.get(term) ?? 0) + 1);
    }
  }
  return { docCount: Math.max(1, documents.length), docFreq };
}

function toTfIdfVector(text: string, corpus: TfIdfCorpus): Map<string, number> {
  const tokens = tokenizeForNlp(text);
  const tf = new Map<string, number>();
  for (const tok of tokens) {
    tf.set(tok, (tf.get(tok) ?? 0) + 1);
  }
  const vec = new Map<string, number>();
  const len = Math.max(1, tokens.length);
  for (const [term, count] of tf.entries()) {
    const df = corpus.docFreq.get(term) ?? 1;
    // Smooth IDF: log((N + 1) / (df + 1)) + 1
    const idf = Math.log((corpus.docCount + 1) / (df + 1)) + 1;
    vec.set(term, (count / len) * idf);
  }
  return vec;
}

/**
 * Computes Cosine Similarity in [0, 1] between queryText and docText
 * using TF-IDF weighting from the given corpus.
 */
export function computeTfIdfCosineSimilarity(
  queryText: string,
  docText: string,
  corpus: TfIdfCorpus,
): number {
  const vecA = toTfIdfVector(queryText, corpus);
  const vecB = toTfIdfVector(docText, corpus);
  if (vecA.size === 0 || vecB.size === 0) return 0;

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const [term, wA] of vecA.entries()) {
    normA += wA * wA;
    const wB = vecB.get(term);
    if (wB !== undefined) dot += wA * wB;
  }
  for (const wB of vecB.values()) {
    normB += wB * wB;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Math.max(0, Math.min(1, dot / denom));
}
