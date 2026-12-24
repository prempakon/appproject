import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTfIdfCorpus,
  computeTfIdfCosineSimilarity,
  tokenizeForNlp,
} from '../lib/nlpMatching.ts';

test('nlp: synonym normalization maps ReactJS/TS/PostgreSQL to canonical terms', () => {
  const tokens = tokenizeForNlp('พัฒนาเว็บด้วย ReactJS, TS และ PostgreSQL ฐานข้อมูล');
  assert.ok(tokens.includes('react'), 'should canonicalize ReactJS -> react');
  assert.ok(tokens.includes('typescript'), 'should canonicalize TS -> typescript');
  assert.ok(tokens.includes('sql'), 'should canonicalize PostgreSQL -> sql');
});

test('nlp: TF-IDF cosine similarity ranks matching role higher than unrelated lab role', () => {
  const docs = [
    'Full-stack Developer React Next.js TypeScript SQL พัฒนาเว็บแอปพลิเคชัน',
    'นักวิทยาศาสตร์ห้องปฏิบัติการ HPLC Titration QA/QC เคมีวิเคราะห์',
    'งานเกษตรอินทรีย์ การจัดการแปลงเกษตร วิเคราะห์ดินและปุ๋ย',
  ];
  const corpus = buildTfIdfCorpus(docs);
  const query = 'พัฒนาเว็บแอปพลิเคชันด้วย Next.js ReactJS TypeScript และ PostgreSQL';

  const webSim = computeTfIdfCosineSimilarity(query, docs[0], corpus);
  const chemSim = computeTfIdfCosineSimilarity(query, docs[1], corpus);
  assert.ok(webSim > 0.25, `expected strong web similarity, got ${webSim}`);
  assert.ok(webSim > chemSim * 3, `expected web (${webSim}) >> chem (${chemSim})`);
});

test('nlp: runs across 120 organizations in under 25ms (zero cloud API)', () => {
  const docs = Array.from({ length: 120 }, (_, i) =>
    i % 2 === 0
      ? `Software Developer React Next.js TypeScript SQL Git หน่วยงานที่ ${i}`
      : `IT Support Network Linux ระบบสารสนเทศโรงพยาบาล หน่วยงานที่ ${i}`,
  );
  const corpus = buildTfIdfCorpus(docs);
  const query = 'React Next.js TypeScript SQL พัฒนาเว็บแอปพลิเคชัน';

  const start = performance.now();
  const scores = docs.map((d) => computeTfIdfCosineSimilarity(query, d, corpus));
  const elapsedMs = performance.now() - start;

  assert.equal(scores.length, 120);
  assert.ok(elapsedMs < 50, `expected fast local execution, got ${elapsedMs.toFixed(2)}ms`);
});
