/* 3D 모형. <div class="model" data-model="이름"> 안에 그린다.
   net 네 활동 · team 서비스 만들기 · web 웹사이트 분석 · seminar · demo · join 1기 자리
   렌더러는 하나만 두고 모형마다 자기 캔버스로 옮겨 그린다. 움직임이 있을 때만 그린다. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const BLUE = '#2f5bff', TEAM = '#1f9df5', WEB = '#7a4dff', SEM = '#4257e0', DEMO = '#a07bff', WHITE = '#ffffff', PALE = '#c9d6ff', INK = '#1c2747';
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, f) => a + (b - a) * f;
const smooth = f => f * f * (3 - 2 * f), out = f => 1 - (1 - f) ** 4;
const V = (x, y, z) => new T.Vector3(x, y, z);

/* ---------- 재료와 부품 ---------- */
const plastic = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: .34, clearcoat: .6, clearcoatRoughness: .28, ...o });
const mesh = (geo, color, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, color.isMaterial ? color : plastic(color)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const ball = (r, c, ...p) => mesh(new T.SphereGeometry(r, 48, 32), c, ...p);
const box = (w, h, d, c, ...p) => mesh(new RoundedBoxGeometry(w, h, d, 5, Math.min(w, h, d) * .32), c, ...p);
const plate = (w, h, d, c, x = 0, y = 0, z = 0, r = Math.min(w, h) * .14) => { // 앞면이 +z를 보는 둥근 판. z는 뒷면 자리
  const s = new T.Shape(), a = w / 2, b = h / 2;
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2);
  s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
  const v = Math.min(.05, d * .3);
  return mesh(new T.ExtrudeGeometry(s, { depth: d - v * 2, bevelEnabled: true, bevelSize: v, bevelThickness: v, bevelOffset: -v, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, v), c, x, y, z);
};
const rod = (r, c) => { const m = mesh(new T.CylinderGeometry(r, r, 1, 20), c); m.receiveShadow = false; return m; }; // 가는 막대에 그림자가 지면 점선처럼 깨진다
const Y = V(0, 1, 0), dir = V(0, 0, 0);
const span = (m, a, b) => { dir.subVectors(b, a); const L = dir.length(); m.visible = L > .01; if (!m.visible) return; m.position.copy(a).addScaledVector(dir, .5); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(Y, dir.divideScalar(L)); };
const group = (...m) => new T.Group().add(...m);
const person = (c, x, z, turn = 0, y = 0) => { const g = group(mesh(new T.CapsuleGeometry(.36, .5, 8, 28), c, 0, .61, 0), ball(.29, c, 0, 1.52, 0)); g.position.set(x, y, z); g.rotation.y = turn; return g; };
const bubble = (c, dots, x, y, z, s = 1) => { const g = group(plate(1.3, .8, .24, c, 0, 0, -.12, .3), mesh(new T.ConeGeometry(.16, .36, 20).rotateZ(Math.PI * .86), c, -.3, -.46, 0)); for (const i of [-1, 0, 1]) g.add(ball(.085, dots, i * .29, 0, .13)); g.position.set(x, y, z); g.scale.setScalar(s); return g; };
const word = (text, r, wide, ink = WHITE) => { // 공 앞면에 붙는 글자
  const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const g = c.getContext('2d');
  g.font = `800 ${text.length > 3 ? 236 : 290}px "Pretendard Variable",Pretendard,sans-serif`; g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 172);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const tall = wide * .3125, m = new T.Mesh(new T.SphereGeometry(r * 1.004, 48, 16, Math.PI / 2 - wide / 2, wide, Math.PI / 2 - tall / 2, tall), new T.MeshBasicMaterial({ map, transparent: true }));
  return m;
};

/* ---------- 움직임: 조각이 위에서 떨어져 놓이고, 가리키면 떠오르고, 누르면 한 바퀴 돈다 ----------
   cast 조각마다 [모양, 자리, 각도, 크기, 누르면 갈 곳]
   drop 떨어지는 높이. 기본은 낮게 두고 커지며 내려앉아 위쪽 글에 잘리지 않는다
   slot { me, seat } 빈자리에 끼우는 조각과 그 자리. 끼우면 다른 조각에 물결이 퍼진다 */
const spinBy = new T.Quaternion(), flat = new T.Quaternion();
function play({ cast, slot, after, lift = .28, drop = 2.6, ...shot }) {
  const g = new T.Group(), pos = V(0, 0, 0);
  const set = cast.map(([m, p, turn = [0, 0, 0], s = 1, id], i) => { const o = { m, i, id, s, p: V(...p), q: new T.Quaternion().setFromEuler(new T.Euler(...turn)), up: 0, hop: 0 }; m.userData.piece = o; m.visible = false; g.add(m); return o; });
  const me = slot && set[slot.me], seat = slot && set[slot.seat].p;
  let life = calm.matches ? 9 : -1, snap = 0, seated = false, wave = 9;
  return {
    g, ...shot, want: 0, over: null, pick: set.map(o => o.m),
    enter() { if (life < 0) life = 0; },
    tap(o) { if (slot && (o === me || o.i === slot.seat)) { this.want = this.want ? 0 : 1; return; } if (!calm.matches) o.hop = 1; return o.id; },
    step(dt) {
      let busy = false; const tend = (v, to, n) => Math.abs(to - v) < .001 ? to : (busy = true, calm.matches ? to : mix(v, to, 1 - Math.exp(-dt * n)));
      if (life >= 0 && life < 2.6) { life += dt; busy = true; }
      if (wave < 2.4) { wave += dt; busy = true; }
      snap = tend(snap, this.want, 9); const fits = snap > .96; if (fits && !seated && !calm.matches) wave = 0; if (fits || snap < .5) seated = fits;
      for (const o of set) {
        o.m.visible = life >= 0; pos.copy(o.p); o.m.quaternion.copy(o.q); if (o === me) { pos.lerp(seat, snap); o.m.quaternion.slerp(flat, snap); }
        o.up = tend(o.up, this.over === o ? 1 : this.over && this.over === o.id ? 2.4 : 0, 12); if (o.hop > 0) { o.hop = Math.max(0, o.hop - dt * 1.4); busy = true; }
        const k = clamp((life - .1 - o.i * .06) / .8), w = slot ? wave - o.p.distanceTo(seat) * .07 : 9;
        pos.y += o.up * lift + (o.hop > 0 ? Math.sin((1 - o.hop) * Math.PI) * lift * 5 : 0) + (o !== me && w > 0 && w < 2 ? Math.exp(-3.2 * w) * Math.sin(w * 10) * .3 : 0) + (1 - k) ** 3 * drop;
        o.m.position.copy(pos); o.m.scale.setScalar(o.s * Math.max(.001, drop > 5 ? 1 : out(k))); if (o.hop > 0) o.m.quaternion.multiply(spinBy.setFromAxisAngle(Y, smooth(1 - o.hop) * Math.PI * 2));
      }
      after?.(set, life, snap); return busy;
    }
  };
}

/* ---------- 모형 ---------- */
/* 1기 자리: 떨어진 노드를 빈자리에 잇는다 */
function joinSet(dark) {
  const link = dark ? '#9db5ff' : PALE, zero = V(0, 0, 0), to = V(2.35, .75, .1), hub = ball(1.2, dark ? WHITE : BLUE), web = group(hub), arm = rod(.12, link), near = to.clone().multiplyScalar(.62), tip = V(0, 0, 0);
  hub.add(word('ITNODE', 1.2, 1.72, dark ? BLUE : WHITE)); web.add(arm);
  const dots = [[-2.3, 1.35, .2, .62, TEAM], [-2.35, -1.3, .3, .7, dark ? '#c3d1ff' : DEMO], [.35, -2.25, -.2, .5, dark ? '#86a2ff' : WEB]].map(([x, y, z, q, c]) => { const k = rod(.12, link); span(k, zero, V(x, y, z)); web.add(k); return [ball(q, c), [x, y, z]]; });
  const ghost = mesh(new T.SphereGeometry(.9, 40, 28), new T.MeshPhysicalMaterial({ color: dark ? WHITE : BLUE, transparent: true, opacity: .16, roughness: .2, depthWrite: false })), ring = mesh(new T.TorusGeometry(.92, .035, 12, 64), plastic(dark ? WHITE : BLUE, { transparent: true }));
  ghost.castShadow = ring.castShadow = false; const me = ball(.86, '#0c2080'); me.add(word('1기', .86, 2.7));
  return {
    hub: [web, [0, 0, 0]], dots, seat: [group(ghost, ring), to.toArray()], me: [me, [3.75, 2.25, .5], [.1, -.16, -.1]],
    after(set, life, s) { span(arm, zero, tip.lerpVectors(near, to, s)); ring.scale.setScalar(1 + s * .12); ring.material.opacity = 1 - s; ghost.visible = s < .9; }
  };
}

const F = -2, PLAIN = '#eef1fb'; // 바닥 높이, 흰 사람
const man = (c, x, z, s = 1, y = 0) => [person(c, 0, 0), [x, F + y, z], [0, 0, 0], s], say = (c, dots, x, y, z, s) => [bubble(c, dots, 0, 0, 0), [x, F + y, z], [0, 0, 0], s];

const build = {
  /* 네 활동: 가운데 ITNODE에서 활동 넷으로 이어진다 */
  net() {
    const hub = ball(1.35, BLUE); hub.add(word('ITNODE', 1.35, 1.72));
    const emblem = {
      team: c => group(plate(.5, .5, .2, WHITE, -.29, -.27, 0, .1), plate(.5, .5, .2, WHITE, .29, -.27, 0, .1), plate(.5, .5, .2, WHITE, -.29, .31, 0, .1), plate(.5, .5, .2, PALE, .4, .42, .12, .1)),
      web: c => { const h = mesh(new T.CapsuleGeometry(.085, .4, 6, 16), WHITE, .39, -.39, .08); h.rotation.z = Math.PI / 4; return group(mesh(new T.TorusGeometry(.36, .09, 16, 48), WHITE, -.06, .08, .08), h); },
      seminar: c => bubble(WHITE, c, 0, .05, .1, .86),
      demoday: c => { const s = new T.Shape(); s.moveTo(-.15, -.21); s.lineTo(.24, 0); s.lineTo(-.15, .21); return group(plate(1.14, .8, .18, WHITE, 0, 0, 0, .16), mesh(new T.ExtrudeGeometry(s, { depth: .05, bevelSize: .03, bevelThickness: .03 }), c, 0, 0, .16)); }
    };
    const nodes = [['team', TEAM, -2.75, 1.5, .3, .88, [[-1.35, .75, -.5, .24], [-.35, 1.35, .1, .17]]], ['web', WEB, 2.8, 1.62, -.4, .84, [[1.3, .55, .3, .2], [.35, 1.3, -.4, .26]]],
      ['seminar', SEM, 2.45, -1.85, .5, .92, [[1.5, -.35, -.3, .25], [.7, -1.25, .3, .16]]], ['demoday', DEMO, -2.6, -1.75, -.2, .8, [[-1.3, -.2, .3, .18], [-.55, -1.2, -.3, .24]]]].map(([id, c, x, y, z, r, kids]) => {
      const n = group(ball(r, c)), e = emblem[id](c), small = kids.map(([a, b, d, q]) => ({ to: V(a, b, d), ball: ball(q, q > .2 ? c : PALE), rod: rod(.045, PALE) }));
      const face = V(-x, -y, 14).normalize(); e.position.copy(face).multiplyScalar(r * .9); e.quaternion.setFromUnitVectors(V(0, 0, 1), face); e.scale.setScalar(r * .92); n.add(e);
      small.forEach(k => n.add(k.ball, k.rod)); return { small, link: rod(.13, PALE), piece: [n, [x, y, z], [0, 0, 0], 1, id] };
    });
    const zero = V(0, 0, 0), tip = V(0, 0, 0);
    const m = play({
      fit: [9.3, 7.1], view: [0, .02], look: [0, -.12, 0], lift: .16, drop: 9, cast: [[hub, [0, 0, 0]], ...nodes.map(o => o.piece)],
      after(set, life) { // 공이 놓인 다음 막대와 작은 공이 뻗는다
        nodes.forEach((o, i) => {
          const at = set[i + 1].m.position, hubAt = set[0].m.position; span(o.link, hubAt, tip.lerpVectors(hubAt, at, smooth(clamp((life - .95 - i * .06) / .35))));
          const k = out(clamp((life - 1.25 - i * .08) / .5)); o.small.forEach(s => { s.ball.position.copy(s.to).multiplyScalar(k); s.ball.scale.setScalar(Math.max(.001, k)); span(s.rod, zero, s.ball.position); });
        });
      }
    });
    m.g.add(...nodes.map(o => o.link)); return m;
  },

  /* 서비스 만들기: 0 기획, 1 디자인, 2 개발, 3 출시. 화면에 있는 동안 되풀이한다 */
  team() {
    const g = new T.Group(), F = -2.15, hinge = new T.Group(); g.add(hinge);
    const frame = plate(6.2, 4.1, .26, WHITE, 0, 2.05, -.26, .28); hinge.add(frame);
    const paper = new T.Color('#eef2fb');
    // [폭, 높이, 색, x, y, 두께, 기획 때 흐트러진 자리와 각도, 위에 얹는 모양]
    const P = [[5.7, .44, BLUE, 0, 1.66, .16, [.1, .05, .03]], [3.35, 1.62, TEAM, -1.17, .42, .2, [-.12, .1, -.06]], [2.1, 1.62, PALE, 1.79, .42, .2, [.3, -.12, .1]],
      [1.75, 1.1, '#e3eaff', -1.97, -1.16, .18, [-.2, -.05, .12]], [1.75, 1.1, '#e3eaff', 0, -1.16, .18, [.08, -.16, -.09]], [1.75, 1.1, BLUE, 1.97, -1.16, .18, [.22, .08, .07]]].map(([w, h, c, x, y, d, off], i) => {
      const m = plate(w, h, d, c, 0, 0, 0, Math.min(.18, h * .3)), full = new T.Color(c);
      const line = (a, b, L, q, k) => m.add(plate(L, q, .05, k, a, b, d, q / 2));
      if (i === 0) for (const k of [0, 1, 2]) m.add(mesh(new T.SphereGeometry(.075, 20, 14), WHITE, -2.55 + k * .24, 0, d));
      if (i === 1) { m.add(ball(.3, WHITE, -1.02, .3, d + .02)); line(.5, .38, 1.5, .17, WHITE); line(.28, .05, 1.06, .13, '#bfe3ff'); line(-.62, -.45, 1.5, .34, INK); }
      if (i === 2) [.42, .72, 1.05].forEach((q, k) => m.add(box(.34, q, .2, [TEAM, BLUE, INK][k], -.55 + k * .55, -.6 + q / 2, d + .06)));
      if (i === 3 || i === 4) { line(-.28, .22, .9, .15, i === 3 ? BLUE : TEAM); line(-.1, -.06, 1.26, .1, '#b8c6ee'); line(-.24, -.28, .98, .1, '#b8c6ee'); }
      if (i === 5) { line(0, .16, 1.1, .16, WHITE); line(0, -.2, .74, .13, PALE); }
      hinge.add(m); return { m, full, x, y: y + 2.05, off, i };
    });
    const people = [[TEAM, [[-3.9, .7], [-4.1, .8], [-4.3, .8], [-4.35, 1.1]]], [BLUE, [[3.9, .7], [4.1, .8], [4.2, 1.1], [4.25, 1.3]]], [INK, [[3.4, -1], [3.7, -.6], [5.4, .5], [5.4, .6]]]].map(([c, at]) => { const m = person(c, 0, 0); g.add(m); return { m, at }; });
    const server = group(...[0, 1, 2].map(k => { const s = box(1.35, .5, 1.1, k === 1 ? BLUE : INK, 0, .27 + k * .56, 0); s.add(ball(.06, WHITE, -.45, 0, .55), ball(.06, TEAM, -.25, 0, .55)); return s; })), wire = rod(.07, PALE);
    server.position.set(-5.7, F, -.9); g.add(server, wire);
    const users = [[-5, 2, -.4, .42, TEAM], [-6.5, .75, .3, .3, PALE], [-3.8, 3, -.7, .26, BLUE], [4.9, 1.95, -.3, .46, BLUE], [6.5, .85, .2, .34, TEAM], [3.7, 3.05, -.6, .24, PALE], [5.5, 3.1, -.5, .22, INK]].map(([x, y, z, r, c]) => { const u = { b: ball(r, c), r: rod(.055, PALE), at: V(x, y, z), from: V(Math.sign(x) * 3, y > 2.5 ? 1.7 : .6, -.13) }; g.add(u.b, u.r); return u; });
    const at = (list, s) => { const a = Math.min(2, Math.floor(s)); return mix(list[a], list[a + 1], smooth(clamp(s - a))); };
    const show = (o, k) => { o.visible = k > .01; o.scale.setScalar(Math.max(.01, k)); };
    let s = 3, want = 3, timer = 0, demo = false; const a = V(0, 0, 0), b = V(0, 0, 0);
    return {
      g, fit: [14.2, 6.6], view: [-.16, .2], look: [0, .45, 0], floor: F, seen: false,
      go(n, byHand) { if (byHand) { demo = !calm.matches; timer = 8; } want = n; // 직접 고르면 8초 머문 뒤 다시 이어 간다
        this.told?.(n); if (calm.matches) s = n; },
      enter() { if (this.seen || calm.matches) return; this.seen = true; s = want = 0; demo = true; timer = .7; this.told?.(0); },
      step(dt) {
        const rest = Math.abs(want - s) < 1e-4;
        if (!rest) s += clamp(want - s, -dt / .3, dt / .85); // 처음으로 돌아갈 때는 빠르게 접는다
        if (rest && demo && (timer -= dt) < 0) { this.go((want + 1) % 4); timer = [.9, .55, .55, 2.6][want]; } // 출시까지 보이고 처음부터 되풀이한다
        hinge.position.set(0, F + at([.28, .3, .1, .1], s), at([1.35, 1, .1, 0], s)); hinge.rotation.x = at([-1.36, -.92, -.1, 0], s);
        for (const p of P) {
          const mess = at([1, .25, 0, 0], s), k = smooth(clamp((s - .15 - p.i * .07) / .5));
          p.m.position.set(p.x + p.off[0] * mess, p.y + p.off[1] * mess, at([.02, 1.05 + (p.i % 3) * .32, .75 + (p.i % 3) * .3, 0], s)); p.m.rotation.z = p.off[2] * mess;
          p.m.material.color.lerpColors(paper, p.full, k);
        }
        for (const p of people) { p.m.position.set(at(p.at.map(q => q[0]), s), F, at(p.at.map(q => q[1]), s)); }
        const on = smooth(clamp((s - 1.35) / .6)); show(server, on); if (on > .5) span(wire, a.set(-5.05, F + .85, -.7), b.set(mix(-5.05, -3.05, clamp(on * 2 - 1)), F + .85, -.13)); else wire.visible = false;
        users.forEach((u, i) => { const k = out(clamp((s - 2.35 - i * .05) / .35)); u.b.position.lerpVectors(u.from, u.at, k); show(u.b, k); span(u.r, u.from, u.b.position); });
        return !rest || demo;
      }
    };
  },

  /* 웹사이트 분석: 화면, 서버, 데이터를 벌려 본다 */
  web() {
    const g = new T.Group(), L = new T.Group(); L.rotation.x = -Math.PI / 2; g.add(L);
    const top = group(plate(6.6, 4.4, .24, WHITE, 0, 0, 0, .3)), mid = group(plate(6.6, 4.4, .24, '#ddd4ff', 0, 0, 0, .3)), low = group(plate(6.6, 4.4, .24, INK, 0, 0, 0, .3)); L.add(top, mid, low);
    const on = (g2, w, h, d, c, x, y) => { const m = plate(w, h, d, c, x, y, .24, Math.min(.16, Math.min(w, h) * .35)); g2.add(m); return m; };
    on(top, 6, .5, .16, '#ebe6ff', 0, 1.72); [0, 1, 2].forEach(i => top.add(ball(.09, WEB, -2.7 + i * .28, 1.72, .42)));
    on(top, 3.5, 1.7, .42, WEB, -1.25, .42); const h = on(top, 1.9, .24, .12, WHITE, -1.72, .72); h.position.z = .66; const h2 = on(top, 1.2, .18, .1, '#cbb9ff', -2.05, .32); h2.position.z = .66;
    on(top, 2.15, 1.7, .26, '#ebe6ff', 1.9, .42); [.9, .5, .1].forEach((y, i) => { const m = on(top, [1.6, 1.2, 1.45][i], .17, .08, '#b9a6ff', 1.9 - [0, .2, .07][i], y); m.position.z = .5; });
    [-2.05, 0, 2.05].forEach((x, i) => on(top, 1.8, 1, [.5, .3, .22][i], [BLUE, '#ebe6ff', WEB][i], x, -1.35));
    const N = [[-2.2, 1.1], [.1, 1.3], [2.3, .7], [-1.5, -1.1], [1.1, -1.2]].map(([x, y], i) => { mid.add(ball(.42, i % 2 ? BLUE : WEB, x, y, .56)); return V(x, y, .56); });
    [[0, 1], [1, 2], [0, 3], [1, 4], [3, 4], [2, 4]].forEach(([p, q]) => { const r = rod(.075, WHITE); span(r, N[p], N[q]); mid.add(r); });
    const drum = (x, y, c) => { for (let i = 0; i < 3; i++) low.add(mesh(new T.CylinderGeometry(.62, .62, .26, 40).rotateX(Math.PI / 2), i === 1 ? WHITE : c, x, y, .4 + i * .3)); };
    drum(-2.2, .9, WEB); drum(-.5, -1, BLUE); for (let i = 0; i < 5; i++) on(low, [2.3, 1.7, 2.1, 1.4, 1.9][i], .3, .14, i === 0 ? WEB : '#46557f', 1.95 - [0, .3, .1, .45, .2][i], 1.45 - i * .62);
    const wires = [[-2.2, 1.1, 1], [2.3, .7, 1], [-2.2, .9, 0], [-.5, -1, 0]].map(([x, y, k]) => { const r = rod(.06, '#a893ff'); L.add(r); return { r, x, y, k }; });
    const lens = group(mesh(new T.TorusGeometry(.86, .13, 20, 56), BLUE), mesh(new T.CircleGeometry(.8, 48), new T.MeshPhysicalMaterial({ color: '#dfe8ff', transparent: true, opacity: .34, roughness: .05, side: T.DoubleSide }))), grip = mesh(new T.CapsuleGeometry(.15, .95, 8, 20), INK, .98, -.98, 0);
    grip.rotation.z = Math.PI / 4; lens.children[1].castShadow = false; lens.add(grip); L.add(lens);
    let s = calm.matches ? 1 : 0; const a = V(0, 0, 0), b = V(0, 0, 0), z = [0, 0, 0];
    return {
      g, fit: [9.4, 9.6], view: [.5, .4], look: [-.1, .1, 0], floor: -3.55, sun: [.6, 16, 2.4], open: calm.matches ? 1 : 0,
      tags: { top: () => V(-3.3, z[0] + .1, 2.2), mid: () => V(-3.3, z[1] + .1, 2.2), low: () => V(-3.3, z[2] + .1, 2.2) },
      enter() { this.open = 1; },
      step(dt) {
        const busy = Math.abs(this.open - s) > .001; s = busy ? mix(s, this.open, calm.matches ? 1 : 1 - Math.exp(-dt * 2.6)) : this.open;
        const gap = mix(1.05, 3.05, s); z[0] = gap - .1; z[1] = -.1; z[2] = -gap - .1; top.position.z = z[0]; mid.position.z = z[1]; low.position.z = z[2];
        wires.forEach(w => w.k ? span(w.r, a.set(w.x, w.y, z[1] + .6), b.set(w.x, w.y, z[0])) : span(w.r, a.set(w.x, w.y, z[2] + 1), b.set(w.x, w.y, z[1])));
        lens.position.set(1.75, .2, z[0] + mix(.9, 1.35, s)); lens.rotation.set(.12, .16, 0); return busy;
      }
    };
  },

  /* 세미나: 막힌 문제를 발표하고 묻는다 */
  seminar() {
    const floorPlate = plate(7.4, 2.5, .3, '#e4e9ff', 0, 0, 0, .3); floorPlate.rotation.x = -Math.PI / 2;
    const screen = group(plate(5.6, 3.3, .22, SEM, 0, 0, 0, .24), plate(2.6, .24, .08, WHITE, -1.2, 1.15, .22, .12), plate(1.7, .16, .06, PALE, -1.65, .78, .22, .08), ...[1.75, 1.4, .95, .45].map((h, i) => box(.62, h, .42, i === 3 ? WHITE : '#8fa0ff', -1.9 + i * .92, -1.3 + h / 2, .36)),
      ball(.24, WHITE, 1.75, .85, .3), plate(1, .15, .06, PALE, 1.75, .3, .22, .07), plate(.7, .15, .06, PALE, 1.6, 0, .22, .07), box(.16, .7, .16, INK, -1.7, -1.7, .05), box(.16, .7, .16, INK, 1.7, -1.7, .05));
    const podium = group(box(1, .95, .55, WHITE), plate(.5, .28, .05, BLUE, 0, .08, .27, .06));
    return play({
      floor: F, fit: [9.6, 6.7], view: [-.22, .42], look: [-.2, -.05, .2],
      cast: [[group(floorPlate), [0, F, -.9]], [screen, [-.7, F + 2.25, -1.8]], [podium, [3, F + .77, -.3]], man(BLUE, 3.05, -1.1, 1, .28),
        man(SEM, -3.1, 1.3, .86), man(PLAIN, -1.55, 1.45, .86), man(INK, 0, 1.35, .86), man(PLAIN, 1.5, 1.5, .86), man(BLUE, -2.35, 2.5, .86), man(PLAIN, -.75, 2.6, .86), man(SEM, .85, 2.55, .86),
        say(WHITE, SEM, -3.95, 2.35, 1.3, .9), say(BLUE, WHITE, 3.55, 3, -.7, .95)]
    });
  },

  /* 데모데이: 만든 것을 직접 써 보고 의견을 준다 */
  demo() {
    const stands = group(...[[-1.9, -.6, 1.75, 0, .9, DEMO], [-1.9, -.6, 1.5, .8, 1.02, WHITE], [2.35, -.3, 1.15, 0, 1.35, BLUE], [2.35, -.3, .95, 1.2, 1.47, WHITE]].map(([x, z, q, lo, hi, c]) => mesh(new T.CylinderGeometry(q, q, hi - lo, 56), c, x, (lo + hi) / 2, z)));
    const lap = group(plate(2.5, 1.65, .12, INK, 0, 0, 0, .14), plate(2.28, 1.43, .05, '#efeaff', 0, 0, .12, .09), plate(1.05, .72, .1, DEMO, -.5, .22, .16, .08), plate(.8, .72, .1, BLUE, .58, .22, .16, .08), plate(1.98, .22, .08, WHITE, 0, -.38, .16, .09), ball(.15, WHITE, -.5, .25, .28));
    lap.position.set(0, .96, -.45); lap.rotation.x = -.2; const base = plate(2.5, 1.45, .14, '#d9d2f5', 0, 0, 0, .14); base.add(plate(1.9, .62, .05, INK, 0, .22, .14, .07)); base.rotation.x = -Math.PI / 2; base.position.set(0, 0, .4);
    const phone = group(plate(1.15, 2.25, .18, INK, 0, 0, 0, .2), plate(1, 2.08, .04, WHITE, 0, 0, .18, .14), plate(.82, .74, .1, BLUE, 0, .52, .21, .1), plate(.82, .3, .08, '#d9d2f5', 0, -.12, .21, .09), plate(.82, .3, .08, '#d9d2f5', 0, -.5, .21, .09), plate(.5, .2, .1, DEMO, 0, -.84, .21, .09));
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const pen = c.getContext('2d'); // 깃발 글자
    pen.font = '800 176px "Pretendard Variable",Pretendard,sans-serif'; pen.fillStyle = WHITE; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText('DEMO DAY', 512, 138);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const text = new T.Mesh(new T.PlaneGeometry(4.6, 1.15), new T.MeshBasicMaterial({ map, transparent: true })); text.position.set(0, 4.55, .31);
    const banner = group(plate(4.9, 1.35, .3, BLUE, 0, 4.55, 0, .2), text, ...[-2.05, 2.05].map(x => mesh(new T.CylinderGeometry(.09, .09, 4.1, 20), INK, x, 2.05, .12)));
    return play({
      floor: F, fit: [10.1, 7], view: [.12, .3], look: [0, .4, 0],
      cast: [[stands, [0, F, 0]], [banner, [.1, F, -2.5]], [group(lap, base), [-1.9, F + 1.04, -.6]], [phone, [2.35, F + 2.6, -.35], [-.12, -.28, 0]],
        man(DEMO, -3.95, .5), man(PLAIN, -2.75, 1.7), man(INK, -.75, 1.5), man(BLUE, .55, .1), man(PLAIN, 1.45, 1.8), man(DEMO, 3.55, 1.2), man(INK, 4, -.4),
        say(WHITE, DEMO, -3.9, 2.75, .5, .95), say(BLUE, WHITE, .85, 2.6, .2, .8), say(WHITE, BLUE, 3.8, 2.72, .9, .9)]
    });
  },

  join(el) { const j = joinSet(el.dataset.tone === 'blue'); return play({ fit: [8.9, 6.9], view: [-.12, .04], look: [.85, .1, 0], slot: { me: 5, seat: 4 }, after: j.after, cast: [j.hub, ...j.dots, j.seat, j.me] }); }
};

/* ---------- 그리기 ---------- */
const els = [...document.querySelectorAll('[data-model]')];
async function start() {
  await Promise.race([document.fonts.load('800 40px "Pretendard Variable"', 'ITNODE1기 DEMO DAY'), new Promise(r => setTimeout(r, 2000))]).catch(() => {});
  const gl = new T.WebGLRenderer({ antialias: true, alpha: true }); gl.setPixelRatio(1); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setScissorTest(true);
  const env = new T.PMREMGenerator(gl).fromScene(new RoomEnvironment(), .04).texture;
  let W = 0, H = 0, loop = 0, last = 0, sharp = 2, slow = 0, busyFor = 0; const views = new Map(), shown = new Set(), look = { x: 0, y: 0 }, fine = matchMedia('(hover:hover) and (pointer:fine)');

  function make(el) {
    const m = build[el.dataset.model](el), scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 120), cv = document.createElement('canvas'), v = { el, m, scene, cam, cv, ctx: cv.getContext('2d'), yaw: 0, pitch: 0, drag: null, on: false, k: 1 };
    scene.environment = env; scene.environmentIntensity = .62; scene.add(m.g, new T.HemisphereLight(0xffffff, 0xd6e0ff, .55));
    const sun = new T.DirectionalLight(0xffffff, 1.55), R = Math.max(...m.fit) * .62; sun.position.set(...(m.sun || [-5, 11, 9])); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 6; sun.shadow.normalBias = .04; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 40 }); scene.add(sun);
    if (m.floor !== undefined) { const f = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShadowMaterial({ color: 0x20306b, opacity: .17 })); f.rotation.x = -Math.PI / 2; f.position.y = m.floor; f.receiveShadow = true; scene.add(f); }
    cv.setAttribute('aria-hidden', 'true'); el.append(cv); v.tags = [...el.querySelectorAll('.tag')].map(t => [t, m.tags?.[t.dataset.at]]);
    views.set(el, v); size(v); hands(v); if (shown.has(el)) m.enter?.(); return v;
  }
  function size(v) { const k = Math.min(devicePixelRatio || 1, sharp), w = Math.round(v.el.clientWidth * k), h = Math.round(v.el.clientHeight * k); if (!w || !h) return; v.k = k; v.cv.width = w; v.cv.height = h; if (w > W || h > H) { W = Math.max(W, w); H = Math.max(H, h); gl.setSize(W, H, false); } v.dirty = true; wake(); }

  const p = V(0, 0, 0);
  function draw(v) {
    const { m, cam, cv } = v, w = cv.width, h = cv.height, t = Math.tan(cam.fov * Math.PI / 360), c = m.look || [0, 0, 0];
    cam.aspect = w / h; const r = Math.max(m.fit[1] / 2 / t, m.fit[0] / 2 / t / cam.aspect), az = m.view[0], el = m.view[1];
    cam.position.set(c[0] + Math.sin(az) * Math.cos(el) * r, c[1] + Math.sin(el) * r, c[2] + Math.cos(az) * Math.cos(el) * r); cam.lookAt(...c); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    m.g.rotation.set(v.pitch, v.yaw, 0); gl.setViewport(0, 0, w, h); gl.setScissor(0, 0, w, h); gl.render(v.scene, cam);
    v.ctx.clearRect(0, 0, w, h); v.ctx.drawImage(gl.domElement, 0, H - h, w, h, 0, 0, w, h); v.el.classList.add('live');
    for (const [tag, at] of v.tags) if (at) { p.copy(at()).applyEuler(m.g.rotation).project(cam); tag.style.transform = `translate(${(p.x + 1) / 2 * w / v.k}px,${(1 - p.y) / 2 * h / v.k}px) translate(-50%,-50%)`; }
  }
  function frame(ms) {
    const dt = clamp((ms - last) / 1000, 0, .2); last = ms; let busy = false; // 첫 장의 시각은 wake()보다 이를 수 있어 0에서 막는다
    if (busyFor > 3 && dt > .045 && ++slow > 8 && sharp > 1) { sharp = 1; slow = 0; for (const v of views.values()) size(v); } // 느린 기기에서는 덜 촘촘하게 그린다
    for (const v of views.values()) {
      if (!v.on) continue;
      const tilt = calm.matches || !fine.matches ? 0 : 1, ty = v.drag ? v.drag.yaw : look.x * .22 * tilt, tp = v.drag ? v.drag.pitch : look.y * .1 * tilt, near = Math.abs(ty - v.yaw) + Math.abs(tp - v.pitch) < .0008, f = 1 - Math.exp(-dt * (v.drag ? 18 : 5));
      if (!near) { v.yaw = mix(v.yaw, ty, f); v.pitch = mix(v.pitch, tp, f); }
      const move = v.m.step(dt); if (move || !near || v.dirty) draw(v); v.dirty = false; busy ||= move || !near;
    }
    busyFor = busy ? busyFor + 1 : 0; loop = busy ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (!loop) { last = performance.now(); loop = requestAnimationFrame(frame); } }

  /* 누르고, 끌고, 가리키기 */
  const ray = new T.Raycaster(), ptr = new T.Vector2();
  function hit(v, e) { const pick = v.m.pick; if (!pick) return; const b = v.cv.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(ptr, v.cam); let o = ray.intersectObjects(pick)[0]?.object; while (o && !pick.includes(o)) o = o.parent; return o?.userData.piece; }
  function over(v, who) { if (v.m.over === who) return; v.m.over = who; const id = who?.id || who; for (const c of document.querySelectorAll('[data-node]')) c.classList.toggle('lit', c.dataset.node === id); wake(); }
  function hands(v) {
    const { cv, m } = v; let from = null;
    cv.addEventListener('pointerdown', e => { from = { x: e.clientX, y: e.clientY, yaw: v.yaw, pitch: v.pitch, far: 0 }; });
    cv.addEventListener('pointermove', e => {
      if (from) { const dx = e.clientX - from.x, dy = e.clientY - from.y; from.far = Math.max(from.far, Math.hypot(dx, dy)); if (from.far > 6) { if (!v.drag) cv.setPointerCapture(e.pointerId); v.drag = { yaw: clamp(from.yaw + dx * .008, -1.1, 1.1), pitch: clamp(from.pitch + dy * .005, -.4, .4) }; wake(); } return; }
      const o = hit(v, e); cv.style.cursor = o ? 'pointer' : 'grab'; if (m.pick) over(v, o || null);
    });
    const end = e => { const tap = from && from.far <= 6 && e.type === 'pointerup'; from = null; v.drag = null; wake(); if (!tap) return; const o = hit(v, e); if (!o) return; const id = m.tap(o); wake(); if (id) document.getElementById(id).scrollIntoView(); };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', () => { if (m.pick && !from) over(v, null); });
  }
  if (fine.matches) addEventListener('pointermove', e => { look.x = e.clientX / innerWidth - .5; look.y = e.clientY / innerHeight - .5; wake(); }, { passive: true });

  /* 화면 가까이 오면 만들고, 절반쯤 보이면 움직임을 시작한다 */
  const near = new IntersectionObserver(list => { for (const e of list) { const v = views.get(e.target) || e.isIntersecting && make(e.target); if (v) { v.on = e.isIntersecting; if (v.on) { v.dirty = true; wake(); } } } }, { rootMargin: '300px 0px' });
  const half = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { shown.add(e.target); views.get(e.target)?.m.enter?.(); wake(); } }, { threshold: .45 });
  const fitAll = new ResizeObserver(list => { for (const e of list) { const v = views.get(e.target); if (v) size(v); } });
  for (const el of els) { near.observe(el); half.observe(el); fitAll.observe(el); }

  /* 글과 모형 잇기: 활동 카드, 만드는 순서, 지원 버튼 */
  const of = name => [...views.values()].find(v => v.el.dataset.model === name);
  for (const c of document.querySelectorAll('[data-node]')) for (const [t, id] of [['pointerenter', c.dataset.node], ['pointerleave', null], ['focus', c.dataset.node], ['blur', null]]) c.addEventListener(t, () => { const v = of('net'); if (v) over(v, id); });
  const stages = [...document.querySelectorAll('[data-stage]')], mark = n => stages.forEach((b, i) => { b.setAttribute('aria-pressed', i === n); b.parentElement.classList.toggle('past', i < n); });
  stages.forEach((b, i) => { b.disabled = false; b.addEventListener('click', () => { const v = of('team'); if (v) { v.m.told = mark; v.m.go(i, true); v.dirty = true; wake(); } }); });
  if (stages.length) { mark(3); const team = document.querySelector('[data-model=team]'), tie = new MutationObserver(() => { const v = views.get(team); if (v) { v.m.told = mark; tie.disconnect(); } }); tie.observe(team, { childList: true }); }
  for (const b of document.querySelectorAll('[data-join]')) for (const [t, n] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) b.addEventListener(t, () => { const v = views.get(document.getElementById(b.dataset.join)); if (v) { v.m.want = n; wake(); } });
}
if (els.length) start().catch(e => { document.body.classList.add('no3d'); console.warn('3D 모형을 켜지 못해 그림으로 보여 줍니다.', e); });
