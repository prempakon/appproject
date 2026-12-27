import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCsvDuplicates,
  dedupeCsvRows,
  normalizeOrgKey,
} from '../lib/internshipCsv.ts';

test('org-dedup: normalizeOrgKey matches Thai/English corporate affixes', () => {
  assert.equal(normalizeOrgKey('บริษัท แอ็กซอฟต์เทค จำกัด'), normalizeOrgKey('บจก. แอ็กซอฟต์เทค'));
  assert.equal(
    normalizeOrgKey('บริษัท กขค (มหาชน) จำกัด'),
    normalizeOrgKey('กขค มหาชน'),
  );
  assert.equal(normalizeOrgKey('ABC Tech Co., Ltd.'), normalizeOrgKey('ABC Tech'));
});

test('org-dedup: dedupeCsvRows collapses duplicate rows and merges majors/skills/count', () => {
  const merged = dedupeCsvRows([
    {
      name: 'บริษัท แอ็กซอฟต์เทค จำกัด',
      province: 'อุดรธานี',
      major: 'วิทยาการคอมพิวเตอร์',
      year: 2568,
      skills: ['React', 'TypeScript'],
      allowance: 'สอบถามหน่วยงาน',
      mode: 'Onsite',
    },
    {
      name: 'บจก. แอ็กซอฟต์เทค',
      province: 'อุดรธานี',
      major: 'เทคโนโลยีสารสนเทศ',
      year: 2569,
      skills: ['react', 'SQL'],
      allowance: '300 บ./วัน',
      mode: 'Onsite',
    },
    {
      name: 'บริษัท แอ็กซอฟต์เทค จำกัด',
      province: 'อุดรธานี',
      major: 'วิทยาการคอมพิวเตอร์',
      year: 2569,
      skills: ['Git'],
      allowance: 'สอบถามหน่วยงาน',
      mode: 'Onsite',
    },
  ]);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].seniorCount, 3);
  assert.equal(merged[0].year, 2569);
  assert.equal(merged[0].allowance, '300 บ./วัน');
  assert.deepEqual(merged[0].majors, ['วิทยาการคอมพิวเตอร์', 'เทคโนโลยีสารสนเทศ']);
  assert.deepEqual(merged[0].skills, ['React', 'TypeScript', 'SQL', 'Git']);
});

test('org-dedup: analyzeCsvDuplicates separates new vs existing Tier 1 organizations', () => {
  const summary = analyzeCsvDuplicates(
    [
      {
        name: 'บจก. แอ็กซอฟต์เทค',
        province: 'อุดรธานี',
        major: 'วิทยาการคอมพิวเตอร์',
        year: 2569,
        skills: ['React'],
        allowance: 'สอบถามหน่วยงาน',
        mode: 'Onsite',
      },
      {
        name: 'บริษัท ใหม่เอี่ยม จำกัด',
        province: 'เลย',
        major: 'เคมี',
        year: 2569,
        skills: ['HPLC'],
        allowance: 'สอบถามหน่วยงาน',
        mode: 'Onsite',
      },
    ],
    [{ tier: 1, name: 'บริษัท แอ็กซอฟต์เทค จำกัด' }],
  );

  assert.equal(summary.collapsedFromRows, 2);
  assert.equal(summary.newCount, 1);
  assert.equal(summary.duplicateCount, 1);
  assert.deepEqual(summary.duplicateNames, ['บจก. แอ็กซอฟต์เทค']);
});
