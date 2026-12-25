/* =========================================================
   Tsukasa 的动漫小站 · 交互脚本
   1) 把 data.js 里的内容渲染到页面上
   2) 导航与滚动
   3) 点赞（Cloudflare Worker 接口）
   ========================================================= */

const DATA = window.SITE_DATA || {};
const $ = (sel, root = document) => root.querySelector(sel);

/* 把文字里的 < > & 等符号转义，避免内容里有特殊字符时页面错乱 */
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* 简介里的行内标记：先转义，再把符号换成真正的标签
   **文字**   → 加粗
   ==文字==   → 荧光笔高亮
   ~~文字~~   → 删除线
   {{文字}}   → 渐变彩字
   %%文字%%   → 遮罩（默认色块盖住，鼠标移上去才显示）
   没配对的符号不会生效，会原样显示 */
function rich(str) {
  return esc(str)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/==(.+?)==/g, '<mark class="hl">$1</mark>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>')
    .replace(/\{\{(.+?)\}\}/g, '<span class="grad">$1</span>')
    .replace(/%%(.+?)%%/g, '<span class="veil" tabindex="0">$1</span>');
}

/* 摘要用：把正文里的标记剥掉，只留纯文字 */
function plainText(str) {
  return String(str ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')      // 图片整段去掉
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')   // 链接只留文字
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .trim();
}

/* 取第一篇「有文字」的段落当摘要（跳过纯图片段）；
   长文正文不在 data.js 里时，用它自己写的 summary */
function excerptOf(review) {
  const content = (review && review.content) || [];
  for (let i = 0; i < content.length; i++) {
    const t = plainText(content[i]);
    if (t) return t;
  }
  return plainText((review && review.summary) || '');
}

/* 评分（10 分制）→ 5 颗星，9 分 = 4.5 颗 */
function starsHTML(rating) {
  const score = Math.max(0, Math.min(10, Number(rating) || 0));
  if (rating == null || rating === '') return '';

  const stars = Math.round(score) / 2;   // 0 ~ 5，按半颗对齐
  let glyphs = '';
  for (let i = 1; i <= 5; i++) {
    const cls = stars >= i ? 'is-full' : stars >= i - 0.5 ? 'is-half' : '';
    glyphs += `<span class="star ${cls}">★</span>`;
  }

  return `<span class="stars" aria-label="评分 ${score} 分，满分 10 分">${glyphs}<b>${score.toFixed(1)}</b></span>`;
}

/* =========================================================
   入场动画
   每个 .reveal 元素自己进入画面时淡入，离开画面后复位。
   这样不依赖"整页有没有离开屏幕"，每张卡片都能反复播放。
   ========================================================= */
let revealIO = null;

function observeReveals(root) {
  const scope = root || document;
  const items = scope.querySelectorAll('.reveal:not(.is-in)');

  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }

  if (!revealIO) {
    revealIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        entry.target.classList.toggle('is-in', entry.isIntersecting);
      });
    }, { threshold: 0 });
  }

  items.forEach((el) => {
    // 刷新时已经在画面里的元素先直接显示，避免闪一下
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('is-in');
    revealIO.observe(el);
  });
}

/* =========================================================
   1. 渲染内容
   ========================================================= */

/* ---------- 关于我 ---------- */
// 社交账号仅使用 data.js 中配置的公开主页。
function socialLinks() {
  const accounts = DATA.accounts || {};
  const links = [
    ['github', 'GitHub', 'https://github.com/', '<path fill="currentColor" stroke="none" d="M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.06c-3.06.67-3.7-1.3-3.7-1.3-.5-1.26-1.22-1.6-1.22-1.6-1-.68.08-.67.08-.67 1.1.08 1.69 1.14 1.69 1.14.98 1.68 2.57 1.2 3.2.92.1-.71.38-1.2.7-1.48-2.44-.28-5.01-1.22-5.01-5.44 0-1.2.43-2.18 1.13-2.96-.11-.28-.49-1.4.11-2.91 0 0 .92-.3 3.03 1.13a10.5 10.5 0 0 1 5.52 0c2.1-1.43 3.03-1.13 3.03-1.13.6 1.51.22 2.63.11 2.91.7.78 1.13 1.76 1.13 2.96 0 4.23-2.57 5.16-5.02 5.43.4.34.75 1.01.75 2.04v3.02c0 .3.2.64.76.53A11 11 0 0 0 12 1Z"/>'],
    ['bangumi', 'Bangumi', 'https://bangumi.tv/user/', '<rect x="2" y="5" width="20" height="16" rx="5"/><path d="M6 12h2m8 0h2m-9 3q3 4 6 0M12 5l4-4"/>'],
    ['bilibili', '哔哩哔哩', 'https://space.bilibili.com/', '<rect x="2" y="6" width="20" height="15" rx="4"/><path d="M6 2l4 4m8-4-4 4m-6 6v3m8-3v3"/>']
  ];
  return links.filter(([key]) => accounts[key]).map(([key, label, url, icon]) =>
    `<a href="${url + encodeURIComponent(accounts[key])}" target="_blank" rel="noopener noreferrer" title="${label}" aria-label="${label}">
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${icon}</svg></a>`
  ).join('');
}

function renderActivity() {
  const box = $('#activityBox');
  const log = window.WATCH_LOG;
  const synced = log && log.user === DATA.accounts.bangumi && log.date;
  const end = new Date((synced || new Date(Date.now() + 8 * 3600000).toISOString().slice(0,10)) + 'T00:00:00Z');
  const weeks = 17;
  const last = (end.getUTCDay() + 6) % 7;
  const cells = [], months = [];
  let total = 0, active = 0, previous = 0;
  for (let i = 0; i < weeks * 7; i++) {
    const day = new Date(+end + (i - (weeks - 1) * 7 - last) * 86400000);
    const key = day.toISOString().slice(0, 10);
    if (day > end) break;
    // 每列以周四所属月份为准，跨月周归到天数更多的那一月。
    if (i % 7 === 0) {
      const mid = new Date(Math.min(+end, +day + 3 * 86400000));
      const month = mid.getUTCMonth() + 1;
      if (month !== previous && i < (weeks - 1) * 7) {
        months.push(`<span style="grid-column:${1+i/7}">${month}月</span>`);
        previous = month;
      }
    }
    const count = synced ? log.days[key] || 0 : 0;
    total += count;
    if (count) active++;
    const label = key + (synced ? ' · ' + count + ' 次进度更新' : ' · 暂无数据');
    cells.push(`<button type="button" data-level="${Math.min(count,4)}" aria-label="${label}" title="${label}" tabindex="${key === synced ? 0 : -1}"></button>`);
  }
  box.innerHTML = `<header><h2>追番日历</h2><span>近 ${weeks} 周</span></header>
    <p class="stats">${synced ? `<b>${active}</b> 天有记录　<b>${total}</b> 次进度更新` : '暂无观看记录'}</p>
    <div class="calendar">
      <div class="months">${months.join('')}</div>
      <div class="weekdays"><span>一</span><span>三</span><span>五</span><span>日</span></div>
      <div class="days">${cells.join('')}</div>
    </div>
    <div class="legend">少 ${[0,1,2,3,4].map(n=>`<i data-level="${n}"></i>`).join('')} 多</div>
    <p class="activity-note">${synced ? 'Bangumi · 截至 ' + synced : 'Bangumi · 暂未同步'}</p>`;
  const days = $('.days', box);
  const note = $('.activity-note', box);
  const base = note.textContent;
  const show = e => { if (e.target.title) note.textContent = e.target.title; };
  for (const type of ['pointerover','focusin','click']) days.addEventListener(type, show);
  days.addEventListener('pointerleave', () => { note.textContent = base; });
  days.addEventListener('focusout', () => { note.textContent = base; });
  days.addEventListener('keydown', e => {
    const step = { ArrowUp:-1, ArrowDown:1, ArrowLeft:-7, ArrowRight:7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = days.children[Array.from(days.children).indexOf(e.target) + step];
    if (next) { e.target.tabIndex = -1; next.tabIndex = 0; next.focus(); }
  });
}


function renderProfile() {
  const p = DATA.profile;
  const box = $('#profileBox');
  if (!p || !box) return;

  const bio = (p.bio || []).map((t) => `<p>${rich(t)}</p>`).join('');
  const facts = (p.facts || [])
    .map((f) => `<li><span class="facts__k">${esc(f.k)}</span><span class="facts__v">${rich(f.v)}</span></li>`)
    .join('');

  box.innerHTML = `
    <div class="profile__head">
      <div class="avatar">
        <img src="${esc(p.avatar)}" alt="${esc(p.name)} 的头像" width="400" height="400">
        <span class="avatar__ring"></span>
      </div>
      <div>
        <h2 class="profile__name">${rich(p.name)}</h2>
        <p class="profile__role">${rich(p.role)}</p>
        <div class="social">${socialLinks()}</div>
      </div>
    </div>
    <div class="profile__bio">${bio}</div>
    <ul class="facts">${facts}</ul>
    <div class="profile__like">
      <button id="likeButton" class="like-btn like-btn--compact" type="button" aria-label="点赞">
        <span class="like-icon">♥</span>
        <span id="likeCount">…</span>
      </button>
    </div>
  `;
}

/* ---------- 番剧推荐 ---------- */
function renderAnime() {
  const grid = $('#animeGrid');
  if (!grid) return;

  const list = DATA.anime || [];

  if (!list.length) {
    grid.innerHTML = '<p class="empty">还没有推荐番剧</p>';
    return;
  }

  grid.innerHTML = list
    .map((a, i) => `
      <article class="acard reveal" style="--d:${Math.min(0.12 + i * 0.06, 0.5)}s">
        <div class="acard__cover">
          <img src="${esc(a.cover)}" alt="${esc(a.title)} 封面" loading="lazy">
        </div>
        <div class="acard__body">
          <h3 class="acard__title">${esc(a.title)}</h3>
          ${a.oneLine ? `<p class="acard__line">${esc(a.oneLine)}</p>` : ''}
        </div>
      </article>`)
    .join('');

  observeReveals(grid);
}

/* ---------- 简评 ---------- */
function getSortedReviews() {
  return (DATA.reviews || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

function renderReviews() {
  const grid = $('#reviewGrid');
  if (!grid) return;

  const list = getSortedReviews();

  if (!list.length) {
    grid.innerHTML = '<p class="empty">还没有写简评</p>';
    return;
  }

  grid.innerHTML = list
    .map((r, i) => {
      const no = String(list.length - i).padStart(2, '0');
      // 整张卡片就是一个链接：详情在 review.html 里展示，
      // 直接点 = 当前页打开；Ctrl/⌘ 点或中键 = 新标签页打开
      return `
        <a class="rcard reveal" style="--d:${Math.min(0.14 + i * 0.07, 0.5)}s"
           href="review.html?id=${encodeURIComponent(r.id)}" aria-label="简评：${esc(r.title)}">
          ${r.cover ? `<img class="rcard__cover" loading="lazy" src="${esc(r.cover)}" alt="">` : ''}
          <div class="rcard__body">
            <div class="rcard__top">
              <span class="rcard__no">No.${no}</span>
              <time datetime="${esc(r.date)}">${esc(r.date)}</time>
            </div>
            <h3 class="rcard__title">${esc(r.title)}</h3>
            ${starsHTML(r.rating)}
            <p class="rcard__excerpt">${esc(excerptOf(r))}</p>
            <div class="rcard__foot">
              <div class="chips">${(r.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
              <span class="rcard__more">阅读全文 →</span>
            </div>
          </div>
        </a>`;
    })
    .join('');

  observeReveals(grid);
}
renderProfile();
renderActivity();
renderAnime();
renderReviews();

// 把所有 .reveal 元素纳入入场动画（页面里写死的 + 上面渲染出来的）
observeReveals();

/* =========================================================
   3. 连续滚动
   整页现在是普通文档流，滚动交给浏览器。
   这里只做三件事：同步导航高亮、连续背景视差、锚点跳转。
   ========================================================= */
(() => {
  const pages = Array.from(document.querySelectorAll('.page'));
  const dots = Array.from(document.querySelectorAll('.pager__dot'));
  const navLinks = Array.from(document.querySelectorAll('.nav__link'));
  const gotoLinks = Array.from(document.querySelectorAll('[data-goto]'));
  const prevBtn = document.getElementById('prevPage');
  const nextBtn = document.getElementById('nextPage');
  const root = document.documentElement;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let index = 0;
  let lastActive = -1;
  let ticking = false;

  const clamp = (i) => Math.max(0, Math.min(pages.length - 1, i));

  function setActive(i) {
    i = clamp(i);
    if (i === lastActive) return;
    lastActive = i;
    index = i;

    pages.forEach((p, n) => p.classList.toggle('is-active', n === i));
    dots.forEach((d, n) => d.classList.toggle('is-active', n === i));
    navLinks.forEach((a, n) => a.classList.toggle('is-active', n === i));

    // 首页不压暗，进入内容页后把背景压暗
    root.style.setProperty('--dim', i === 0 ? 0 : 1);

    if (prevBtn) prevBtn.disabled = i === 0;
    if (nextBtn) nextBtn.disabled = i === pages.length - 1;
  }

  function update() {
    const y = window.scrollY || window.pageYOffset || 0;
    const vh = window.innerHeight;

    // 背景视差：跟着滚动量连续位移，不再是每屏跳一段
    const p = Math.min(pages.length - 1, y / Math.max(1, vh));
    root.style.setProperty('--page', p.toFixed(3));

    // 当前屏 = 顶部已经越过视口中线的最后一屏（跟页面高度无关，手机上也不会失效）
    let active = 0;
    for (let n = 0; n < pages.length; n++) {
      if (pages[n].getBoundingClientRect().top <= vh * 0.5) active = n;
    }
    setActive(active);
  }

  function requestUpdate() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      update();
    });
  }

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);

  function goTo(i, smooth = true) {
    const el = pages[clamp(i)];
    if (!el) return;
    if (smooth) history.replaceState(null, '', '#' + el.id);
    el.scrollIntoView({
      behavior: smooth && !reducedMotion.matches ? 'smooth' : 'auto',
      block: 'start'
    });
  }

  /* 导航、翻页按钮、指示点：点击后平滑滚到对应的一屏 */
  gotoLinks.forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      goTo(Number(el.dataset.goto));
    });
  });

  if (prevBtn) prevBtn.addEventListener('click', () => goTo(index - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => goTo(index + 1));

  /* 打开时如果地址带 #about 之类的锚点，直接定位到那一屏 */
  update();
  const hashIndex = pages.findIndex((p) => '#' + p.id === location.hash);
  if (hashIndex > 0) {
    requestAnimationFrame(() => goTo(hashIndex, false));
  }
})();

/* =========================================================
   4. 点赞
   ========================================================= */
(() => {
  // 你的 Worker 地址，保持不变
  const API_BASE = 'https://site-likes-api.waa629222.workers.dev';
  const API_URL = API_BASE + '/api/likes';

  const likeButton = document.getElementById('likeButton');
  const countElement = document.getElementById('likeCount');
  if (!likeButton || !countElement) return;

  const show = (total) => {
    countElement.textContent = total;
  };

  // 读取全站点赞数
  async function loadLikes() {
    try {
      const response = await fetch(API_URL, { cache: 'no-store' });
      if (!response.ok) throw new Error('Request failed');
      const data = await response.json();
      show(data.total);
    } catch (error) {
      console.error(error);
      show('—');
    }
  }

  // 从按钮飞出的爱心
  function createFlyingHearts() {
    const rect = likeButton.getBoundingClientRect();
    for (let i = 0; i < 6; i++) {
      const heart = document.createElement('span');
      heart.className = 'floating-heart';
      heart.textContent = '♥';
      heart.style.left = rect.left + rect.width / 2 + (Math.random() - 0.5) * 60 + 'px';
      heart.style.top = rect.top + rect.height / 2 + 'px';
      heart.style.setProperty('--drift', (Math.random() - 0.5) * 120 + 'px');
      heart.style.setProperty('--rotate', (Math.random() - 0.5) * 70 + 'deg');
      document.body.appendChild(heart);
      heart.addEventListener('animationend', () => heart.remove());
    }
  }

  likeButton.addEventListener('click', async () => {
    likeButton.disabled = true;
    createFlyingHearts();

    likeButton.classList.remove('liked');
    void likeButton.offsetWidth; // 强制重排，让动画可以重新播放
    likeButton.classList.add('liked');

    try {
      const response = await fetch(API_URL, { method: 'POST' });
      if (!response.ok) throw new Error('Request failed');
      const data = await response.json();
      show(data.total);

      countElement.classList.remove('count-pop');
      void countElement.offsetWidth;
      countElement.classList.add('count-pop');
    } catch (error) {
      console.error(error);
    } finally {
      likeButton.disabled = false;
    }
  });

  loadLikes();
})();
