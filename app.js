/* The memorisation site. The text itself is in matn.js (window.MATN). */
(() => {
const { html, render, Component } = window.htmPreact;

const EMPTY = { intros: [], ch: [{ o: '', t: '', v: [], h: [] }], fin: '' };
const matn = () => window.MATN || EMPTY;
const ar = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const count = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : ar(n) + ' ' + (n <= 10 ? few : many));
const nAya = (n) => count(n, 'آية واحدة', 'آيتان', 'آيات', 'آية');
const nHadith = (n) => count(n, 'حديث واحد', 'حديثان', 'أحاديث', 'حديثًا');
const VERSES_TINT = '#fbf0df', HADITHS_TINT = '#e5efe7';
const OPEN = '\ufd5f', CLOSE = '\ufd5e';
const ZOOM = [0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75];

/* The text carries light marks: ﴿ ﴾ a verse, ‹ › words of the Prophet. pieces() turns it into words, each a list of {class, text}. */
function pieces(str) {
  const re = /‹([^›]*)›|﴿([^﴾]*)﴾|([^‹﴿]+)/g, out = [];
  let m, cur = null;
  const add = (c, t) => { if (!cur) { cur = []; out.push(cur); } cur.push({ c, s: t }); };
  while ((m = re.exec(str))) {
    const quran = m[2] !== undefined, text = quran ? m[2] : m[1] !== undefined ? m[1] : m[3], parts = text.split(' ');
    parts.forEach((t, i) => {
      if (i) cur = null;
      if (quran && i === 0) add('wk', OPEN);
      if (t) add(quran ? 'wq' : m[1] !== undefined ? 'wb' : 'wp', t);
      if (quran && i === parts.length - 1) add('wk', CLOSE);
    });
  }
  return out;
}
const whole = (w) => w.map((g) => g.s).join('');
/* where a reciter pauses: punctuation, a waqf sign, or the end of a verse */
const pause = (t) => /[،؛.:؟!»\u06d6-\u06db\ufd5e]|[٠-٩]$/.test(t);
/* without the mushaf font, the same signs in the standard encoding */
const std = (s) => s.replace(/\ufd5f/g, '﴿').replace(/\ufd5e/g, '﴾').replace(/\u0657/g, '\u08f0').replace(/\u065e/g, '\u08f1').replace(/\u0656/g, '\u08f2').replace(/[٠-٩]+/g, '\u06dd$&');

/* for search: letters only, with the spellings people type (full: a dagger alif counts as an alif) */
const bare = (s, full) => s.replace(/\u06e7/g, 'ي').replace(/([وى]?)\u0670/g, (m, c) => (full ? 'ا' : c)).replace(/ٱ/g, 'ا').replace(/[^ء-ي]|ـ/g, '').replace(/[أإآ]/g, 'ا').replace(/ءا/g, 'ا').replace(/ى|ئ/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و');

/* days are whole numbers on the reader's own calendar */
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
const ago = (day) => { const n = today() - day; return n <= 0 ? 'اليوم' : n === 1 ? 'أمس' : 'قبل ' + count(n, '', 'يومين', 'أيام', 'يومًا'); };
const nRevision = (n) => count(n, 'مراجعة واحدة', 'مراجعتان', 'مراجعات', 'مراجعة');
/* tracking: done[item] = { m: the day it was memorised (0: not marked), r: the days it was revised, oldest first } */
const NONE = { m: 0, r: [] };

/* The reader's place, tracking, repetition counts and text size stay on their own device. Saved data that no longer fits the text is dropped. */
const STORE = 'minhaj-matn';
function load() {
  try { return clean(JSON.parse(localStorage.getItem(STORE))); } catch (e) { return {}; /* storage blocked or unreadable: start afresh */ }
}
function clean(d) {
  const out = {}, all = matn().ch;
  const has = (ci, kind, ii) => (kind === 'v' || kind === 'h') && !!(all[ci] && all[ci][kind][ii]);
  if (!d) return out;
  if (Number.isInteger(d.ci) && Number.isInteger(d.ii) && has(d.ci, d.kind, d.ii)) Object.assign(out, { ci: d.ci, kind: d.kind, ii: d.ii });
  if (Number.isInteger(d.zoom) && ZOOM[d.zoom]) out.zoom = d.zoom;
  const known = (key) => { const m = /^(\d+)([vh])(\d+)$/.exec(key); return !!m && has(m[1], m[2], m[3]); };
  const day = (n) => Number.isInteger(n) && n > 0;
  out.reps = {};
  Object.entries(d.reps || {}).forEach(([key, n]) => { if (known(key) && day(n)) out.reps[key] = n; });
  out.done = {};
  Object.entries(d.done || {}).forEach(([key, x]) => { if (known(key) && x) out.done[key] = { m: day(x.m) ? x.m : 0, r: Array.isArray(x.r) ? x.r.filter(day) : [] }; });
  return out;
}
function save({ ci, kind, ii, zoom, reps, done }) {
  try { localStorage.setItem(STORE, JSON.stringify({ ci, kind, ii, zoom, reps, done })); } catch (e) { /* storage blocked or full */ }
}

/* a backup is a file holding the saved data. Restoring adds it to what is on the device, so nothing already tracked is lost */
function backup({ ci, kind, ii, zoom, reps, done }) {
  const d = new Date(), date = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify({ app: STORE, ci, kind, ii, zoom, reps, done })], { type: 'application/json' }));
  a.href = url;
  a.download = STORE + '-' + date + '.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function merge(s, d) {
  const done = { ...s.done }, reps = { ...s.reps };
  Object.entries(d.done).forEach(([key, x]) => {
    const y = done[key] || NONE;
    done[key] = { m: x.m && y.m ? Math.min(x.m, y.m) : x.m || y.m, r: [...new Set([...y.r, ...x.r])].sort((a, b) => a - b) };
  });
  Object.entries(d.reps).forEach(([key, n]) => { reps[key] = Math.max(n, reps[key] || 0); });
  return { done, reps };
}

const tick = html`<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="8.5" stroke="currentColor" stroke-width="2"></circle><path class="tick" d="M6 10.4l2.8 2.8L14.2 7.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

class App extends Component {
  state = { view: 'stage', ci: 0, kind: 'v', ii: 0, mode: 'read', shown: 0, peek: {}, odd: false, zoom: 2, reps: {}, done: {}, q: '', menu: false, intro: 0, full: false, hafs: true, note: '', before: null, ...load() };

  setPane = (el) => { this.pane = el; };
  setStrip = (el) => { this.strip = el; };
  setList = (el) => { this.list = el; };

  componentDidMount() {
    this.place();
    addEventListener('storage', (e) => { if (e.key === STORE) this.sync(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.sync(); });
    const f = document.fonts;
    if (f && f.load) f.load('30px "KFGQPC Hafs"', 'ب').then((r) => { if (!r.length) this.setState({ hafs: false }); }, () => this.setState({ hafs: false }));
  }
  componentDidUpdate() {
    this.place();
    if (this.synced) this.synced = false; else save(this.state);
  }
  /* the site may be open in two tabs: take what the other one tracked, so neither overwrites it */
  sync() {
    const { done, reps } = load();
    if (!done) return;
    this.synced = true;
    this.setState({ done, reps, note: '', before: null });
  }
  /* after a move: back to the top of the text, and keep the current number and chapter in sight */
  place() {
    const s = this.state, key = [s.view, s.ci, s.kind, s.ii, s.intro].join();
    if (key === this.last) return;
    this.last = key;
    if (this.pane) this.pane.scrollTop = 0;
    const box = this.strip, on = box && box.querySelector('[aria-current]');
    if (on) box.scrollLeft = on.offsetLeft - box.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
    const list = this.list, row = list && list.querySelector('[aria-current]');
    if (row) {
      const top = row.offsetTop - list.offsetTop;
      if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top - 60;
    }
  }

  go = (ci, kind, ii) => this.setState({ view: 'stage', ci, kind, ii, shown: 0, peek: {}, menu: false, full: false });
  next = () => {
    const s = this.state, all = matn().ch;
    if (s.ii + 1 < all[s.ci][s.kind].length) this.go(s.ci, s.kind, s.ii + 1);
    else if (s.kind === 'v') this.go(s.ci, 'h', 0);
    else if (s.ci + 1 < all.length) this.go(s.ci + 1, 'v', 0);
    else this.setState({ view: 'end' });
  };
  prev = () => {
    const s = this.state, all = matn().ch;
    if (s.view === 'end') this.go(s.ci, s.kind, s.ii);
    else if (s.ii > 0) this.go(s.ci, s.kind, s.ii - 1);
    else if (s.kind === 'h') this.go(s.ci, 'v', all[s.ci].v.length - 1);
    else if (s.ci > 0) this.go(s.ci - 1, 'h', all[s.ci - 1].h.length - 1);
  };
  setMode = (mode) => this.setState({ mode, shown: 0, peek: {}, odd: false });
  reveal = (how) => {
    const { body } = this.current(), n = body.length + 1;
    this.setState((s) => {
      if (how === 'all') return { shown: n };
      let i = s.shown + 1;
      if (how === 'phrase') while (i < body.length && !(i - s.shown >= 2 && pause(whole(body[i - 1])))) i++;
      return { shown: Math.min(i, n) };
    });
  };

  track(key, change) { this.setState((s) => ({ done: { ...s.done, [key]: { ...NONE, ...s.done[key], ...change(s.done[key] || NONE) } } })); }
  /* unmarking keeps the revisions, so a slip of the finger loses nothing */
  toggleDone = () => this.track(this.current().key, (x) => ({ m: x.m ? 0 : today() }));
  toggleRevised = () => this.track(this.current().key, (x) => ({ r: x.r.includes(today()) ? x.r.filter((d) => d !== today()) : [...x.r, today()] }));
  isDone(ci, kind, ii) { return !!(this.state.done[ci + kind + ii] || NONE).m; }
  tally(ci, kind) { return matn().ch[ci][kind].filter((x, ii) => this.isDone(ci, kind, ii)).length; }
  tracking() {
    const all = matn().ch, rows = [], sum = { v: 0, h: 0, ofV: 0, ofH: 0, ch: 0 };
    all.forEach((c, ci) => {
      const v = this.tally(ci, 'v'), h = this.tally(ci, 'h');
      sum.v += v; sum.h += h; sum.ofV += c.v.length; sum.ofH += c.h.length;
      if (v + h === c.v.length + c.h.length) sum.ch++;
      ['v', 'h'].forEach((kind) => c[kind].forEach((it, ii) => {
        if (!this.isDone(ci, kind, ii)) return;
        const x = this.state.done[ci + kind + ii], last = x.r[x.r.length - 1];
        const words = pieces(kind === 'v' ? '﴿' + it.q + '﴾' : it.m.join(' '));
        rows.push({
          at: Math.max(last || 0, x.m), where: (kind === 'v' ? it.r : 'الحديث ' + it.i) + '، ' + c.o,
          p: words.slice(0, 10).map((w) => ({ c: w[0].c === 'wk' ? 'wq' : w[0].c, s: this.show(whole(w)) })), more: words.length > 10 ? '…' : '',
          when: this.history(x), go: () => this.go(ci, kind, ii),
        });
      }));
    });
    return { sum, rows: rows.sort((a, b) => a.at - b.at) };
  }
  setFile = (el) => { this.file = el; };
  restore = async (e) => {
    const input = e.target, file = input.files[0];
    if (!file) return;
    let d = null;
    try { d = JSON.parse(await file.text()); } catch (err) { /* not a backup: d stays null */ }
    input.value = '';
    if (!d || d.app !== STORE) return this.setState({ note: 'تعذّرت الاستعادة: هذا الملف ليس نسخة احتياطية من هذا الموقع.', before: null });
    let got;
    try { got = clean(d); } catch (err) { return this.setState({ note: 'تعذّرت الاستعادة: الملف تالف.', before: null }); }
    this.setState((s) => {
      const { ci, kind, ii, zoom, done, reps } = s, next = merge(s, got), same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
      if (same(next.done, done) && same(next.reps, reps)) return { note: 'كل ما في هذا الملف موجود هنا من قبل.', before: null };
      /* a device with nothing tracked yet also takes the place and text size */
      const fresh = !Object.keys(done).length && !Object.keys(reps).length;
      return { ...(fresh ? got : {}), ...next, note: 'تمت الاستعادة، وأُضيف ما في الملف إلى تقدّمك هنا.', before: { ci, kind, ii, zoom, done, reps } };
    });
  };
  undoRestore = () => this.setState((s) => ({ ...s.before, before: null, note: 'أُلغيت الاستعادة.' }));
  history(x) {
    return x.r.length ? 'آخر مراجعة: ' + ago(x.r[x.r.length - 1]) + '، ' + nRevision(x.r.length) : 'الحفظ: ' + ago(x.m) + '، بلا مراجعة';
  }

  onKey = (e) => {
    const t = e.target, tag = t.tagName;
    if (tag === 'INPUT') return;
    if (e.key === 'Escape' && this.state.menu) return this.setState({ menu: false });
    if (this.state.view === 'intro' || this.state.view === 'track') return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); this.next(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); this.prev(); }
    else if (e.key === ' ' && tag !== 'BUTTON' && this.state.mode === 'test') { e.preventDefault(); this.reveal('phrase'); }
  };
  touchStart = (e) => { const p = e.changedTouches[0]; this.from = [p.clientX, p.clientY]; };
  touchEnd = (e) => {
    if (!this.from) return;
    const p = e.changedTouches[0], dx = p.clientX - this.from[0], dy = p.clientY - this.from[1];
    this.from = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2.5 * Math.abs(dy)) (dx > 0 ? this.next : this.prev)();
  };

  /* the item on show, cut into: lead (the words before it), body (what is memorised), tail (source), notes */
  current() {
    const s = this.state, key = s.ci + s.kind + s.ii;
    if (this.memo && this.memo.key === key) return this.memo;
    const c = matn().ch[s.ci] || EMPTY.ch[0], it = c[s.kind][s.ii];
    const r = { key, it, lead: [], paras: [], body: [], tail: [], notes: [], letters: 0 };
    if (it) {
      r.lead = pieces(s.kind === 'v' ? it.a : it.s);
      r.paras = (s.kind === 'v' ? ['﴿' + it.q + '﴾'] : it.m).map(pieces);
      r.body = [].concat(...r.paras);
      r.tail = pieces(s.kind === 'v' ? it.r : it.k);
      r.notes = (it.n || []).map(pieces);
      r.letters = bare(r.body.map(whole).join('')).length;
    }
    return (this.memo = r);
  }

  index() {
    if (this.idx) return this.idx;
    const out = [];
    const add = (e, text) => {
      const words = pieces(text);
      const forms = [false, true].map((full) => { let all = ''; const at = words.map((w) => { const p = all.length; all += bare(whole(w), full); return p; }); return { text: all, at }; });
      out.push({ ...e, words, forms });
    };
    matn().ch.forEach((c, ci) => ['v', 'h'].forEach((kind) => c[kind].forEach((it, ii) => {
      const text = (kind === 'v' ? it.a + ' ﴿' + it.q + '﴾ ' + it.r : [it.s, ...it.m, it.k].join(' ')) + (it.n ? ' ' + it.n.join(' ') : '');
      add({ ci, kind, ii, num: it.i, where: (kind === 'v' ? it.r : 'الحديث ' + it.i) + '، ' + c.o }, text);
    })));
    matn().ch.forEach((c, ci) => add({ ci, kind: 'v', ii: 0, where: c.o }, c.t));
    return (this.idx = out);
  }
  search(q) {
    const num = q.trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), hits = [];
    const cut = (e, a, b) => e.words.slice(Math.max(0, a - 3), a + 11).map((w, k) => { const i = Math.max(0, a - 3) + k; return { c: (w[0].c === 'wk' ? 'wq' : w[0].c) + (i >= a && i < b ? ' hit' : ''), s: this.show(whole(w)) }; });
    const push = (e, a, b) => hits.push({ where: e.where, p: cut(e, a, b), go: () => this.go(e.ci, e.kind, e.ii) });
    if (/^\d+$/.test(num)) {
      this.index().forEach((e) => { if (e.num === ar(num)) push(e, 0, 0); });
      return hits;
    }
    const need = [bare(q), bare(q, true)];
    if (need[0].length < 2) return hits;
    this.index().forEach((e) => {
      for (let f = 0; f < 2; f++) {
        const { text, at } = e.forms[f];
        for (let p = text.indexOf(need[f]); p >= 0; p = text.indexOf(need[f], p + 1)) {
          let a = 0; while (a + 1 < at.length && at[a + 1] <= p) a++;
          const before = text.slice(at[a], p);
          if (before && !/^(و|ف)?(ب|ك|ل|لل|ال|بال|كال)?$/.test(before)) continue;
          let b = a + 1; while (b < at.length && at[b] < p + need[f].length) b++;
          push(e, a, b);
          return;
        }
      }
    });
    return hits;
  }
  show(s) { return this.state.hafs || !/[\u0610-\u061a\u0653-\u065f\u06d6-\u06ed\ufd5e\ufd5f]/.test(s) ? s : std(s); }

  renderVals() {
    const s = this.state, D = matn(), all = D.ch, c = all[s.ci] || EMPTY.ch[0], cur = this.current(), n = cur.body.length;
    const isV = s.kind === 'v', tintV = VERSES_TINT, tintH = HADITHS_TINT;
    const L = cur.letters, step = (t) => t.find((x) => L <= x[0])[1];
    const fs = isV ? step([[34, 56], [70, 48], [130, 41], [200, 36], [9999, 31]]) : step([[60, 38], [130, 34], [260, 30], [480, 27], [9999, 25]]);
    const draw = (w) => w.map((g) => ({ c: g.c, s: this.show(g.s) }));
    const open = (words) => words.map((w) => ({ p: draw(w), vis: true, hid: false }));
    const done = s.mode !== 'test' || s.shown > n;
    let i = -1;
    const body = (words) => words.map((w) => {
      const k = ++i;
      const hid = s.mode === 'test' ? k >= s.shown : s.mode === 'half' && k % 2 === (s.odd ? 0 : 1) && !s.peek[k] && bare(whole(w)) !== '';
      return { p: draw(w), vis: !hid, hid, tap: () => (s.mode === 'test' ? this.setState({ shown: k + 1 }) : this.setState({ peek: { ...s.peek, [k]: true } })) };
    });
    const blocks = [{ cls: 'block lead' + (isV ? ' mid' : ''), words: open(cur.lead) }];
    cur.paras.forEach((p) => blocks.push({ cls: isV ? 'block ayah' : 'block txt', words: body(p) }));
    if (cur.tail.length) blocks.push({ cls: isV ? 'block ref' : 'block src', words: isV || done ? open(cur.tail) : cur.tail.map((w) => ({ p: draw(w), vis: false, hid: true, tap: () => this.reveal('all') })) });
    if (done) cur.notes.forEach((p) => blocks.push({ cls: 'block note', words: open(p) }));

    const items = c[s.kind], last = s.ii + 1 >= items.length;
    const mode = (m) => ({ on: s.mode === m, bg: s.mode === m ? '#35425d' : 'transparent', ink: s.mode === m ? '#ffffff' : '#434955' });
    const tab = (on) => ({ h: on ? '56px' : '48px', w: on ? 800 : 500 });
    const searching = s.q.trim() !== '', results = searching ? this.search(s.q) : [];
    const intro = D.intros[s.intro] || { t: '', p: [] };
    const introGo = (k) => () => this.setState({ view: 'intro', intro: k, menu: false });
    const lines = (p, x) => ({ p: pieces(p.replace(/⟦/g, '[').replace(/⟧/g, ']')).flatMap((w, k) => (k ? [{ c: 'wp', s: ' ' }] : []).concat(draw(w))), size: '1em', weight: /^[٠-٩]+[.)] /.test(p) ? 700 : 400, ink: '#1e2532', ...x });

    const mark = s.done[cur.key] || NONE, kept = this.tally.bind(this), revised = mark.r.includes(today());
    const total = all.reduce((a, x) => a + x.v.length + x.h.length, 0), kall = all.reduce((a, x, k) => a + kept(k, 'v') + kept(k, 'h'), 0);
    const share = (n, of) => (of ? (n / of) * 100 : 0) + '%';
    const isTrack = s.view === 'track', track = isTrack ? this.tracking() : { sum: {}, rows: [] };

    return {
      isTrack, openTrack: () => this.setState({ view: 'track', menu: false, note: '', before: null }), trackCur: isTrack ? 'true' : undefined,
      keptAll: ar(kall), total: ar(total), share: share(kall, total),
      sums: [['الآيات', track.sum.v, track.sum.ofV], ['الأحاديث', track.sum.h, track.sum.ofH], ['الأبواب المكتملة', track.sum.ch, all.length]].map(([t, n, of]) => ({ t, n: ar(n), of: ar(of) })),
      revise: track.rows, nothingYet: !track.rows.length,
      backup: () => backup(s), nothingSaved: !Object.keys(s.done).length && !Object.keys(s.reps).length,
      setFile: this.setFile, pickFile: () => this.file.click(), restore: this.restore, note: s.note, canUndo: !!s.before, undoRestore: this.undoRestore,
      isDone: !!mark.m, revised, history: mark.m ? this.history(mark) : '', toggleDone: this.toggleDone, toggleRevised: this.toggleRevised,

      appClass: 'app' + (s.hafs ? '' : ' plain'),
      sideClass: 'side' + (s.menu ? ' open' : ''),
      zoom: ZOOM[s.zoom],
      smaller: () => this.setState({ zoom: Math.max(0, s.zoom - 1) }), atMin: s.zoom === 0,
      larger: () => this.setState({ zoom: Math.min(ZOOM.length - 1, s.zoom + 1) }), atMax: s.zoom === ZOOM.length - 1,
      onKey: this.onKey, touchStart: this.touchStart, touchEnd: this.touchEnd,
      setPane: this.setPane, setStrip: this.setStrip, setList: this.setList,
      openMenu: () => this.setState({ menu: true }), closeMenu: () => this.setState({ menu: false }),
      openIntro: introGo(0), backToStage: () => this.setState({ view: 'stage' }),

      q: s.q, onSearch: (e) => this.setState({ q: e.target.value }),
      onSearchKey: (e) => { if (e.key === 'Escape') this.setState({ q: '' }); else if (e.key === 'Enter' && results[0]) results[0].go(); },
      listing: !searching, searching, results: results.slice(0, 60),
      found: results.length ? count(results.length, 'نتيجة واحدة', 'نتيجتان', 'نتائج', 'نتيجة') : 'لا نتائج',
      chapters: all.map((x, k) => ({ n: ar(k + 1), t: x.t, full: x.o + ': ' + x.t, nv: nAya(x.v.length), nh: nHadith(x.h.length), cur: k === s.ci && s.view !== 'intro' && !isTrack ? 'true' : undefined, go: () => this.go(k, 'v', 0) })).map((x, k) => {
        const n = kept(k, 'v') + kept(k, 'h'), of = all[k].v.length + all[k].h.length;
        return { ...x, started: n > 0, kept: n === of ? 'اكتمل حفظه' : 'حُفظ ' + ar(n) + ' من ' + ar(of), share: share(n, of) };
      }),
      introRows: D.intros.map((x, k) => ({ t: x.t, cur: s.view === 'intro' && s.intro === k ? 'true' : undefined, go: introGo(k) })),

      isStage: s.view === 'stage', isEnd: s.view === 'end', isIntro: s.view === 'intro',
      chOrd: c.o, chTitle: c.t, titleClass: 'headline' + (s.full ? ' full' : ''), titleOpen: s.full, toggleTitle: () => this.setState({ full: !s.full }), isV, isH: !isV,
      tint: isV ? tintV : tintH, tintV, tintH, tabV: tab(isV), tabH: tab(!isV),
      countV: ar(c.v.length), countH: ar(c.h.length),
      showV: () => this.go(s.ci, 'v', 0), showH: () => this.go(s.ci, 'h', 0),
      dots: items.map((x, k) => ({ n: isV ? ar(k + 1) : x.i, label: (isV ? 'الآية ' : 'الحديث ') + (isV ? ar(k + 1) : x.i) + (this.isDone(s.ci, s.kind, k) ? '، تمّ الحفظ' : ''), cls: this.isDone(s.ci, s.kind, k) ? 'kept' : '', cur: k === s.ii ? 'true' : undefined, bg: k === s.ii ? '#35425d' : 'transparent', ink: k === s.ii ? '#ffffff' : '#434955', push: k ? '0' : 'auto', go: () => this.go(s.ci, s.kind, k) })),
      pos: ar(s.ii + 1), of: ar(items.length), num: isV ? '' : (cur.it || {}).i,
      fs: fs + 'px', blocks,
      reps: ar(s.reps[cur.key] || 0), hasReps: !!s.reps[cur.key],
      addRep: () => this.setState({ reps: { ...s.reps, [cur.key]: (s.reps[cur.key] || 0) + 1 } }),
      resetReps: () => this.setState({ reps: { ...s.reps, [cur.key]: 0 } }),

      mRead: mode('read'), mHalf: mode('half'), mTest: mode('test'),
      toRead: () => this.setMode('read'), toHalf: () => this.setMode('half'), toTest: () => this.setMode('test'),
      isRead: s.mode === 'read', isHalf: s.mode === 'half', flip: () => this.setState({ odd: !s.odd, peek: {} }),
      canReveal: s.mode === 'test' && !done, canHide: s.mode === 'test' && done,
      showWord: () => this.reveal('word'), showPhrase: () => this.reveal('phrase'), showAll: () => this.reveal('all'), hideAgain: () => this.setState({ shown: 0 }),

      next: this.next, prev: this.prev, atStart: s.ci === 0 && isV && s.ii === 0,
      nextItem: !last, nextHadith: last && isV, nextChapter: last && !isV && s.ci + 1 < all.length, nextEnd: last && !isV && s.ci + 1 >= all.length,
      nextOrd: (all[s.ci + 1] || { o: '' }).o.replace(/ون$/, 'ين'),
      fin: D.fin, restart: () => this.go(0, 'v', 0),

      introTitle: intro.t,
      introTabs: D.intros.map((x, k) => ({ t: x.t, on: k === s.intro, bg: k === s.intro ? '#eef0f3' : 'transparent', ink: k === s.intro ? '#1e2532' : '#5a6270', go: introGo(k) })),
      introParas: intro.p.flatMap((p, k) => [lines(p)].concat(k === 0 && intro.f ? intro.f.map((x) => lines(x, { size: '.8em', ink: '#5a6270' })) : [])),
    };
  }

  render() {
    const v = this.renderVals();
    return html`
      <div class=${v.appClass} lang="ar" dir="rtl" tabIndex="-1" onKeyDown=${v.onKey} style="--z: ${v.zoom}; height: 100vh; min-height: 560px; box-sizing: border-box; padding: 16px; display: flex; flex-direction: column; gap: 16px; background: #f6f7f9; color: #1e2532; font-family: Tajawal, 'Segoe UI', Tahoma, sans-serif; outline: none">

        <header class="bar" style="flex: none; display: flex; align-items: center; gap: 20px; min-height: 78px; padding: 12px 26px; border-radius: 26px; background: linear-gradient(180deg, #35425d, #242b3b); color: #ffffff">
          <img src="assets/logo.png" alt="صناع المصلحين" style="flex: none; width: 137px; height: 48px; object-fit: contain" />
          <span class="wide" aria-hidden="true" style="flex: none; width: 1px; height: 38px; background: rgba(255,255,255,.2)"></span>
          <h1 class="wide" style="margin: 0; flex: 1; min-width: 0; font-family: Amiri, serif; font-size: 31px; line-height: 1.5; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">المنهاج من ميراث النبوّة</h1>
          <span class="phone" style="flex: 1"></span>
          <button type="button" class="wide" onClick=${v.openIntro} style="min-height: 44px; padding: 0 14px; border: 0; border-radius: 10px; background: transparent; color: #ffffff; font-size: 16px; font-weight: 500">المقدمات</button>
          <div role="group" aria-label="حجم النص" style="flex: none; display: flex; gap: 6px">
            <button type="button" onClick=${v.smaller} disabled=${v.atMin} aria-label="تصغير النص" style="width: 44px; height: 44px; border: 0; border-radius: 10px; background: rgba(255,255,255,.12); color: #ffffff; font-size: 16px; font-weight: 700">أ</button>
            <button type="button" onClick=${v.larger} disabled=${v.atMax} aria-label="تكبير النص" style="width: 44px; height: 44px; border: 0; border-radius: 10px; background: rgba(255,255,255,.12); color: #ffffff; font-size: 25px; font-weight: 700">أ</button>
          </div>
          <button type="button" class="phone" onClick=${v.openMenu} style="flex: none; align-items: center; min-height: 44px; padding: 0 14px; border: 0; border-radius: 10px; background: #ffffff; color: #35425d; font-size: 16px; font-weight: 700">الأبواب</button>
        </header>

        <div style="flex: 1; min-height: 0; display: flex; gap: 16px">

          <aside class=${v.sideClass} aria-label="الأبواب" style="flex: none; width: 324px; display: flex; flex-direction: column; border: 1px solid #e9ebef; border-radius: 24px; background: #ffffff; box-shadow: 0 6px 22px -4px rgba(35,43,60,.07); overflow: hidden">
            <div style="flex: none; padding: 16px 16px 12px; display: flex; flex-direction: column; gap: 12px">
              <div class="phone" style="align-items: center; justify-content: space-between">
                <h2 style="margin: 0; font-size: 22px; font-weight: 700">الأبواب</h2>
                <button type="button" onClick=${v.closeMenu} style="min-height: 44px; padding: 0 16px; border: 0; border-radius: 10px; background: #eef0f3; color: #35425d; font-size: 15px; font-weight: 700">إغلاق</button>
              </div>
              <label for="matn-search" style="display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 14px; border-radius: 10px; background: #f6f7f9; box-shadow: inset 0 0 0 1px #e4e7ec; color: #5a6270">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true" style="flex: none"><circle cx="7.5" cy="7.5" r="5.5" stroke="currentColor" stroke-width="2"></circle><path d="M11.6 11.6 15.5 15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>
                <input id="matn-search" type="text" inputmode="search" autocomplete="off" value=${v.q} onInput=${v.onSearch} onKeyDown=${v.onSearchKey} placeholder="كلمة أو رقم حديث" aria-label="البحث في المتن بكلمة أو برقم الحديث" style="flex: 1; min-width: 0; height: 46px; padding: 0; border: 0; outline: 0; background: transparent; color: #1e2532; font-family: inherit; font-size: 16px" />
              </label>
              <button type="button" class="row summary" aria-current=${v.trackCur} onClick=${v.openTrack}>
                <span class="summary-line"><b>متابعة الحفظ</b><span>${v.keptAll} من ${v.total}</span></span>
                <span class="meter" aria-hidden="true"><span style="width: ${v.share}"></span></span>
              </button>
            </div>
            <div class="thin" ref=${v.setList} style="flex: 1; min-height: 0; overflow-y: auto; padding: 0 10px 14px">
              ${v.listing && html`
                ${v.chapters.map((c) => html`
                  <button type="button" class="row" aria-current=${c.cur} onClick=${c.go} title=${c.full} style="width: 100%; display: flex; align-items: flex-start; gap: 12px; padding: 10px; border: 0; border-radius: 14px; background-color: transparent; color: #1e2532; text-align: start">
                    <span class="num" style="flex: none; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; border-radius: 10px; background-color: #e7eaf0; color: #35425d; font-size: 17px; font-weight: 700">${c.n}</span>
                    <span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px">
                      <span class="two" style="font-family: Amiri, serif; font-size: 18px; line-height: 1.65">${c.t}</span>
                      <span style="font-size: 13px; line-height: 1.6; color: #5a6270">${c.nv}، ${c.nh}</span>
                      ${c.started && html`<span class="kept-line">${c.kept}<span class="meter" aria-hidden="true"><span style="width: ${c.share}"></span></span></span>`}
                    </span>
                  </button>
                `)}
                <h2 style="margin: 14px 10px 4px; font-size: 15px; font-weight: 700; color: #5a6270">المقدمات</h2>
                ${v.introRows.map((r) => html`
                  <button type="button" class="row" aria-current=${r.cur} onClick=${r.go} style="width: 100%; min-height: 46px; padding: 6px 12px; border: 0; border-radius: 12px; background-color: transparent; color: #1e2532; font-size: 16px; text-align: start">${r.t}</button>
                `)}
              `}
              ${v.searching && html`
                <p role="status" style="margin: 2px 10px 8px; font-size: 14px; font-weight: 700; color: #5a6270">${v.found}</p>
                ${v.results.map((r) => html`
                  <button type="button" class="row" onClick=${r.go} style="width: 100%; display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border: 0; border-radius: 14px; background-color: transparent; color: #1e2532; text-align: start">
                    <span style="font-size: 13px; font-weight: 700; color: #7a560f">${r.where}</span>
                    <span style="font-family: Amiri, serif; font-size: 18px; line-height: 1.75">${r.p.map((g) => html`<span class=${g.c}>${g.s}</span> `)}</span>
                  </button>
                `)}
              `}
            </div>
          </aside>

          <main style="flex: 1; min-width: 0; display: flex; flex-direction: column">

            ${v.isStage && html`
              <div class="headbox" style="flex: none; padding: 2px 10px 14px">
                <p style="margin: 0; font-size: 16px; line-height: 1.6; font-weight: 700; color: #7a560f; white-space: nowrap">${v.chOrd}</p>
                <h2 style="margin: 0; min-width: 0; font-size: 26px"><button type="button" class=${v.titleClass} onClick=${v.toggleTitle} aria-expanded=${v.titleOpen} style="width: 100%; padding: 0; border: 0; background: none; color: #1e2532; font-family: Amiri, serif; font-size: inherit; line-height: 1.7; font-weight: 700; text-align: start; text-wrap: pretty">${v.chTitle}</button></h2>
              </div>

              <div class="tabs" style="flex: none; display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0 8px; padding-inline: 24px 8px">
                <button type="button" onClick=${v.showV} aria-pressed=${v.isV} style="min-height: ${v.tabV.h}; padding: 0 22px; border: 0; border-radius: 16px 16px 0 0; background: ${v.tintV}; color: #1e2532; font-size: 18px; font-weight: ${v.tabV.w}">الآيات <span style="font-weight: 500; color: #434955">${v.countV}</span></button>
                <button type="button" onClick=${v.showH} aria-pressed=${v.isH} style="min-height: ${v.tabH.h}; padding: 0 22px; border: 0; border-radius: 16px 16px 0 0; background: ${v.tintH}; color: #1e2532; font-size: 18px; font-weight: ${v.tabH.w}">الأحاديث <span style="font-weight: 500; color: #434955">${v.countH}</span></button>
                <div class="strip thin" ref=${v.setStrip} role="group" aria-label="الانتقال داخل الباب" style="flex: 1 1 200px; min-width: 0; display: flex; overflow-x: auto; padding: 4px">
                  ${v.dots.map((d) => html`
                    <button type="button" class=${d.cls} aria-current=${d.cur} onClick=${d.go} aria-label=${d.label} style="flex: none; min-width: 44px; height: 44px; margin-inline-start: ${d.push}; padding: 0 8px; border: 0; border-radius: 9999px; background: ${d.bg}; color: ${d.ink}; font-size: 16px; font-weight: 700">${d.n}</button>
                  `)}
                </div>
              </div>

              <section class="card" aria-label="العرض" onTouchStart=${v.touchStart} onTouchEnd=${v.touchEnd} style="flex: 1; min-height: 0; display: flex; flex-direction: column; border-radius: 24px; background: ${v.tint}; box-shadow: 0 2px 6px -2px rgba(35,43,60,.06), 0 12px 30px -6px rgba(35,43,60,.1)">
                <div class="track">
                  <p class="where" aria-live="polite" style="flex: none; margin: 0; font-size: 17px; line-height: 1.5; font-weight: 700; color: #35425d">
                    ${v.isV && html`الآية ${v.pos} من ${v.of}`}
                    ${v.isH && html`الحديث ${v.num}`}
                  </p>
                  <span class="history">${v.history}</span>
                  <div class="marks">
                    ${v.isDone && html`<button type="button" class="mark" aria-pressed=${v.revised} onClick=${v.toggleRevised}>${tick}مراجعة اليوم</button>`}
                    <button type="button" class="mark" aria-pressed=${v.isDone} onClick=${v.toggleDone}>${tick}تمّ الحفظ</button>
                  </div>
                </div>

                <div class="pane thin" ref=${v.setPane} style="flex: 1; min-height: 0; overflow-y: auto; display: flex; padding: 8px 56px 24px">
                  <div class="sheet" style="--fs: ${v.fs}; width: 100%; max-width: 860px; margin: auto">
                    ${v.blocks.map((b) => html`
                      <p class=${b.cls}>${b.words.map((w) => html`${w.vis && html`<span class="w">${w.p.map((g) => html`<span class=${g.c}>${g.s}</span>`)}</span>`}${w.hid && html`<button type="button" class="w hid" tabIndex="-1" aria-label="كلمة مخفية" onClick=${w.tap}>${w.p.map((g) => html`<span class=${g.c}>${g.s}</span>`)}</button>`} `)}</p>
                    `)}
                  </div>
                </div>

                <div class="dock" style="flex: none; display: flex; align-items: center; gap: 10px; margin: 0 12px 12px; padding: 10px; border-radius: 18px; background: #ffffff; box-shadow: 0 6px 22px -4px rgba(35,43,60,.07)">
                  <button type="button" class="step soft" onClick=${v.prev} disabled=${v.atStart} style="min-width: 118px; min-height: 52px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 18px; border: 0; border-radius: 10px; background: #eef0f3; color: #35425d; font-size: 17px; font-weight: 700"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3l5 5-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>السابق</button>
                  <div class="mid" style="flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
                    <div class="modes" role="group" aria-label="طريقة العرض" style="display: flex; gap: 4px; padding: 4px; border-radius: 12px; background: #eef0f3">
                      <button type="button" onClick=${v.toRead} aria-pressed=${v.mRead.on} style="min-height: 44px; padding: 0 18px; border: 0; border-radius: 8px; background: ${v.mRead.bg}; color: ${v.mRead.ink}; font-size: 16px; font-weight: 700">قراءة</button>
                      <button type="button" onClick=${v.toHalf} aria-pressed=${v.mHalf.on} style="min-height: 44px; padding: 0 18px; border: 0; border-radius: 8px; background: ${v.mHalf.bg}; color: ${v.mHalf.ink}; font-size: 16px; font-weight: 700">تثبيت</button>
                      <button type="button" onClick=${v.toTest} aria-pressed=${v.mTest.on} style="min-height: 44px; padding: 0 18px; border: 0; border-radius: 8px; background: ${v.mTest.bg}; color: ${v.mTest.ink}; font-size: 16px; font-weight: 700">تسميع</button>
                    </div>
                    <div class="acts" style="flex: 1 1 auto; min-height: 44px; display: flex; align-items: center; justify-content: center; gap: 6px">
                      ${v.isRead && html`
                        <button type="button" class="soft" onClick=${v.addRep} style="min-height: 44px; padding: 0 16px; border: 0; border-radius: 10px; background: transparent; box-shadow: inset 0 0 0 1.5px #35425d; color: #35425d; font-size: 16px; font-weight: 700; display: flex; align-items: center; gap: 10px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3M20 5v6h-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>التكرار${v.hasReps && html`<span style="min-width: 1.1em; font-size: 20px; font-weight: 800; text-align: center">${v.reps}</span>`}</button>
                        ${v.hasReps && html`
                          <button type="button" class="soft" onClick=${v.resetReps} aria-label="تصفير عدد التكرار" style="width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border: 0; border-radius: 10px; background: transparent; color: #35425d"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg></button>
                        `}
                      `}
                      ${v.isHalf && html`
                        <button type="button" class="soft" onClick=${v.flip} style="min-height: 44px; padding: 0 16px; border: 0; border-radius: 10px; background: transparent; box-shadow: inset 0 0 0 1.5px #35425d; color: #35425d; font-size: 16px; font-weight: 700">بدّل الكلمات</button>
                      `}
                      ${v.canReveal && html`
                        <span style="font-size: 15px; color: #434955">أظهِر</span>
                        <button type="button" class="soft" onClick=${v.showWord} style="min-height: 44px; padding: 0 14px; border: 0; border-radius: 10px; background: transparent; box-shadow: inset 0 0 0 1.5px #35425d; color: #35425d; font-size: 16px; font-weight: 700">كلمة</button>
                        <button type="button" class="soft" onClick=${v.showPhrase} style="min-height: 44px; padding: 0 14px; border: 0; border-radius: 10px; background: transparent; box-shadow: inset 0 0 0 1.5px #35425d; color: #35425d; font-size: 16px; font-weight: 700">جملة</button>
                        <button type="button" class="soft" onClick=${v.showAll} style="min-height: 44px; padding: 0 14px; border: 0; border-radius: 10px; background: transparent; box-shadow: inset 0 0 0 1.5px #35425d; color: #35425d; font-size: 16px; font-weight: 700">الكل</button>
                      `}
                      ${v.canHide && html`
                        <button type="button" class="soft" onClick=${v.hideAgain} style="min-height: 44px; padding: 0 16px; border: 0; border-radius: 10px; background: transparent; box-shadow: inset 0 0 0 1.5px #35425d; color: #35425d; font-size: 16px; font-weight: 700">إعادة الإخفاء</button>
                      `}
                    </div>
                  </div>
                  <button type="button" class="step go" onClick=${v.next} style="min-width: 150px; min-height: 52px; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 20px; border: 0; border-radius: 10px; background: #35425d; color: #ffffff; font-size: 17px; font-weight: 700">
                    ${v.nextItem && html`<span>التالي</span>`}
                    ${v.nextHadith && html`<span>إلى الأحاديث</span>`}
                    ${v.nextChapter && html`<span>إلى ${v.nextOrd}</span>`}
                    ${v.nextEnd && html`<span>الختام</span>`}
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" style="flex: none"><path d="M10 3 5 8l5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg></button>
                </div>
              </section>
            `}

            ${v.isEnd && html`
              <section style="flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 32px; padding: 40px 24px; border-radius: 24px; background: ${v.tintH}; text-align: center">
                <p style="margin: 0; font-family: Amiri, serif; font-size: 52px; line-height: 1.6; font-weight: 700">${v.fin}</p>
                <div style="display: flex; flex-wrap: wrap; justify-content: center; gap: 12px">
                  <button type="button" class="soft" onClick=${v.prev} style="min-height: 52px; padding: 0 22px; border: 0; border-radius: 10px; background: #ffffff; color: #35425d; font-size: 17px; font-weight: 700">السابق</button>
                  <button type="button" class="go" onClick=${v.restart} style="min-height: 52px; padding: 0 24px; border: 0; border-radius: 10px; background: #35425d; color: #ffffff; font-size: 17px; font-weight: 700">العودة إلى الباب الأول</button>
                </div>
              </section>
            `}

            ${v.isTrack && html`
              <section class="progress">
                <div class="progress-head">
                  <h2>متابعة الحفظ</h2>
                  <button type="button" class="soft outline" onClick=${v.backToStage}>العودة إلى الحفظ</button>
                </div>
                <div class="progress-body thin" ref=${v.setPane}>
                  <p class="progress-total">حفظت ${v.keptAll} من ${v.total}</p>
                  <div class="meter big" aria-hidden="true"><span style="width: ${v.share}"></span></div>
                  <dl class="sums">${v.sums.map((x) => html`<div><dt>${x.t}</dt><dd>${x.n} <span>من ${x.of}</span></dd></div>`)}</dl>
                  <h3>النسخة الاحتياطية</h3>
                  <p class="hint">تقدّمك محفوظ في هذا المتصفح وحده. احفظه في ملف لتستعيده إذا حُذفت بيانات المتصفح، أو لتنقله إلى جهاز آخر.</p>
                  <div class="backup">
                    <button type="button" class="soft outline" onClick=${v.backup} disabled=${v.nothingSaved}>حفظ نسخة</button>
                    <button type="button" class="soft outline" onClick=${v.pickFile}>استعادة من ملف</button>
                    <input type="file" ref=${v.setFile} onChange=${v.restore} hidden aria-label="ملف النسخة الاحتياطية" />
                  </div>
                  <div class="notice" role="status">${v.note}${v.canUndo && html`<button type="button" class="soft" onClick=${v.undoRestore}>تراجع</button>`}</div>
                  <h3>للمراجعة، الأقدم أولًا</h3>
                  ${v.nothingYet && html`<p class="hint">إذا حفظت آية أو حديثًا فاضغط «تمّ الحفظ»، ليظهر هنا للمراجعة.</p>`}
                  ${v.revise.map((r) => html`
                    <button type="button" class="row revise" onClick=${r.go}>
                      <span class="revise-top"><b>${r.where}</b><span>${r.when}</span></span>
                      <span class="revise-text">${r.p.map((g) => html`<span class=${g.c}>${g.s}</span> `)}${r.more}</span>
                    </button>
                  `)}
                </div>
              </section>
            `}

            ${v.isIntro && html`
              <section style="flex: 1; min-height: 0; display: flex; flex-direction: column; border: 1px solid #e9ebef; border-radius: 24px; background: #ffffff; overflow: hidden">
                <div style="flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 14px 18px; border-bottom: 1px solid #eef0f3">
                  ${v.introTabs.map((t) => html`
                    <button type="button" aria-pressed=${t.on} onClick=${t.go} style="min-height: 44px; padding: 0 16px; border: 0; border-radius: 10px; background: ${t.bg}; color: ${t.ink}; font-size: 16px; font-weight: 700">${t.t}</button>
                  `)}
                  <button type="button" class="soft" onClick=${v.backToStage} style="min-height: 44px; margin-inline-start: auto; padding: 0 16px; border: 0; border-radius: 10px; background: transparent; box-shadow: inset 0 0 0 1.5px #35425d; color: #35425d; font-size: 16px; font-weight: 700">العودة إلى الحفظ</button>
                </div>
                <div class="thin" ref=${v.setPane} style="flex: 1; min-height: 0; overflow-y: auto; padding: 28px 24px 48px">
                  <article class="prose" style="max-width: 760px; margin: 0 auto; font-family: Amiri, serif; font-size: calc(22px * var(--s) * var(--z)); line-height: 2">
                    <h2 style="margin: 0 0 12px; font-size: 1.5em; line-height: 1.6; font-weight: 700">${v.introTitle}</h2>
                    ${v.introParas.map((b) => html`
                      <p style="margin: 0 0 .7em; font-size: ${b.size}; font-weight: ${b.weight}; color: ${b.ink}">${b.p.map((g) => html`<span class=${g.c}>${g.s}</span>`)}</p>
                    `)}
                  </article>
                </div>
              </section>
            `}

          </main>
        </div>
      </div>
    `;
  }
}

render(html`<${App} />`, document.getElementById('root'));
})();
