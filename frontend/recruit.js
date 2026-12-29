/* 모집 상태. 날짜 두 개만 적으면 모든 페이지의 문구와 버튼이 함께 바뀐다.
   예: OPENS = '2027-03-02T09:00+09:00', CLOSES = '2027-03-10T23:59+09:00'
   빈칸이면 모집 전이다. 모집 전 문구는 각 페이지에 적힌 그대로 보인다. */
const OPENS = '';
const CLOSES = '';

const stateAt = (opens, closes, now) => !opens || now < new Date(opens) ? 'before' : closes && now > new Date(closes) ? 'closed' : 'open';

// 이 컴퓨터에서는 주소 뒤에 ?recruit=open 이나 ?recruit=closed 를 붙여 미리 볼 수 있다
const local = /(^|\.)localhost$|^127\.0\.0\.1$/.test(location.hostname);
const recruitState = local && new URLSearchParams(location.search).get('recruit') || stateAt(OPENS, CLOSES, new Date());

// data-open, data-closed에 적은 문구로 바꾼다. 빈 문구면 숨긴다
for (const el of document.querySelectorAll('[data-open],[data-closed]')) {
  const text = el.dataset[recruitState];
  if (text !== undefined) { el.textContent = text; el.hidden = !text; }
}
if (OPENS && CLOSES) {
  const day = d => new Date(d).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', timeZone: 'Asia/Seoul' });
  for (const el of document.querySelectorAll('[data-period]')) el.textContent = `${day(OPENS)} ~ ${day(CLOSES)}`;
}
