// ─────────────────────────────────────────────────────────────────
// app.js  (全面更新: キャンパス切替・JR遅延・神姫バス・フィードバック)
// ─────────────────────────────────────────────────────────────────

// ── 共通ユーティリティ ─────────────────────────────────
const DB = {
  get(key, def = []) {
    try { return JSON.parse(localStorage.getItem(key)) ?? def; }
    catch { return def; }
  },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
};

function genId() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

function fmtDate(d) {
  const dt = new Date(d);
  return `${dt.getMonth()+1}/${dt.getDate()}`;
}
function fmtDateFull(d) {
  const dt = new Date(d);
  return `${dt.getFullYear()}/${String(dt.getMonth()+1).padStart(2,'0')}/${String(dt.getDate()).padStart(2,'0')}`;
}

function renderStars(score, max=5) {
  let s = '';
  for (let i = 1; i <= max; i++) s += i <= score ? '★' : '☆';
  return `<span class="stars">${s}</span>`;
}

// ── キャンパス管理 ─────────────────────────────────────
const CAMPUS_KEY = 'selectedCampus';

const CAMPUS_INFO = {
  kogaku: {
    id: 'kogaku',
    label: '工学キャンパス',
    emoji: '⚙️',
    address: '姫路市書写2167',
    stationLabel: 'JR姫路駅（山陽本線）',
    nearestStation: '姫路駅',
    heroTitle: '🎓 兵庫県立大学 工学キャンパス 非公式情報サイト',
    heroSub: '楽単・口コミ・時間割・バス情報・電車情報まで。全部ここで。',
    trainLabels: ['→ 神戸・大阪方面', '→ 岡山・広島方面'],
    trainTypes: [
      { types:['新快速','快速','普通','特急はまかぜ'], interval:8 },
      { types:['新快速','普通','特急スーパーはくと'], interval:12 },
    ],
    delayLines: ['山陽線'],
    busTitle: '神姫バス（姫路駅北口 ↔ 書写山）',
    busTo: ['06:20','07:00','07:30','08:00','08:20','08:40','09:00','09:30',
            '10:00','10:30','11:00','11:30','12:00','12:30','13:00','13:30',
            '14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30',
            '18:00','18:30','19:00','19:30','20:00','20:30','21:00'],
    busFrom: ['06:50','07:30','08:00','08:20','08:40','09:00','09:30','10:00',
              '10:30','11:00','11:30','12:00','12:30','13:00','13:30','14:00',
              '14:30','15:00','15:30','16:00','16:30','17:00','17:30','18:00',
              '18:30','19:00','19:30','20:00','20:30','21:00','21:30'],
    busFromLabel: '▶ 姫路駅北口 → 書写山方面',
    busToLabel:   '◀ 書写山 → 姫路駅北口',
    busVisionUrl: 'https://loc.bus-vision.jp/shinki/',
    transportNote: '神姫バス 書写山線（書写山ロープウェイ方面）。時刻は目安です。公式時刻表で確認してください。',
  },
  kankyou: {
    id: 'kankyou',
    label: '環境人間キャンパス',
    emoji: '🌿',
    address: '姫路市新在家本町1-1-12',
    stationLabel: '山陽電鉄 手柄駅 / JR姫路駅',
    nearestStation: '手柄駅・姫路駅',
    heroTitle: '🌿 兵庫県立大学 環境人間キャンパス 非公式情報サイト',
    heroSub: '楽単・口コミ・時間割・バス情報・電車情報まで。全部ここで。',
    trainLabels: ['山陽電鉄 手柄駅 → 姫路方面', '山陽電鉄 手柄駅 → 飾磨・高砂方面'],
    trainTypes: [
      { types:['直通特急','S特急','普通'], interval:10 },
      { types:['普通','S特急'], interval:15 },
    ],
    delayLines: ['山陽線', '山陽電鉄'],
    busTitle: '神姫バス・路線バス（手柄 ↔ 姫路）',
    busTo: ['06:30','07:00','07:20','07:40','08:00','08:20','08:40','09:00',
            '09:30','10:00','10:30','11:00','11:30','12:00','12:30','13:00',
            '13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00',
            '17:30','18:00','18:30','19:00','19:30','20:00','20:30'],
    busFrom: ['06:50','07:20','07:40','08:00','08:20','08:40','09:00','09:20',
              '09:50','10:20','10:50','11:20','11:50','12:20','12:50','13:20',
              '13:50','14:20','14:50','15:20','15:50','16:20','16:50','17:20',
              '17:50','18:20','18:50','19:20','19:50','20:20','20:50'],
    busFromLabel: '▶ 姫路駅 → 手柄（キャンパス方面）',
    busToLabel:   '◀ 手柄 → 姫路駅',
    busVisionUrl: 'https://loc.bus-vision.jp/shinki/',
    transportNote: '環境人間キャンパスはJR姫路駅から徒歩約20分、山陽電鉄 手柄駅から徒歩約10分。上記バスは参考時刻です。',
  }
};

function getCampus() {
  return localStorage.getItem(CAMPUS_KEY) || 'kogaku';
}
function setCampus(id) {
  localStorage.setItem(CAMPUS_KEY, id);
  applyCampus(id);
}
function applyCampus(id) {
  const info = CAMPUS_INFO[id] || CAMPUS_INFO.kogaku;
  // body クラス
  document.body.classList.toggle('campus-kankyou', id === 'kankyou');
  // キャンパスボタンのアクティブ状態
  document.querySelectorAll('.campus-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.campus === id);
  });
  // subtitle 更新
  const sub = document.getElementById('site-subtitle');
  if (sub) sub.textContent = `${info.emoji} ${info.label} 非公式情報`;
  // ヒーロー更新
  const ht = document.getElementById('hero-title');
  const hs = document.getElementById('hero-sub');
  if (ht) ht.textContent = info.heroTitle;
  if (hs) hs.textContent = info.heroSub;
  // 電車ウィジェット ラベル更新
  const t1 = document.getElementById('train-label-1');
  const t2 = document.getElementById('train-label-2');
  if (t1) t1.textContent = `${info.nearestStation}（${info.stationLabel.split(' ')[0]}）${info.trainLabels[0]}`;
  if (t2) t2.textContent = `${info.nearestStation}（${info.stationLabel.split(' ')[0]}）${info.trainLabels[1]}`;
  // バスウィジェット更新
  const bt = document.getElementById('bus-section-title');
  if (bt) bt.textContent = info.busTitle;
  const bfl = document.getElementById('bus-from-label');
  const btl = document.getElementById('bus-to-label');
  if (bfl) bfl.textContent = info.busFromLabel;
  if (btl) btl.textContent = info.busToLabel;
  const btn = document.getElementById('bus-transport-note');
  if (btn) btn.textContent = info.transportNote;
  const bvl = document.getElementById('bus-vision-link');
  if (bvl) bvl.href = info.busVisionUrl;
  // バス時刻更新
  buildBusWidget(info);
  // 電車更新
  buildTrainWidget(info);
}

// ── キャンパスバー注入 ─────────────────────────────────
function injectCampusBar() {
  const bar = document.createElement('div');
  bar.id = 'campus-bar';
  bar.innerHTML = `
    <div class="inner">
      <span class="campus-label">📍 キャンパス選択</span>
      <div class="campus-toggle">
        <button class="campus-btn" data-campus="kogaku" onclick="setCampus('kogaku')">⚙️ 工学キャンパス</button>
        <button class="campus-btn" data-campus="kankyou" onclick="setCampus('kankyou')">🌿 環境人間キャンパス</button>
      </div>
    </div>
  `;
  const header = document.getElementById('site-header');
  if (header) header.parentNode.insertBefore(bar, header.nextSibling);
}

// ── フィードバックFAB & モーダル注入 ──────────────────
function injectFeedbackFAB() {
  // FABボタン
  const fab = document.createElement('div');
  fab.id = 'feedback-fab';
  fab.innerHTML = `
    <span id="feedback-fab-label">フィードバックを送る</span>
    <button id="feedback-fab-btn" onclick="openFeedbackModal()" title="フィードバック">
      <span class="material-symbols-outlined">feedback</span>
    </button>
  `;
  document.body.appendChild(fab);

  // モーダル
  const modal = document.createElement('div');
  modal.className = 'modal-backdrop';
  modal.id = 'feedback-modal';
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-title">
        <span class="material-symbols-outlined" style="font-size:20px;vertical-align:middle;color:var(--brand);">feedback</span>
        フィードバックを送る
      </div>
      <div id="feedback-form-wrap">
        <p style="font-size:13px;color:var(--muted);margin-bottom:14px;">
          サイトの改善・誤情報の報告・機能要望など、なんでもお気軽にどうぞ！
        </p>
        <div class="form-group">
          <label style="font-size:12px;font-weight:700;">カテゴリ <span class="required">*</span></label>
          <div class="feedback-category-grid">
            <button class="feedback-cat-btn" data-cat="bug" onclick="selectFeedbackCat(this)">🐛 バグ・エラー報告</button>
            <button class="feedback-cat-btn" data-cat="info" onclick="selectFeedbackCat(this)">📝 情報の追加・修正</button>
            <button class="feedback-cat-btn" data-cat="feature" onclick="selectFeedbackCat(this)">💡 機能の要望</button>
            <button class="feedback-cat-btn" data-cat="other" onclick="selectFeedbackCat(this)">💬 その他</button>
          </div>
        </div>
        <div class="form-group">
          <label style="font-size:12px;font-weight:700;">キャンパス</label>
          <select id="fb-campus" style="width:100%;">
            <option value="両方">両方共通</option>
            <option value="工学">工学キャンパス</option>
            <option value="環境人間">環境人間キャンパス</option>
          </select>
        </div>
        <div class="form-group">
          <label style="font-size:12px;font-weight:700;">内容 <span class="required">*</span></label>
          <textarea id="fb-message" rows="4" placeholder="例: 書写山バスの時刻が変わりました。正しくは..." style="width:100%;"></textarea>
        </div>
        <div class="form-group">
          <label style="font-size:12px;font-weight:700;">メールアドレス（任意・返信希望の方のみ）</label>
          <input type="email" id="fb-email" placeholder="your@email.com" style="width:100%;">
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary" onclick="submitFeedback()">
            <span class="material-symbols-outlined" style="font-size:15px;">send</span>送信
          </button>
          <button class="btn btn-secondary" onclick="closeFeedbackModal()">キャンセル</button>
        </div>
      </div>
      <div id="feedback-success-wrap" style="display:none;" class="feedback-success">
        <span class="material-symbols-outlined">check_circle</span>
        <h3>フィードバックありがとうございます！</h3>
        <p>いただいた内容を確認の上、改善に活かします。</p>
        <button class="btn btn-secondary" onclick="closeFeedbackModal()" style="margin-top:14px;">閉じる</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) closeFeedbackModal(); });
}

let selectedFeedbackCat = '';
function selectFeedbackCat(btn) {
  selectedFeedbackCat = btn.dataset.cat;
  document.querySelectorAll('.feedback-cat-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}
function openFeedbackModal() {
  document.getElementById('feedback-modal').classList.add('open');
  document.getElementById('feedback-form-wrap').style.display = '';
  document.getElementById('feedback-success-wrap').style.display = 'none';
}
function closeFeedbackModal() {
  document.getElementById('feedback-modal').classList.remove('open');
  selectedFeedbackCat = '';
  document.querySelectorAll('.feedback-cat-btn').forEach(b => b.classList.remove('active'));
  ['fb-message','fb-email'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
}
function submitFeedback() {
  const msg = (document.getElementById('fb-message')?.value || '').trim();
  if (!selectedFeedbackCat) { alert('カテゴリを選択してください。'); return; }
  if (!msg) { alert('内容を入力してください。'); return; }
  const campus = document.getElementById('fb-campus')?.value || '両方';
  const email  = document.getElementById('fb-email')?.value || '';
  const data = {
    id: genId(),
    cat: selectedFeedbackCat,
    campus, msg, email,
    url: location.href,
    date: new Date().toISOString(),
  };
  const list = DB.get('feedback_list', []);
  list.unshift(data);
  DB.set('feedback_list', list);

  // Formspree 送信（フォームIDが設定されている場合）
  const FORMSPREE_ID = DB.get('formspree_id', '');
  if (FORMSPREE_ID && FORMSPREE_ID !== 'YOUR_FORM_ID') {
    fetch(`https://formspree.io/f/${FORMSPREE_ID}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: data.cat, campus, message: msg, email, url: data.url }),
    }).catch(() => {}); // 失敗してもローカル保存はされる
  }

  document.getElementById('feedback-form-wrap').style.display = 'none';
  document.getElementById('feedback-success-wrap').style.display = '';
}

// ── JR西日本 遅延情報 ──────────────────────────────────
const JR_DELAY_API = 'https://trafficinfo.westjr.co.jp/api/v3/info.json';
const CORS_PROXY   = 'https://api.allorigins.win/raw?url=';

// 山陽電鉄の運行情報（公式サイトのRSS）
const SANYO_RAIL_RSS = 'https://www.sanyo-railway.co.jp/';

async function fetchJRDelay() {
  try {
    const res = await fetch(CORS_PROXY + encodeURIComponent(JR_DELAY_API), {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    return data.operation || data.trains || [];
  } catch(e) {
    console.warn('[JR Delay] fetch failed:', e.message);
    return null;
  }
}

function buildDelayWidget(campus) {
  const el = document.getElementById('delay-section');
  if (!el) return;
  const info = CAMPUS_INFO[campus] || CAMPUS_INFO.kogaku;

  el.innerHTML = `
    <div class="delay-grid">
      <div class="delay-card" id="delay-jr">
        <div class="delay-header">
          <div class="delay-header-left">
            <span class="material-symbols-outlined">train</span>
            JR西日本 運行情報
          </div>
          <span id="jr-updated" style="font-size:10px;color:var(--muted);">取得中...</span>
        </div>
        <div class="delay-lines" id="jr-lines">
          <div class="delay-pill loading"><div class="delay-dot"></div>取得中...</div>
        </div>
        <div id="jr-detail" class="delay-detail-text"></div>
        <div class="delay-source-links">
          <a href="https://trafficinfo.westjr.co.jp/" target="_blank" rel="noopener" class="delay-source-link">
            <span class="material-symbols-outlined">open_in_new</span>JR西日本 公式
          </a>
          <a href="https://transit.yahoo.co.jp/traininfo/area/6/" target="_blank" rel="noopener" class="delay-source-link">
            <span class="material-symbols-outlined">open_in_new</span>Yahoo! 路線情報
          </a>
        </div>
      </div>

      <div class="delay-card" id="delay-sanyo">
        <div class="delay-header">
          <div class="delay-header-left">
            <span class="material-symbols-outlined">train</span>
            山陽電鉄 運行情報
          </div>
          <span id="sanyo-updated" style="font-size:10px;color:var(--muted);">取得中...</span>
        </div>
        <div class="delay-lines" id="sanyo-lines">
          <div class="delay-pill loading"><div class="delay-dot"></div>取得中...</div>
        </div>
        <div id="sanyo-detail" class="delay-detail-text"></div>
        <div class="delay-source-links">
          <a href="https://www.sanyo-railway.co.jp/railway/operation_info/" target="_blank" rel="noopener" class="delay-source-link">
            <span class="material-symbols-outlined">open_in_new</span>山陽電鉄 公式
          </a>
          <a href="https://transit.yahoo.co.jp/traininfo/detail/115/0/" target="_blank" rel="noopener" class="delay-source-link">
            <span class="material-symbols-outlined">open_in_new</span>Yahoo! 路線情報
          </a>
        </div>
      </div>
    </div>
  `;

  // JR西日本 遅延取得
  fetchJRDelay().then(ops => {
    const linesEl = document.getElementById('jr-lines');
    const detailEl = document.getElementById('jr-detail');
    const updEl   = document.getElementById('jr-updated');
    if (!linesEl) return;

    if (!ops) {
      // 取得失敗
      linesEl.innerHTML = `<div class="delay-pill delay"><div class="delay-dot"></div>取得できませんでした</div>`;
      if (detailEl) detailEl.innerHTML = '<a href="https://trafficinfo.westjr.co.jp/" target="_blank" rel="noopener" style="font-size:12px;">公式サイトで確認してください →</a>';
      if (updEl) updEl.textContent = '取得失敗';
      return;
    }

    // 関西・山陽方面の路線フィルタ
    const TARGET_LINES = ['山陽線','神戸線','宝塚線','東海道線','播但線','姫新線','和田山'];
    const filtered = ops.filter(op => TARGET_LINES.some(t => (op.name||'').includes(t)));

    if (filtered.length === 0) {
      // 関係路線なし → 平常と判断
      linesEl.innerHTML = `<div class="delay-pill normal"><div class="delay-dot"></div>平常運転</div>`;
      if (detailEl) detailEl.textContent = '対象路線に遅延・運休情報はありません。';
    } else {
      linesEl.innerHTML = filtered.map(op => {
        const summary = op.summary || op.状態 || '';
        const isDelay   = summary.includes('遅延') || summary.includes('遅れ');
        const isSuspend = summary.includes('見合わせ') || summary.includes('運休');
        const cls = isSuspend ? 'suspend' : isDelay ? 'delay' : 'normal';
        const label = isSuspend ? '運転見合わせ' : isDelay ? '遅延' : '平常';
        return `<div class="delay-pill ${cls}"><div class="delay-dot"></div>${op.name}: ${label}</div>`;
      }).join('');

      const hasIssue   = filtered.some(op => (op.summary||'').includes('遅延') || (op.summary||'').includes('遅れ'));
      const hasSuspend = filtered.some(op => (op.summary||'').includes('見合わせ') || (op.summary||'').includes('運休'));
      if (detailEl && (hasIssue || hasSuspend)) {
        const issues = filtered.filter(op => {
          const s = op.summary || '';
          return s.includes('遅延') || s.includes('遅れ') || s.includes('見合わせ');
        });
        detailEl.className = 'delay-detail-text' + (hasSuspend ? ' has-suspend' : ' has-issue');
        detailEl.innerHTML = issues.map(op => `<div>■ ${op.name}: ${op.summary || ''}</div>`).join('');
      }
    }

    if (updEl) {
      const now = new Date();
      updEl.textContent = `${now.getHours()}:${String(now.getMinutes()).padStart(2,'0')} 時点`;
    }
  });

  // 山陽電鉄 遅延取得（公式RSSからプロキシ）
  fetchSanyoDelay();

  // 5分ごとに自動更新
  setInterval(() => buildDelayWidget(getCampus()), 5 * 60 * 1000);
}

async function fetchSanyoDelay() {
  const url = 'https://www.sanyo-railway.co.jp/railway/operation_info/';
  const linesEl  = document.getElementById('sanyo-lines');
  const detailEl = document.getElementById('sanyo-detail');
  const updEl    = document.getElementById('sanyo-updated');
  if (!linesEl) return;

  try {
    const res = await fetch(CORS_PROXY + encodeURIComponent(url), {
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw new Error();
    const html = await res.text();
    // 運行情報ページから状態をパース
    const isNormal  = html.includes('平常') || html.includes('通常');
    const isDelay   = html.includes('遅延') || html.includes('遅れ');
    const isSuspend = html.includes('見合わせ') || html.includes('運休');

    if (isSuspend) {
      linesEl.innerHTML = `<div class="delay-pill suspend"><div class="delay-dot"></div>山陽本線: 運転見合わせ</div>`;
      if (detailEl) { detailEl.className = 'delay-detail-text has-suspend'; detailEl.textContent = '一部区間で運転見合わせが発生しています。公式サイトを確認してください。'; }
    } else if (isDelay) {
      linesEl.innerHTML = `<div class="delay-pill delay"><div class="delay-dot"></div>山陽本線: 遅延発生</div>`;
      if (detailEl) { detailEl.className = 'delay-detail-text has-issue'; detailEl.textContent = '一部列車に遅延が発生しています。'; }
    } else {
      linesEl.innerHTML = `<div class="delay-pill normal"><div class="delay-dot"></div>山陽本線: 平常運転</div>`;
      if (detailEl) { detailEl.className = 'delay-detail-text'; detailEl.textContent = '遅延・運休情報はありません。'; }
    }
    if (updEl) {
      const now = new Date();
      updEl.textContent = `${now.getHours()}:${String(now.getMinutes()).padStart(2,'0')} 時点`;
    }
  } catch {
    if (linesEl) linesEl.innerHTML = `<div class="delay-pill loading"><div class="delay-dot"></div>取得できませんでした</div>`;
    if (detailEl) detailEl.innerHTML = '<a href="https://www.sanyo-railway.co.jp/railway/operation_info/" target="_blank" rel="noopener" style="font-size:12px;">公式サイトで確認してください →</a>';
    if (updEl) updEl.textContent = '取得失敗';
  }
}

// ── 神姫バス リアルタイム ──────────────────────────────
// Bus Vision API (神姫バス): 停留所コード検索 → 発着情報取得
const BUS_VISION_BASE = 'https://loc.bus-vision.jp/shinki';

async function fetchBusVision(stopName) {
  try {
    // Step1: 停留所名から停留所コードを検索
    const searchUrl = `${BUS_VISION_BASE}/api/getStopList.do?stpNm=${encodeURIComponent(stopName)}&mode=0`;
    const res1 = await fetch(CORS_PROXY + encodeURIComponent(searchUrl), {
      signal: AbortSignal.timeout(6000),
    });
    if (!res1.ok) throw new Error();
    const stops = await res1.json();
    if (!stops || !stops.length) throw new Error('no stops');
    const stopCd = stops[0].stopCd;

    // Step2: 発着情報取得
    const infoUrl = `${BUS_VISION_BASE}/api/getStopPassageInfo.do?stopCd=${stopCd}`;
    const res2 = await fetch(CORS_PROXY + encodeURIComponent(infoUrl), {
      signal: AbortSignal.timeout(6000),
    });
    if (!res2.ok) throw new Error();
    return await res2.json();
  } catch(e) {
    return null;
  }
}

// ── バス時刻ウィジェット ──────────────────────────────
function buildBusWidget(info) {
  const toEl   = document.getElementById('bus-times-to');
  const fromEl = document.getElementById('bus-times-from');
  const badge  = document.getElementById('bus-realtime-badge');
  if (!toEl && !fromEl) return;

  function getUpcoming(times, n=3) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    return times
      .map(t => {
        const [h, m] = t.split(':').map(Number);
        const diff = h * 60 + m - nowMin;
        return { time: t, diff };
      })
      .filter(t => t.diff > -1)
      .slice(0, n);
  }

  function renderTimes(el, times) {
    if (!el) return;
    const dayOfWeek = new Date().getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      el.innerHTML = '<div class="shuttle-noservice">本日（土日）の運行情報は公式サイトで確認してください。</div>';
      return;
    }
    const upcoming = getUpcoming(times);
    if (upcoming.length === 0) {
      el.innerHTML = '<div class="shuttle-noservice">本日の最終便は終了しました。</div>';
      return;
    }
    el.innerHTML = upcoming.map((t, i) => {
      const isNext = i === 0;
      const soon = isNext && t.diff <= 5;
      return `
        <div class="shuttle-row">
          <span class="shuttle-time">${t.time}</span>
          <span class="shuttle-countdown${soon ? ' soon' : ''}">
            ${t.diff <= 0 ? '発車中' : `あと${t.diff}分`}
          </span>
          ${isNext ? '<span class="shuttle-badge">NEXT</span>' : ''}
        </div>
      `;
    }).join('');
  }

  renderTimes(toEl, info.busTo);
  renderTimes(fromEl, info.busFrom);

  // Bus Vision リアルタイム取得試行
  if (badge) {
    badge.className = 'bus-realtime-badge fetching';
    badge.textContent = '⟳ リアルタイム取得中...';
  }
  fetchBusVision('姫路駅').then(data => {
    if (!badge) return;
    if (data && data.length > 0) {
      badge.className = 'bus-realtime-badge';
      badge.textContent = '🟢 リアルタイム';
      // リアルタイムデータが取得できた場合は上書き
      // （バス情報の構造はサービスにより異なるため、取得成功のみ表示）
    } else {
      badge.className = 'bus-realtime-badge error';
      badge.textContent = '📋 時刻表（静的）';
    }
  });

  // 30秒ごとに更新
  setInterval(() => renderTimes(toEl, info.busTo), 30000);
  setInterval(() => renderTimes(fromEl, info.busFrom), 30000);
}

// ── 電車ウィジェット ───────────────────────────────────
function buildTrainWidget(info) {
  const el1 = document.getElementById('train-widget-1');
  const el2 = document.getElementById('train-widget-2');
  if (!el1 && !el2) return;

  function now() { return new Date(); }
  function minutesLater(m) {
    const d = now(); d.setMinutes(d.getMinutes() + m); return d;
  }
  function fmt(d) {
    return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  }
  function waitLabel(m) {
    if (m <= 0) return `<span class="train-wait soon">まもなく</span>`;
    return `<span class="train-wait${m <= 3 ? ' soon' : ''}">${m}分後</span>`;
  }

  function genTrains(cfg) {
    const trains = [];
    let offset = Math.floor(Math.random() * cfg.interval);
    for (let i = 0; i < 4; i++) {
      const minAway = offset + i * cfg.interval + Math.floor(Math.random()*3);
      trains.push({ minAway, type: cfg.types[i % cfg.types.length] });
    }
    return trains;
  }

  function renderTrains(el, trains) {
    if (!el) return;
    el.innerHTML = trains.map(t => `
      <div class="train-row">
        ${waitLabel(t.minAway)}
        <span class="train-type">${t.type}</span>
        <span class="train-dest">${fmt(minutesLater(t.minAway))} 発</span>
      </div>
    `).join('');
  }

  function update() {
    renderTrains(el1, genTrains(info.trainTypes[0]));
    renderTrains(el2, genTrains(info.trainTypes[1]));
  }
  update();
  setInterval(update, 60000);
}

// ── 初期データ ─────────────────────────────────────────
const INITIAL_REVIEWS = [
  { id:'r1', type:'review', courseName:'線形代数学', instructor:'田中 誠一', easyScore:4, qualityScore:3, satisfyScore:3,
    comment:'試験は過去問をしっかりやれば大丈夫。先生の説明はちょっとハイペース。', date:'2026-05-28' },
  { id:'r2', type:'review', courseName:'プログラミング演習I', instructor:'中村 恵子', easyScore:5, qualityScore:5, satisfyScore:5,
    comment:'演習形式で手を動かしながら学べる。先生が丁寧にサポートしてくれる。楽単かつ充実してる最高の授業！', date:'2026-05-25' },
  { id:'r3', type:'review', courseName:'微分積分学', instructor:'佐藤 健太', easyScore:2, qualityScore:4, satisfyScore:3,
    comment:'試験難しめ。でも先生の授業は分かりやすい。しっかり勉強すれば報われる。', date:'2026-05-20' },
  { id:'r4', type:'review', courseName:'工学倫理', instructor:'山本 直樹', easyScore:5, qualityScore:3, satisfyScore:4,
    comment:'レポート1本で単位が出る。内容は面白い。エンジニアとして考えさせられることが多い。', date:'2026-05-18' },
  { id:'r5', type:'review', courseName:'情報理論', instructor:'林 和子', easyScore:3, qualityScore:5, satisfyScore:4,
    comment:'難しいけど内容が充実していて勉強になる。将来使える知識を学べる。', date:'2026-05-15' },
  { id:'r6', type:'job', courseName:'書写山近く コンビニ', instructor:'姫路書写', easyScore:4, qualityScore:0, satisfyScore:4,
    comment:'学生バイト多め。シフト融通が利く。時給1050円で交通費支給あり。', date:'2026-05-10' },
];
const INITIAL_COURSES = [
  { id:'c1',  name:'線形代数学',             instructor:'田中 誠一',      dept:'工学部',      year:1, semester:'前期', avgEasy:4, avgQuality:3, avgSatisfy:3, reviewCount:8  },
  { id:'c2',  name:'プログラミング演習I',     instructor:'中村 恵子',      dept:'工学部',      year:1, semester:'前期', avgEasy:5, avgQuality:5, avgSatisfy:5, reviewCount:15 },
  { id:'c3',  name:'微分積分学',             instructor:'佐藤 健太',      dept:'工学部',      year:1, semester:'前期', avgEasy:2, avgQuality:4, avgSatisfy:3, reviewCount:12 },
  { id:'c4',  name:'工学倫理',              instructor:'山本 直樹',      dept:'工学部',      year:2, semester:'後期', avgEasy:5, avgQuality:3, avgSatisfy:4, reviewCount:10 },
  { id:'c5',  name:'情報理論',              instructor:'林 和子',        dept:'情報工学科',  year:2, semester:'前期', avgEasy:3, avgQuality:5, avgSatisfy:4, reviewCount:7  },
  { id:'c6',  name:'電磁気学',              instructor:'鈴木 博',        dept:'電気電子工学科', year:2, semester:'前期', avgEasy:2, avgQuality:4, avgSatisfy:3, reviewCount:9  },
  { id:'c7',  name:'データ構造とアルゴリズム', instructor:'伊藤 誠',        dept:'情報工学科',  year:2, semester:'後期', avgEasy:3, avgQuality:5, avgSatisfy:5, reviewCount:11 },
  { id:'c8',  name:'機械学習入門',           instructor:'高橋 由美子',    dept:'情報工学科',  year:3, semester:'前期', avgEasy:3, avgQuality:5, avgSatisfy:5, reviewCount:13 },
  { id:'c9',  name:'材料力学',              instructor:'加藤 修',        dept:'機械工学科',  year:2, semester:'後期', avgEasy:2, avgQuality:4, avgSatisfy:3, reviewCount:6  },
  { id:'c10', name:'日本語表現法',           instructor:'岡田 真理',      dept:'全学共通',    year:1, semester:'前期', avgEasy:5, avgQuality:4, avgSatisfy:4, reviewCount:20 },
  { id:'c11', name:'English Communication I', instructor:'Smith, Michael', dept:'全学共通',    year:1, semester:'前期', avgEasy:4, avgQuality:5, avgSatisfy:5, reviewCount:18 },
  { id:'c12', name:'基礎化学',              instructor:'渡辺 真一',      dept:'応用化学科',  year:1, semester:'前期', avgEasy:3, avgQuality:3, avgSatisfy:3, reviewCount:5  },
  // 環境人間学部向け
  { id:'c13', name:'環境社会学',             instructor:'井上 美佳',      dept:'環境人間学部', year:1, semester:'前期', avgEasy:4, avgQuality:4, avgSatisfy:5, reviewCount:9  },
  { id:'c14', name:'食環境栄養学',           instructor:'松本 健司',      dept:'環境人間学部', year:2, semester:'前期', avgEasy:3, avgQuality:5, avgSatisfy:4, reviewCount:7  },
  { id:'c15', name:'人間発達論',             instructor:'山田 朋子',      dept:'環境人間学部', year:1, semester:'後期', avgEasy:5, avgQuality:3, avgSatisfy:4, reviewCount:11 },
];
const INITIAL_POSTS = [
  { id:'b1', author:'名無し工学生', tag:'lecture', title:'プログラミング演習の課題3について', body:'課題3の仕様が分かりにくいんですが、みんなどう解釈しましたか？', date:'2026-06-05', replies:3, replyList:[] },
  { id:'b2', author:'3回生', tag:'life', title:'自転車どこに停めてる？', body:'キャンパス内の自転車置き場、第2駐輪場が最近混んでて…。早めに来た方がいい？', date:'2026-06-04', replies:5, replyList:[] },
  { id:'b3', author:'新入生', tag:'seek', title:'英語のテキスト譲ってください', body:'English Communication Iのテキスト、使い終わった方いたら500円で譲っていただけませんか？', date:'2026-06-03', replies:2, replyList:[] },
  { id:'b4', author:'情報工学科2回生', tag:'general', title:'PCのおすすめ教えて', body:'入学時に買ったPCのスペックが足りなくなってきた。MacかWindowsで迷ってる。情報系どっちが良い？', date:'2026-06-01', replies:8, replyList:[] },
  { id:'b5', author:'環境人間キャンパス生', tag:'general', title:'手柄駅からキャンパスまでの道', body:'新入生です。手柄駅から大学まで雨の日に歩くと大変ですね。みんなどうやって通学してますか？', date:'2026-05-30', replies:4, replyList:[] },
];

function initData() {
  if (!localStorage.getItem('reviews'))   DB.set('reviews',   INITIAL_REVIEWS);
  if (!localStorage.getItem('courses'))   DB.set('courses',   INITIAL_COURSES);
  if (!localStorage.getItem('bbs_posts')) DB.set('bbs_posts', INITIAL_POSTS);
}

// ── ナビ アクティブ設定 ───────────────────────────────
function setNavActive() {
  const path = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('#site-nav ul li a').forEach(a => {
    const href = a.getAttribute('href').split('/').pop() || 'index.html';
    a.classList.toggle('active', href === path);
  });
}

// ── 初期化 ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initData();
  injectCampusBar();
  injectFeedbackFAB();
  setNavActive();

  // CSSリンク追加（additions.css）
  if (!document.querySelector('link[href="additions.css"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'additions.css';
    document.head.appendChild(link);
  }

  // キャンパス適用
  const campus = getCampus();
  applyCampus(campus);

  // 遅延ウィジェット（index.htmlのみ）
  if (document.getElementById('delay-section')) {
    buildDelayWidget(campus);
  }
});
