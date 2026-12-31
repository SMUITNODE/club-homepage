-- 홈페이지의 모집 단계(서류 검토, 면접, 최종 결과)에 맞춘다. 면접은 서류를 통과해 면접을 볼 사람이다
alter table public.applications drop constraint applications_status_check;
alter table public.applications add constraint applications_status_check check (status in ('접수', '면접', '합격', '불합격'));

-- 활동 이름이 바뀌었다
update public.applications set activities = array_replace(activities, '웹사이트 분석과 기여', '서비스 분석 및 기여')
where '웹사이트 분석과 기여' = any (activities);
