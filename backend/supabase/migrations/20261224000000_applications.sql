-- 기수별 모집 일정. 열려 있는 기수가 없으면 지원서를 받지 않는다
create table public.recruitments (
  cohort int primary key,
  opens_at timestamptz not null,
  closes_at timestamptz not null check (closes_at > opens_at),
  announced_at timestamptz -- 결과를 발표한 때. 불합격자 정보는 이때부터 30일 뒤 지운다
);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  cohort int not null references public.recruitments,
  status text not null default '접수' check (status in ('접수', '합격', '불합격')),
  name text not null,
  major text not null,
  student_id text not null,
  phone text not null,
  email text not null,
  parts text[] not null,
  activities text[] not null,
  activity_etc text,
  term text not null check (term in ('1학기', '1년')),
  idea text not null,
  github text,
  consented_at timestamptz not null default now(),
  unique (cohort, student_id)
);

-- 개인정보: 규칙(policy)을 하나도 두지 않아 공개용 키로는 읽기도 쓰기도 안 된다.
-- 접수 함수(비밀 키)와 수퍼베이스 관리 화면에서만 다룬다
alter table public.recruitments enable row level security;
alter table public.applications enable row level security;
revoke all on public.recruitments, public.applications from anon, authenticated;
grant select on public.recruitments to service_role;
grant insert on public.applications to service_role;

-- 불합격자 정보 자동 삭제
create function public.delete_rejected_applications() returns void
language sql security definer set search_path = '' as $$
  delete from public.applications a using public.recruitments r
  where r.cohort = a.cohort and a.status = '불합격' and r.announced_at < now() - interval '30 days';
$$;
revoke all on function public.delete_rejected_applications() from public, anon, authenticated, service_role;

create extension if not exists pg_cron;
select cron.schedule('delete-rejected-applications', '0 18 * * *', 'select public.delete_rejected_applications()'); -- 한국 시간 매일 새벽 3시
