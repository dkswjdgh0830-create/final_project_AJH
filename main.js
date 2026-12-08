// 그들이 홍대병이 될 수밖에 없었던 이유.
// content.js의 글을 장면으로 만들어 놓고, 스크롤 위치에 따라 "지금 몇 번째 단계인지"를 정한다.
// 화면(#stage)은 고정돼 있고, 스크롤 한 단계에 화면 하나 또는 말 한 마디가 넘어간다.
// 장면 뒤의 배경은 움직이지 않고 그냥 바뀐다: 가까이서는 그 사람의 흐린 얼굴 그림자가 깔리고, 멀리서는 아무도 없다.

const C = window.CONTENT;
const film = document.getElementById('film');
const stage = document.getElementById('stage');
const where = document.getElementById('where');
const essay = document.getElementById('essay');

// 얼굴 그림자 사진. 인터뷰이가 사진보다 많으면 처음부터 다시 돌려 쓴다
const FACES = ['assets/face-1.jpg', 'assets/face-2.jpg', 'assets/face-3.jpg'];
// 인터뷰이마다 얼굴이 놓이는 쪽을 번갈아 바꾼다
const SIDES = ['right', 'left'];

const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const inline = s => esc(s)
  .replace(/\s*\n\s*/g, '<br>')               // content.js에서 엔터 친 자리 = 줄바꿈
  .replace(/○/g, '⁠○⁠')                 // 가린 이름(한○우)이 줄 끝에서 갈리지 않게 붙인다
  // {{낱말|뜻}} = 마우스를 올리거나 누르면 뜻이 뜨는 낱말. 뜻이 비어 있으면 "미정"
  .replace(/\{\{(.+?)\|(.*?)\}\}/g, (m, w, d) => `<span class="term" tabindex="0" data-def="${(d.trim() || '미정').replace(/"/g, '&quot;')}">${w}</span>`)
  .replace(/\[\d+\]/g, '<sup>$&</sup>')            // 각주 번호
  .replace(/==(.+?)==/gs, '<mark>$1</mark>')      // 형광펜
  .replace(/__(.+?)__/gs, '<u>$1</u>');           // 빨간 밑줄
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const seconds = name => parseFloat(getComputedStyle(stage).getPropertyValue(name)) * 1000 || 0;

function el(tag, cls, kids = []) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...[].concat(kids));
  return e;
}
// 글 한 줄. 비어 있으면 화면에 내지 않는다
// 따옴표가 혼자 다음 줄로 떨어지지 않게, 글의 맨 앞뒤 따옴표를 옆 낱말에 붙인다 (보이는 글은 그대로다)
const glue = s => s.replace(/^(["“”'‘’]) +/, '$1\u00A0').replace(/ +(["“”'‘’])$/, '\u00A0$1');
function text(cls, s, memo = '') {
  const p = el('p', cls);
  if (s) p.innerHTML = inline(glue(s));
  else p.hidden = true;   // 비어 있는 자리는 화면에 내지 않는다
  return p;
}
// 장면 안에서 n번째 단계부터 보이게 한다
const at = (n, e, late = false) => { e.dataset.at = n; if (late) e.classList.add('late'); return e; };

// ── 배경 ──────────────────────────────────────────
// 공기: 맨 뒤에 깔리는 흐린 빛과 그림자 (창틀로 든 빛과 구석의 그늘. 사람 모양은 넣지 않는다)
const air = el('div', '', [el('div', 'air-far'), el('div', 'air-near')]);
air.id = 'air';
air.lastChild.innerHTML = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`
  + `<g class="lit" transform="skewX(-17)"><rect x="470" y="90" width="250" height="330"/><rect x="760" y="90" width="250" height="330"/>`
  + `<rect x="470" y="460" width="250" height="330"/><rect x="760" y="460" width="250" height="330"/></g>`
  + `<g class="dim"><path d="M1600 520L1180 1000H1600Z"/>`
  + `<path d="M0 640L560 1000H0Z"/><ellipse cx="150" cy="150" rx="210" ry="120"/></g></svg>`;

// 가까이서: 인터뷰이마다 흐린 얼굴 그림자 한 장. 왼쪽, 오른쪽을 번갈아 놓는다
// 한 사람에 두 장: 회색 면에 얹는 어두운 그림자와, 검정 면(브릿지)에 뜨는 밝은 잔상
const faces = C.interviews.flatMap((_, i) => [false, true].map(ghost => {
  const f = el('div', `face ${SIDES[i % SIDES.length]}${ghost ? ' ghost' : ''}`);
  f.style.backgroundImage = `url(${FACES[i % FACES.length]})`;
  return Object.assign(f, { who: i, ghost });
}));
const faceBox = el('div', '', faces);
faceBox.id = 'faces';

// 멀리서: 얼굴은 없고, 사람들의 말 한 줄과 인물 자막만 작은 덩어리로 나란히 놓인다
const row = el('div', '', C.interviews.map(iv => el('figure', 'someone', [
  text('l3 person', iv.line, '그 사람의 말'),
  text('l4 meta', iv.caption, '인물 자막'),
])));
row.id = 'row';

// 영화 화면: 검정 면에 비치는 조명, 위아래 띠(레터박스), 컷이 바뀔 때의 번쩍임, 인트로가 얼마나 흘렀는지 보이는 선
const spot = el('div'); spot.id = 'spot';
const flashEl = el('div'); flashEl.id = 'flash';
const reel = el('div'); reel.id = 'reel';
const bars = [el('div', 'bar top'), el('div', 'bar bottom')];
// TV가 꺼지는 전환: 화면이 위아래에서 닫혀 가로 한 줄이 되고, 그 줄이 점으로 줄어 꺼진다
const tv = el('div', '', [el('i', 't'), el('i', 'b'), el('i', 'l')]);
tv.id = 'tvoff';
tv.addEventListener('animationend', e => { if (e.target === tv) tv.classList.remove('go'); });
function tvOff() {
  tv.classList.remove('go');
  void tv.offsetWidth;
  tv.classList.add('go');
}
// 인트로 화면 위의 주사선
const scan = el('div'); scan.id = 'scan';
function flash() {
  flashEl.classList.remove('go');
  void flashEl.offsetWidth;   // 다시 시작하게 한다
  flashEl.classList.add('go');
}
stage.prepend(air, faceBox, spot);   // 사람들의 말을 나란히 놓던 줄(row)은 화면에서 뺐다

// 낱말 하나씩 따로 나타나게 쪼갠다 (글은 그대로다). 낱말 수를 돌려준다
function words(p) {
  const parts = p.textContent.split(/( +)/);   // 붙여 둔 따옴표(줄바꿈 없는 공백)는 쪼개지 않는다
  p.textContent = '';
  let n = 0;
  for (const t of parts) {
    if (!t.trim()) { p.append(t); continue; }
    const w = el('span', 'w', t);
    w.style.setProperty('--i', n++);
    p.append(w);
  }
  return n;
}
// 숫자를 그림으로: 큰 숫자 "hit / total" 과, 사람 total명이 줄지어 선 그림. 그중 hit명이 차례로 밝아진다
function tally({ total, hit }) {
  const box = el('div', 'tally', [
    el('div', 'l1 meta frac', [el('b', '', String(hit)), el('span', '', ` / ${total}`)]),
    el('div', 'heads', Array.from({ length: total }, (_, i) => {
      const d = el('i', i < hit ? 'hit' : '');
      d.style.setProperty('--i', i);
      return d;
    })),
  ]);
  box.setAttribute('aria-hidden', 'true');   // 같은 내용이 아래 주석에 글로 있다
  return box;
}

// ── 장면 만들기 ────────────────────────────────────
// tone: 'dark' 검정 면 / '' 회색 면
// face: 배경에 깔리는 얼굴(인터뷰 번호). null이면 아무도 없다
// wide: 멀리서 보는 화면인가
const scenes = [];
function scene(cls, tone, steps, who, face, kids, wide = false) {
  const e = el('section', `scene ${cls}`, kids);
  stage.append(e);
  const s = { el: e, tone, steps, who, face, wide, bridge: /^bridge/.test(cls), cine: /^(intro-cut|bridge)/.test(cls), tv: /^intro-cut/.test(cls), title: /^title/.test(cls) };
  scenes.push(s);
  return s;
}

// 인트로: 문장 하나가 화면 하나. TV 다큐처럼 어두운 화면에 흑백 사진이 깔린다
// 타자 치듯 한 글자씩 나오게 쪼갠다 (글은 그대로다)
function typed(p) {
  const s = p.textContent;
  p.textContent = '';
  p.classList.add('typed');
  p.setAttribute('aria-label', s);
  [...s].forEach((c, i) => {
    const ch = el('span', 'ch', c);
    ch.setAttribute('aria-hidden', 'true');
    ch.style.setProperty('--i', i);
    p.append(ch);
  });
}
// 밈 한 장: SNS 글, 카드뉴스, 사진과 자막, 기사 제목. 화면 캡처처럼 흰 종이로 놓인다
function meme(m, i) {
  const lines = (cls, list) => [].concat(list).map(t => el('span', cls, t));
  const kids = {
    post: () => [el('div', 'm-head', [el('i'), el('b'), el('s')]), el('strong', '', m.title), ...lines('m-li', m.list)],
    card: () => [...lines('m-name', m.title), el('span', 'm-say', m.say), ...lines('m-what', m.text)],
    photo: () => [Object.assign(el('img'), { src: m.img, alt: '' }), el('span', 'm-sub', m.text)],
    news: () => [el('span', 'm-tag', m.tag), el('strong', '', m.title)],
    shot: () => [Object.assign(el('img'), { src: m.img, alt: '' })],
  }[m.kind]();
  const card = el('figure', `meme meme-${m.kind}`, kids);
  card.style.setProperty('--i', i);
  return card;
}
// 인용 컷들은 한 화면에 모인다: 말이 한 줄씩 뜨고, 그 말을 두고 도는 밈과 기사가 겹쳐 쌓인다
const quotes = C.intro.filter(c => c.quote);
for (const cut of C.intro) {
  if (cut.quote) {
    if (cut !== quotes[0]) continue;
    const kids = quotes.map((q, j) => at(j, text(`l2 person say-${j}`, q.text)));
    const seen = {};
    for (const m of C.memes || []) { const k = m.at || 0; seen[k] = (seen[k] || 0) + 1; kids.push(at(k, meme(m, seen[k] - 1))); }
    scene('intro-cut memes', 'dark', quotes.length, '', null, kids);
    continue;
  }
  const line = text('l2 author', cut.text);
  if (cut.type && cut.text) typed(line);
  const kids = [at(0, line)];
  if (cut.data) kids.push(at(0, tally(cut.data)));
  if (cut.note) kids.push(at(0, text('l5 meta', cut.note), true));
  scene('intro-cut', 'dark', 1, '', null, kids).bg = cut.bg || '';
}
// 인트로 컷의 배경 사진들. 컷이 바뀌면 사진도 바뀐다
const shots = scenes.filter(s => s.bg).map(s => {
  const e = el('div', 'shot');
  e.style.backgroundImage = `url(${s.bg})`;
  return Object.assign(e, { of: s });
});
const backdrop = el('div', '', shots);
backdrop.id = 'backdrop';
spot.before(backdrop);

// 타이틀: 흑백 인물이 가로로 조각나 어긋난 채 흔들리고, 눈 자리를 띠가 가린다. 제목은 그 띠 안에 놓인다
// 타이틀 그래픽: 가로로 잘려 어긋난 얼굴 조각들 + 눈 자리를 가리는 제목 띠. 첫 화면과 닫는 화면이 같이 쓴다
function titleArt(tag) {
  // 조각의 경계(%)와 어긋남(vw). 조각은 두껍게, 어긋남은 크게
  const CUT = [0, 8, 16, 24, 32, 54, 62, 71, 80, 100];
  const OFF = [0, 3.6, -4.5, 2.8, 0, -3.8, 4.6, -3, 2.4];
  const strips = OFF.map((dx, i) => {
    const e = el('div', 'strip');
    e.style.clipPath = `inset(${CUT[i]}% 0 ${100 - CUT[i + 1]}% 0)`;
    e.style.setProperty('--a', `${dx}vw`);
    e.style.setProperty('--b', `${(dx * -.6 + (i % 3 - 1) * .7).toFixed(2)}vw`);
    e.style.setProperty('--c', `${(dx * 1.4).toFixed(2)}vw`);
    e.style.setProperty('--d', `${3.2 + (i * 7 % 5) * .7}s`);
    e.style.setProperty('--t', `${-(i * 13 % 9) * .4}s`);
    e.style.setProperty('--i', i);
    return e;
  });
  const figure = el('div', 'figure', strips);
  figure.setAttribute('aria-hidden', 'true');
  // 제목 한 줄: 아주 굵은 고딕을 세로로 늘여 세운다
  const big = el(tag, 'big', C.title.title.split('\n').map(t => el('span', '', t.trim())));   // 한 줄이 span 하나
  return { figure, big };
}
{
  const { figure, big } = titleArt('h1');
  scene('title', '', 1, '', null, [
    at(0, figure),
    el('div', 'band', [at(0, big, true)]),
  ]);
}

// 1챕터 가까이서 — 인터뷰: 챕터 브릿지 → 소개 → 대화 → 수첩
C.interviews.forEach((iv, idx) => {
  const who = iv.name;

  // 브릿지: 검정 면에 그 사람의 잔상이 뜨고, 말 한 줄이 그 말의 감정대로 나온다
  const line = text('l1 person', iv.line, '그 사람의 말');
  if (iv.line) line.dataset.text = line.textContent;   // 글자 효과에 쓰는 겹침 글자 (같은 글)
  const count = iv.line ? words(line) : 0;
  const mood = iv.mood || 'long';
  // 'long': 똑같은 말이 화면 가득 깔린다 (모두가 같은 말을 한다). 가운데 한 줄 자리만 비워 둔다
  const bridge = scene(`bridge mood-${mood}`, 'dark', 2, who, idx, [
    at(0, text('l4 meta', iv.no)),
    at(0, line),
    at(0, text('l4 meta', iv.caption, '인물 자막'), true),
  ]);
  bridge.el.style.setProperty('--n', count);
  // 'ant': 같은 말이 화면 여기저기에 계속 놓여서, 처음 한 줄이 그 사이에 묻힌다
  if (mood === 'ant' && iv.line) {
    const rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };   // 새로 고쳐도 같은 자리
    // 위아래로 다섯 줄. 한가운데(2번)는 처음 한 줄의 자리라 비워 둔다. 나오는 순서만 뒤섞는다
    const order = Array.from({ length: 5 }, (_, i) => i).filter(i => i !== 2).sort((a, b) => rnd(a + 1) - rnd(b + 1));
    const swarm = el('div', 'l1 person swarm', Array.from({ length: 5 }, (_, i) => {
      const copy = el('span', i === 2 ? 'mine' : '', line.textContent);
      copy.style.setProperty('--i', order.indexOf(i));
      return copy;
    }));
    swarm.setAttribute('aria-hidden', 'true');
    bridge.el.append(swarm);
  }

  if (iv.about.length) scene('about', '', 1, who, idx, iv.about.map(p => at(0, text('l3 author', p))));

  // 대화는 제작진의 말(crew)과 선(cut)에서 끊어, 끊긴 조각마다 장면 하나로 만든다
  let lines = [];
  const flush = () => {
    if (!lines.length) return;
    const items = lines.map(([kind, s], i) => at(i, text(`l3 person ${kind}`, s, kind === 'q' ? '질문' : '답')));
    const track = el('div', 'track', items);
    Object.assign(scene('talk', '', items.length, who, idx, [track]), { track, items });
    lines = [];
  };
  for (const line of iv.talk) {
    if (line[0] === 'q' || line[0] === 'a') lines.push(line);
    else {
      flush();
      if (line[0] === 'crew') scene('crew', '', 1, who, idx, [at(0, text('l2 author', line[1]))]);
    }
  }
  flush();

  // 인터뷰가 끝난 뒤의 제작진 본문
  if (iv.after) scene('about', '', 1, who, idx, [at(0, text('l3 author', iv.after))]);
});

// 1챕터 가까이서 — 그들이 홍대병이 된 이유 (아직 마지막 사람 곁에 있다)
const last = C.interviews.length - 1;
// 인터뷰가 모두 끝난 뒤: 제작진의 말이 한 덩어리씩 천천히 떠오른다
for (const s of C.afterInterviews) scene('crew slow', '', 1, '', last, [at(0, text('l2 author', s))]);
// 한 항목: 겉의 말이 크게 떠 있고, 지우개로 문질러 지우면 같은 자리에 속의 말이 드러난다. 다 드러나면 본문이 나온다
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const HALF = .42;   // 겉의 말이 놓인 자리를 이만큼 지우면 나머지는 저절로 걷힌다 (글자 높이를 다 덮지 않아도 되게 절반보다 조금 낮게)
const SLOWLY = 1900;   // 나머지가 저절로 걷히는 데 걸리는 시간(ms)
const ERASER = .85;   // 지우개 원의 반지름 (글자 크기의 몇 배)
const PAD = 18;   // 글 둘레로 지우개 자국이 번질 여유
// 글을 낱말마다 감싼다 (캔버스에 같은 자리로 옮겨 그리려고 자리를 잰다. 글은 그대로다)
function wrapWords(e, s) {
  for (const t of s.split(/( +)/)) e.append(t.trim() ? el('span', 'rw', t) : t);
  return e;
}
function rub(it) {
  const surface = wrapWords(el('p', 'l1 person surface'), it.surface);
  // 속의 말이 두 문장이면 첫 문장만 지운 자리에 드러나고, 둘째 문장은 이어서 나온다
  const inner = el('p', 'l1 person inner', [].concat(it.inner).flatMap((t, i) => [i ? ' ' : '', wrapWords(el('span', i ? 'then' : ''), t)]));
  const cv = el('canvas');
  cv.style.cssText = `left:${-PAD}px;top:${-PAD}px;width:calc(100% + ${PAD * 2}px);height:calc(100% + ${PAD * 2}px)`;
  const box = el('div', 'rub', [surface, inner, cv]);
  box.tabIndex = 0;
  box.setAttribute('role', 'button');
  const ctx = cv.getContext('2d');
  // S 겉의 말, I 속의 말, M 지운 자리, T 섞는 데 쓰는 빈 판
  const L = { S: el('canvas'), I: el('canvas'), M: el('canvas'), T: el('canvas') };
  let done = false, W = 0, H = 0, R = 20, D = 1, area = null, last = null, moves = 0, raf = 0, timer = 0;

  // p의 낱말들을 화면에 놓인 자리 그대로 판에 옮겨 그린다
  function paint(layer, p) {
    const g = layer.getContext('2d'), cs = getComputedStyle(p), o = box.getBoundingClientRect();
    g.clearRect(0, 0, W, H);
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    g.fillStyle = cs.color;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const w of p.querySelectorAll('.rw')) {
      if (w.closest('.then')) continue;
      const r = w.getBoundingClientRect(), m = g.measureText(w.textContent);
      const up = m.fontBoundingBoxAscent ?? r.height * .8, down = m.fontBoundingBoxDescent ?? r.height * .2;
      const x = r.left - o.left + PAD, y = r.top - o.top + PAD;
      g.fillText(w.textContent, x, y + (r.height - up - down) / 2 + up);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + r.width); y1 = Math.max(y1, y + r.height);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function setup() {
    const o = box.getBoundingClientRect();
    if (!o.width) return;
    D = Math.min(devicePixelRatio || 1, 2);
    W = o.width + PAD * 2; H = o.height + PAD * 2;
    for (const c of [cv, L.S, L.I, L.M, L.T]) {
      c.width = Math.round(W * D); c.height = Math.round(H * D);
      c.getContext('2d').setTransform(D, 0, 0, D, 0, 0);
    }
    R = parseFloat(getComputedStyle(surface).fontSize) * ERASER;   // 지우개 크기 (원의 반지름)
    area = paint(L.S, surface);
    paint(L.I, inner);
    box.classList.add('armed');   // 이제부터 글은 캔버스가 그린다
    draw();
  }
  // 겉의 말에서 지운 자리를 빼고, 속의 말은 지운 자리에만 보이게 섞는다
  function draw() {
    const t = L.T.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    for (const [layer, op] of [[L.S, 'destination-out'], [L.I, 'destination-in']]) {
      t.globalCompositeOperation = 'source-over';
      t.clearRect(0, 0, W, H);
      t.drawImage(layer, 0, 0, W, H);
      t.globalCompositeOperation = op;
      t.drawImage(L.M, 0, 0, W, H);
      ctx.drawImage(L.T, 0, 0, W, H);
    }
  }
  // 지우개 자국: 커서 둘레의 깔끔한 원. 움직이면 그 원이 지나간 길이 지워진다
  function stroke(a, b) {
    const m = L.M.getContext('2d');
    m.lineWidth = R * 2; m.lineCap = 'round';
    m.shadowColor = '#000'; m.shadowBlur = R * .5;   // 가장자리를 부드럽게
    m.beginPath(); m.moveTo(a.x, a.y); m.lineTo(b.x + .01, b.y); m.stroke();
    draw();
  }
  // 겉의 말이 놓인 자리에서 얼마나 지워졌는가 (0~1)
  function erased() {
    const d = L.M.getContext('2d').getImageData(area.x * D, area.y * D, Math.max(1, area.w * D), Math.max(1, area.h * D)).data;
    let hit = 0, all = 0;
    for (let i = 3; i < d.length; i += 4 * 23) { all++; if (d[i] > 128) hit++; }
    return hit / all;
  }
  function mood(on) {
    if (cur?.rub !== api) return;
    stage.classList.toggle('dark', on);
    stage.classList.toggle('close', on);
    faces.forEach(f => f.classList.toggle('on', f.who === cur.face && f.ghost === on));
  }
  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf); clearTimeout(timer); raf = 0; last = null;
    box.classList.add('done');
    box.closest('.scene')?.classList.add('erased');
    mood(true);   // 속의 말이 드러나면 화면이 어두워지고 사람이 가까이 온다
  }
  // 나머지를 저절로 걷어 낸다: 지우개가 좌우로 오가며 위에서 아래로 훑는다
  function sweep(ms) {
    if (done || raf) return;
    last = null;
    if (calm.matches || !area) return finish();
    const rows = Math.max(1, Math.ceil(area.h / (R * 1.1)));
    const pts = Array.from({ length: rows + 1 }, (_, r) => ({
      x: r % 2 ? area.x + area.w + R * .5 : area.x - R * .5,
      y: area.y + area.h * r / rows + (Math.random() - .5) * R * .8,
    }));
    const t0 = performance.now(), end = pts.length - 1;
    let at = 0, prev = pts[0];
    const tick = now => {
      const f = Math.min(1, (now - t0) / ms) * end;
      while (at < f) {
        const i = Math.min(end - 1, Math.floor(at)), u = Math.min(f, i + 1), a = pts[i], b = pts[i + 1];
        const p = { x: a.x + (b.x - a.x) * (u - i), y: a.y + (b.y - a.y) * (u - i) };
        stroke(prev, p); prev = p; at = u;
      }
      if (f < end) raf = requestAnimationFrame(tick); else { raf = 0; finish(); }
    };
    raf = requestAnimationFrame(tick);
    timer = setTimeout(finish, ms + 500);   // 화면이 가려져 그리기가 멈춰도 본문까지는 가게 한다
  }
  function reset() {
    cancelAnimationFrame(raf); clearTimeout(timer); raf = 0; last = null; moves = 0; done = false;
    box.classList.remove('done');
    box.closest('.scene')?.classList.remove('erased');
    mood(false);
    box.closest('.scene')?.classList.remove('rubbing');
    setup();
  }

  // 마우스 드래그와 터치 드래그
  const pos = e => { const o = cv.getBoundingClientRect(); return { x: e.clientX - o.left, y: e.clientY - o.top }; };
  box.addEventListener('pointerdown', e => {
    if (done || raf || !area) return;
    try { box.setPointerCapture(e.pointerId); } catch {}   // 손가락이 글 밖으로 나가도 계속 지워지게
    document.body.classList.add('rubbed');   // 한 번 문질러 봤으면 단서는 그만 보여 준다
    box.closest('.scene')?.classList.add('rubbing');   // 문지르기 시작하면 안내는 사라진다
    last = pos(e);
    stroke(last, last);
  });
  box.addEventListener('pointermove', e => {
    if (done || raf || !last) return;
    const p = pos(e);
    stroke(last, p); last = p;
    if (++moves % 4 === 0 && erased() > HALF) sweep(SLOWLY);   // 절반쯤 지우면 나머지는 저절로 걷힌다
  });
  for (const type of ['pointerup', 'pointercancel']) box.addEventListener(type, () => {
    if (last && !done && !raf && erased() > HALF) sweep(SLOWLY);   // 손을 뗄 때도 한 번 더 본다
    last = null;
  });
  // 키보드: Enter, Space
  box.addEventListener('keydown', e => {
    if (done || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); e.stopPropagation();
    sweep(SLOWLY);
  });
  const api = { box, reset, sweep, finish, resize: () => { if (!done) setup(); }, done: () => done };
  return api;
}
for (const it of C.insights.items) {
  const r = rub(it);
  // 본문: 따옴표로 시작하는 문단은 혼자 선 인용 (대화의 답과 같은 글꼴)
  const guide = text('l4 meta guide', C.insights.guide);   // 안내: 겉의 말 아래에 뜬다
  const items = [el('div', 'top', [r.box, guide]), ...it.body.map((t, i) => at(i + 1, text(/^["“”]/.test(t) ? 'l3 person pull' : 'l3 author', t)))];
  const track = el('div', 'track', items);
  Object.assign(scene('insight', '', items.length, '', last, [track]), { track, items, rub: r });
}

// 두 챕터 사이 — 마지막 질문. 여기서부터 얼굴이 사라진 넓은 화면이다
// 마지막 질문으로 넘어가기 전에 두 문장이 한 줄씩 나온다
scene('ask', '', C.beforeFinal.length, '', last, C.beforeFinal.map((s, i) => at(i, text('l2 author', s))));
scene('final', '', 1, '', null, [at(0, text('big-line', C.final))], true);

// 막대그래프: 본문에 나온 숫자를 길이로 보여 준다. 가장 큰 값이 줄 끝까지 간다
function chart({ title, rows }) {
  const max = Math.max(...rows.map(r => r[1]));
  const box = el('figure', 'chart', [
    el('figcaption', 'l5 meta', title),
    ...rows.map(([label, value, shown]) => {
      const bar = el('span', 'fill');   // 'bar'는 영화 화면의 검정 띠가 쓰는 이름이다
      bar.style.setProperty('--v', (value / max).toFixed(4));
      return el('div', 'row', [el('span', 'l5 meta', label), el('span', 'rail', [bar]), el('span', 'l4 meta', shown)]);
    }),
  ]);
  return box;
}
// 변화의 흐름: 단계마다 그림(있으면), 때, 이름, 한 줄 설명. 그림 파일이 없으면 글만 나온다
function flow({ title, list, steps }) {
  return el('figure', `flow${list ? ' list' : ''}`, [
    el('figcaption', 'l5 meta', title),
    el('ol', '', steps.map(({ icon, when, name, text: s }) => {
      const kids = [];
      if (icon) {
        const img = el('img');
        Object.assign(img, { src: icon, alt: '', loading: 'lazy' });
        img.onerror = () => img.remove();
        kids.push(img);
      }
      if (when) kids.push(el('span', 'when l5 meta', when));
      kids.push(el('strong', 'l4 meta', name), el('span', 'what l5 meta', s));
      return el('li', '', kids);
    })),
  ]);
}
// 관계도: 작은 그림과 낱말을 판 위에 놓고 가는 선으로 잇는다. 자리(x, y)는 판의 가로세로에 대한 %
function map({ title, ratio, nodes, links }) {
  const line = ([a, b]) => `<line x1="${nodes[a].x}" y1="${nodes[a].y * ratio}" x2="${nodes[b].x}" y2="${nodes[b].y * ratio}" vector-effect="non-scaling-stroke"/>`;
  const wires = el('div', 'wires');
  wires.innerHTML = `<svg viewBox="0 0 100 ${100 * ratio}" preserveAspectRatio="none" aria-hidden="true">${links.map(line).join('')}</svg>`;
  const put = (e, x, y) => { e.style.left = `${x}%`; e.style.top = `${y}%`; return e; };
  const tags = links.filter(l => l[2]).map(([a, b, t]) => put(el('span', 'tag l5 meta', t), (nodes[a].x + nodes[b].x) / 2, (nodes[a].y + nodes[b].y) / 2));
  const dots = Object.values(nodes).map(({ x, y, img, name, sub, hub }) => {
    const kids = [];
    if (img) {
      const i = el('img');
      Object.assign(i, { src: img, alt: '', loading: 'lazy' });
      kids.push(el('span', 'pic', [i]));
    }
    kids.push(el('strong', 'l5 meta', name));
    if (sub) kids.push(el('span', 'l5 meta', sub));
    return put(el('div', `node${hub ? ' hub' : img ? '' : ' note'}`, kids), x, y);
  });
  const board = el('div', 'board', [wires, ...tags, ...dots]);
  const fig = el('figure', 'map', [el('figcaption', 'l5 meta', title), board]);
  fig.style.setProperty('--ratio', ratio);
  return fig;
}
// 뜻풀이가 화면 밖으로 나가지 않게 좌우로 밀어 준다
function nudge(e) {
  const t = e.target.closest?.('.term');
  if (!t) return;
  t.style.setProperty('--shift', '0px');
  const w = Math.min(parseFloat(getComputedStyle(t, '::after').width) || 0, innerWidth - 24);
  const mid = t.getBoundingClientRect().left + t.offsetWidth / 2;
  const over = Math.max(12 - (mid - w / 2), 0) + Math.min(innerWidth - 12 - (mid + w / 2), 0);
  t.style.setProperty('--shift', `${over}px`);
}
addEventListener('pointerover', nudge);
addEventListener('focusin', nudge);

// 용어 사진: 사진 아래에 낱말과 뜻
const pics = list => el('div', 'pics', list.map(([src, name, def]) => {
  const img = el('img'); img.src = src; img.alt = `${name}: ${def}`; img.loading = 'lazy';
  return el('figure', '', [img, el('figcaption', '', [text('l4 meta', name), text('l5 meta', def)])]);
}));
const VISUAL = { bars: chart, flow, map, pics };
for (const part of C.essay) {
  essay.append(el('h2', 'l2 author', part.title));
  for (const [kind, s] of part.blocks) {
    if (VISUAL[kind]) essay.append(VISUAL[kind](s));
    else if (kind !== 'slot') essay.append(text(`l3 ${kind === 'quote' ? 'person' : 'author'}`, s));
  }
}

// 닫는 화면 — 타이틀 그래픽이 다시 나온다. 어긋났던 조각이 제자리로 맞춰지고, 제목이 사라지면서 얼굴이 제대로 보인다
const closing = el('section');
closing.id = 'closing';
{
  const { figure, big } = titleArt('div');
  const band = el('div', 'band', [big]);
  band.setAttribute('aria-hidden', 'true');
  closing.append(figure, band);
}
essay.after(closing);

// 맺는 말 — 빈 화면에 한 문장씩 떠오른다. 그 뒤에 닫는 화면이 온다
const lastWords = el('section', '', [el('div', 'hold', [el('p', 'l2 author',
  C.lastWords.match(/[^.]+\.\s*/g).map((t, i) => { const e = el('span', '', t.trim()); e.style.setProperty('--i', i); return e; }))])]);
lastWords.id = 'last-words';
essay.after(lastWords);
new IntersectionObserver(([e]) => lastWords.classList.toggle('shown', e.isIntersecting), { threshold: .9 }).observe(lastWords.firstChild);

// 2챕터의 글과 닫는 화면은 화면에 들어올 때 나타나고 나갈 때 사라진다
const seen = new IntersectionObserver(es => {
  for (const e of es) e.target.classList.toggle('shown', e.isIntersecting);
}, { rootMargin: '-7% 0px -7% 0px' });
for (const e of essay.children) seen.observe(e);
new IntersectionObserver(([e]) => closing.classList.toggle('shown', e.isIntersecting), { threshold: .55 }).observe(closing);

stage.append(scan, ...bars, reel, flashEl, tv);   // 장면들 위에 덮인다

// ── 단계: 장면들을 한 줄로 편다 ─────────────────────
// 오래 보여 줄 장면(타이틀, 브릿지, 타자로 찍히는 컷)은 스크롤을 더 해야 넘어간다: 마지막 단계를 hold번 더 붙든다
// 오래 보여야 하는 화면은 들어선 뒤 이 시간(ms) 동안 스크롤해도 넘어가지 않는다. 넘기는 데 필요한 스크롤 양은 모든 화면이 같다
const HOLD = { title: 3000, bridge: 4000, typed: 2500, memes: 2500 };
for (const s of scenes) s.hold = s.title ? HOLD.title : s.bridge ? HOLD.bridge : s.el.querySelector('.typed') ? HOLD.typed : s.el.classList.contains('memes') ? HOLD.memes : 0;
const steps = scenes.flatMap(s => Array.from({ length: s.steps }, (_, k) => ({ s, k })));
const SLOW = 1.1;   // 한 단계를 넘기는 데 필요한 스크롤 (화면 높이의 몇 배). 키우면 덜 민감해진다
let LOCK = 1;   // 0으로 두면 시간 잠금을 끈다 (확인할 때)
let lockUntil = 0, lockAt = -1;
let STEP = 0;      // 한 단계에 해당하는 스크롤 길이(px)
let now = -1;      // 지금 단계
let cur = null;    // 지금 장면
const introSteps = steps.findIndex(x => x.s.bridge);   // 인트로와 타이틀의 길이

function show(i) {
  const { s, k } = steps[i];
  const fresh = s !== cur;
  if (s !== cur) {
    const LEAVE = seconds('--leave');
    const prev = cur;
    // 앞 장면은 사라지는 동안만 남아 있고, 새 장면의 글은 그 뒤에 나온다
    if (prev) {
      clearTimeout(prev.timer);
      prev.el.classList.remove('on', 'entering');
      prev.el.classList.add('leaving');
      prev.timer = setTimeout(() => prev.el.classList.remove('leaving'), LEAVE + 400);   // 다 사라진 뒤에 치운다
      s.el.classList.add('entering');
    }
    clearTimeout(s.timer);
    // 전에 봤던 장면이면 글이 이미 나와 있는 상태라 통째로 튀어나온다. 숨긴 상태로 되돌린 뒤에 다시 나오게 한다
    s.el.classList.add('reset');
    for (const e of s.el.querySelectorAll('.shown')) e.classList.remove('shown');
    void s.el.offsetWidth;
    s.el.classList.remove('reset', 'leaving');
    s.el.classList.add('on');
    s.timer = setTimeout(() => s.el.classList.remove('entering'), LEAVE + 60);
    cur = s;
    // 배경은 움직이지 않고 바뀐다
    stage.classList.toggle('dark', s.tone === 'dark');
    stage.classList.remove('close');
    stage.classList.toggle('wide', s.wide);
    stage.classList.toggle('cine', s.cine);
    stage.classList.toggle('bridge', s.bridge);   // 브릿지에는 검정 띠와 위치 표시가 없다
    stage.classList.toggle('reel', s.cine && i < introSteps);
    faces.forEach(f => f.classList.toggle('on', f.who === s.face && f.ghost === (s.tone === 'dark')));
    stage.classList.toggle('tv', s.tv);   // 인트로: TV 화면
    shots.forEach(e => e.classList.toggle('on', e.of === s));
    if (s.hold) { lockUntil = performance.now() + s.hold; lockAt = steps.findLastIndex(x => x.s === s); }
    if (prev?.tv && s.title) tvOff();     // 인트로에서 타이틀로: TV가 꺼진다
    else if (s.cine && prev) flash();   // 컷이 바뀌는 순간
    // 현재 위치 표시도 사라졌다가 바뀌어 나온다
    if (where.textContent !== s.who) {
      where.classList.add('swap');
      clearTimeout(where.timer);
      where.timer = setTimeout(() => { where.textContent = cur.who; where.classList.remove('swap'); }, LEAVE);
    }
  }
  for (const e of s.el.querySelectorAll('[data-at]')) e.classList.toggle('shown', +e.dataset.at <= k);
  if (s.track) {
    s.items.forEach((e, j) => e.classList.toggle('now', j === k));   // 지금 하는 말만 선명하게
    follow(s, k);
  }
  // 지우개 장면: 겉의 말은 직접 문질러야 지워진다 (스크롤로는 넘어가지 않는다). 되돌아오면 다시 겉의 말부터
  if (s.rub) {
    if (fresh) k > 0 ? s.rub.finish() : s.rub.reset();
    else if (k === 0 && s.lastK > 0) s.rub.reset();
    s.lastK = k;
  }
  reel.style.setProperty('--reel', clamp((i + 1) / introSteps, 0, 1).toFixed(3));
  now = i;
}

// 새로 나타난 말이 읽기 좋은 높이에 오도록 대화를 밀어 올린다
// f: 다음 말 쪽으로 얼마나 넘어갔는지 (0~1). 지우개 장면의 본문은 스크롤한 만큼 조금씩 따라 올라간다 (뚝뚝 끊기지 않게)
function follow(s, k, f = 0) {
  const at = j => { const item = s.items[j]; return Math.min(0, stage.clientHeight * .66 - (item.offsetTop + item.offsetHeight)); };
  const y = at(k) + (f && s.items[k + 1] ? (at(k + 1) - at(k)) * f : 0);
  s.track.style.transform = `translateY(${y}px)`;
}

function onScroll() {
  let i = clamp(Math.floor(scrollY / STEP), 0, steps.length - 1);
  // 브릿지에 막 들어섰으면 그 안에 붙들어 둔다
  if (LOCK && i > lockAt && cur?.hold && performance.now() < lockUntil) { i = lockAt; scrollTo(0, (lockAt + 1) * STEP - 2); }
  // 빠르게 넘기다가 브릿지를 통째로 건너뛰지 않게, 지나가는 길에 브릿지가 있으면 거기서 멈춘다
  else if (LOCK && now >= 0 && i > now) {
    for (let j = now + 1; j <= i; j++) if (steps[j].s.bridge && steps[j].s !== cur) { i = j; scrollTo(0, j * STEP + 2); break; }
  }
  // 지우개 장면: 다 지우기 전에는 스크롤해도 넘어가지 않는다. 빠르게 넘기다가 건너뛰지도 못한다
  if (now >= 0 && i > now) {
    const from = cur?.rub && !cur.rub.done() ? now : now + 1;
    for (let j = from; j <= i; j++) if (steps[j].s.rub && steps[j].k === 0 && (steps[j].s !== cur || !cur.rub.done())) {
      if (j < i) { i = j; scrollTo(0, (j + 1) * STEP - 2); }
      break;
    }
  }
  air.style.setProperty('--scroll', (scrollY / (steps.length * STEP)).toFixed(4));   // 스크롤에 따라 두 겹이 다른 속도로 조금 밀린다
  if (i !== now) show(i);
  if (cur?.rub?.done() && steps[now + 1]?.s === cur) follow(cur, steps[now].k, clamp(scrollY / STEP - now, 0, 1));
}
function layout() {
  const keep = now;
  STEP = Math.max(640, innerHeight * SLOW);
  film.style.height = `${steps.length * STEP + innerHeight}px`;
  if (keep > 0 && scrollY < steps.length * STEP) scrollTo(0, keep * STEP + 2);
  now = -1;
  onScroll();
  for (const s of scenes) s.rub?.resize();   // 글 자리가 바뀌었으니 다시 그린다
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', layout);
layout();
document.fonts?.ready.then(() => { for (const s of scenes) s.rub?.resize(); cur?.track && follow(cur, steps[now].k); });   // 글꼴이 바뀌면 줄 높이가 달라진다

// ── 방향키와 스페이스로도 한 단계씩 ─────────────────
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Enter' && cur?.rub && !cur.rub.done()) { e.preventDefault(); cur.rub.sweep(SLOWLY); return; }   // Enter로도 지운다
  const dir = { ArrowDown: 1, PageDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowUp: -1, PageUp: -1 }[e.key];
  if (!dir) return;
  const end = steps.length * STEP;
  if (scrollY >= end && !(dir < 0 && scrollY < end + 4)) return;   // 2챕터의 글에서는 보통의 스크롤
  e.preventDefault();
  // 붙들고 있는 단계는 건너뛴다: 키 한 번에 화면이 하나씩 바뀌게
  const same = i => steps[i] && steps[i].s === steps[now].s && steps[i].k === steps[now].k;
  let next = now + dir;
  while (same(next)) next += dir;
  scrollTo(0, next >= steps.length ? end + innerHeight * .6 : Math.max(0, next) * STEP + 2);
});
