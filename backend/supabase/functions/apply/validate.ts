// 폼의 검사는 우회할 수 있어 서버에서 다시 본다. 규칙은 frontend/recruit.html과 맞춘다
const PARTS = ['기획', '디자인', '화면 개발', '서버 개발', '미정'];
const ACTS = ['팀 프로젝트', '실서비스 기여', '정기 세미나', '데모데이', '직접 입력'];

const text = (v: unknown, max: number, re = /./) => {
  const s = typeof v === 'string' ? v.trim() : '';
  return s && s.length <= max && re.test(s) ? s : null;
};
const picks = (v: unknown, from: string[]) =>
  Array.isArray(v) && v.length && v.every((x) => from.includes(x)) ? [...new Set<string>(v)] : null;

/** 저장할 값을 돌려준다. 하나라도 틀리면 틀린 칸의 이름을 돌려준다 */
export function validate(b: Record<string, unknown>) {
  const etc = Array.isArray(b.act) && b.act.includes('직접 입력');
  const row = {
    name: text(b.name, 30),
    major: text(b.major, 40),
    student_id: text(b.sid, 12, /^[0-9]+$/),
    phone: text(b.tel, 13, /^0[0-9]{1,2}-?[0-9]{3,4}-?[0-9]{4}$/)?.replaceAll('-', '') ?? null,
    email: text(b.email, 254, /^[^\s@]+@[^\s@]+$/),
    parts: picks(b.part, PARTS),
    activities: picks(b.act, ACTS),
    term: text(b.term, 3, /^(1학기|1년)$/),
    idea: text(b.idea, 500),
  };
  const bad = Object.entries(row).filter(([, v]) => v === null).map(([k]) => k);
  const activity_etc = etc ? text(b.actEtc, 50) : null;
  if (etc && !activity_etc) bad.push('activity_etc');
  const github = b.github ? text(b.github, 200, /^(https?:\/\/)?(www\.)?github\.com\/[A-Za-z0-9-]+(\/.*)?$/) : null;
  if (b.github && !github) bad.push('github');
  if (b.agree !== true) bad.push('agree');
  return bad.length ? { bad } : { row: { ...row, activity_etc, github } };
}
