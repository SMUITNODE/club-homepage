// 실행: node --test backend/supabase/functions/apply/validate.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from './validate.ts';

const ok = { name: '홍길동', major: '컴퓨터공학부', sid: '2026000001', tel: '010-0000-0000', email: 'test@example.com', part: ['개발'], act: ['데모데이'], term: '1년', idea: '예시', github: '', agree: true };

test('올바른 지원서는 저장할 값으로 바뀐다', () => {
  const { row } = validate(ok);
  assert.equal(row?.phone, '01000000000');
  assert.equal(row?.github, null);
});
test('틀린 칸을 찾아낸다', () => {
  const cases: [string, unknown, string][] = [
    ['name', '  ', 'name'], ['sid', '20a', 'student_id'], ['tel', '123', 'phone'], ['email', 'a', 'email'],
    ['part', [], 'parts'], ['part', ['미정'], 'parts'], ['act', ['실서비스 기여'], 'activities'], ['act', ['직접 입력'], 'activity_etc'], ['term', '2년', 'term'],
    ['idea', '가'.repeat(501), 'idea'], ['github', 'https://example.com/a', 'github'], ['agree', 'true', 'agree'], ['name', { a: 1 }, 'name'],
  ];
  for (const [key, value, bad] of cases) assert.deepEqual(validate({ ...ok, [key]: value }).bad, [bad], key);
});
