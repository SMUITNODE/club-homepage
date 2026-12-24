import { createClient } from 'npm:@supabase/supabase-js@2';
import { validate } from './validate.ts';

// ponytail: 자동 반복 제출은 학번 중복만 막는다. 공개 접수를 켜기 전에 Turnstile 같은 봇 차단을 붙인다
const ORIGINS = ['https://sunmoonunivdev.github.io', 'http://localhost:4173', 'http://127.0.0.1:4173'];
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

Deno.serve(async (req) => {
  const origin = req.headers.get('origin') ?? '';
  const headers = { 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'content-type', ...(ORIGINS.includes(origin) && { 'Access-Control-Allow-Origin': origin }) };
  const reply = (status: number, message: string) => Response.json({ message }, { status, headers });

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return reply(405, '지원하지 않는 요청입니다.');
  if (!ORIGINS.includes(origin)) return reply(403, '허용되지 않은 주소입니다.');

  const raw = await req.text();
  let body;
  try { body = raw.length <= 10_000 && JSON.parse(raw); } catch { /* 아래에서 거른다 */ }
  if (!body || typeof body !== 'object') return reply(400, '지원서를 읽지 못했습니다.');
  const { row, bad } = validate(body);
  if (!row) { console.warn('검사에 걸린 칸', bad); return reply(400, '적은 내용을 다시 확인해 주세요.'); } // 지원자가 적은 값은 기록하지 않는다

  const now = new Date().toISOString();
  const open = await db.from('recruitments').select('cohort').lte('opens_at', now).gt('closes_at', now).order('cohort', { ascending: false }).limit(1);
  if (open.error) { console.error(open.error.code); return reply(500, '접수하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'); }
  if (!open.data.length) return reply(403, '지금은 모집 기간이 아닙니다.');

  const { error } = await db.from('applications').insert({ ...row, cohort: open.data[0].cohort });
  if (error?.code === '23505') return reply(409, '이미 지원서를 접수한 학번입니다.');
  if (error) { console.error(error.code); return reply(500, '접수하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'); }
  return reply(201, '접수했습니다.');
});
