/* =========================================================
   Tsukasa 的动漫小站 · 交互脚本
   1) 把 data.js 里的内容渲染到页面上
   2) 详情弹窗（番剧 / 简评）
   3) 全屏翻页（滚轮 / 键盘 / 按钮 / 导航）
   4) 点赞（Cloudflare Worker 接口）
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
  if (!score) return '';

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
        <p class="profile__status"><span class="status-dot"></span>${rich(p.status)}</p>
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

/* ---------- 我的口味 ---------- */
function renderTaste() {
  const t = DATA.taste;
  const box = $('#tasteBox');
  if (!t || !box) return;

  const genres = (t.genres || [])
    .map((g) => `
      <li class="genre">
        <span class="genre__name">${esc(g.name)}</span>
        <span class="genre__bar"><i style="--w:${Math.max(0, Math.min(100, Number(g.score) || 0))}%"></i></span>
        <span class="genre__num">${esc(g.score)}</span>
      </li>`)
    .join('');

  const love = (t.love || []).map((x) => `<span class="chip chip--love">${esc(x)}</span>`).join('');
  const dislike = (t.dislike || []).map((x) => `<span class="chip chip--no">${esc(x)}</span>`).join('');

  box.innerHTML = `
    <h3 class="taste__title">TAGs</h3>
    <p class="taste__sub"> </p>
    <ul class="genres">${genres}</ul>
    <div class="taste__block">
      <p class="taste__label">偏爱元素</p>
      <div class="chips">${love}</div>
    </div>
    <div class="taste__block">
      <p class="taste__label">不喜欢</p>
      <div class="chips">${dislike}</div>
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
      <article class="acard reveal" style="--d:${Math.min(0.12 + i * 0.06, 0.5)}s" tabindex="0" role="button"
               data-anime="${esc(a.id)}" aria-label="${esc(a.title)}，点击查看简介">
        <div class="acard__cover">
          <img src="${esc(a.cover)}" alt="${esc(a.title)} 封面" loading="lazy">
        </div>
        <div class="acard__body">
          <h3 class="acard__title">${esc(a.title)}</h3>
          <p class="acard__jp">${esc(a.original)}${a.year ? ' · ' + esc(a.year) : ''}</p>
          ${a.oneLine ? `<p class="acard__line">${esc(a.oneLine)}</p>` : ''}
          <div class="chips">${(a.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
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
      const anime = (DATA.anime || []).find((a) => a.id === r.animeId);
      const no = String(list.length - i).padStart(2, '0');
      // 整张卡片就是一个链接：详情在 review.html 里展示，
      // 直接点 = 当前页打开；Ctrl/⌘ 点或中键 = 新标签页打开
      return `
        <a class="rcard reveal" style="--d:${Math.min(0.14 + i * 0.07, 0.5)}s"
           href="review.html?id=${encodeURIComponent(r.id)}" aria-label="简评：${esc(r.title)}">
          <div class="rcard__top">
            <span class="rcard__no">No.${no}</span>
            <time datetime="${esc(r.date)}">${esc(r.date)}</time>
          </div>
          <h3 class="rcard__title">${esc(r.title)}</h3>
          <p class="rcard__meta">
            ${anime ? `<span>《${esc(anime.title)}》</span>` : ''}
            ${starsHTML(r.rating)}
          </p>
          <p class="rcard__excerpt">${esc(excerptOf(r))}</p>
          <div class="rcard__foot">
            <div class="chips">${(r.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
            <span class="rcard__more">阅读全文 →</span>
          </div>
        </a>`;
    })
    .join('');

  observeReveals(grid);
}

/* =========================================================
   2. 详情弹窗
   ========================================================= */
const modal = $('#modal');
const modalBody = $('#modalBody');
let lastFocused = null;

function isModalOpen() {
  return modal && !modal.hidden;
}

function openModal(html) {
  if (!modal) return;
  modalBody.innerHTML = html;
  modal.hidden = false;
  lastFocused = document.activeElement;
  modalBody.parentElement.scrollTop = 0;
  const closeBtn = $('.modal__close', modal);
  if (closeBtn) closeBtn.focus({ preventScroll: true });
}

function closeModal() {
  if (!isModalOpen()) return;
  modal.hidden = true;
  if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
}

function openAnime(id) {
  const a = (DATA.anime || []).find((x) => x.id === id);
  if (!a) return;

  openModal(`
    <div class="modal__head">
      <div class="modal__cover"><img src="${esc(a.cover)}" alt="${esc(a.title)} 封面"></div>
      <div>
        <h2 class="modal__title" id="modalTitle">${esc(a.title)}</h2>
        <p class="modal__jp">${esc(a.original)}${a.year ? ' · ' + esc(a.year) : ''}</p>
        ${a.oneLine ? `<p class="modal__line">${esc(a.oneLine)}</p>` : ''}
      </div>
    </div>
    <div class="chips">${(a.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
  `);
}

/* 简评详情改成独立页面：review.html?id=xxx */
function openReviewPage(id) {
  location.href = 'review.html?id=' + encodeURIComponent(id);
}

/* 点击打开；点遮罩、右上角 ×、按 Esc 关闭 */
document.addEventListener('click', (e) => {
  const closeEl = e.target.closest('[data-close]');
  if (closeEl) { closeModal(); return; }

  const animeEl = e.target.closest('[data-anime]');
  if (animeEl) { openAnime(animeEl.dataset.anime); return; }

  // 其它地方遗留的「读全文 →」
  const reviewEl = e.target.closest('[data-review]');
  if (reviewEl) { openReviewPage(reviewEl.dataset.review); return; }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isModalOpen()) { e.preventDefault(); closeModal(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && !isModalOpen()) {
    const card = e.target.closest('.acard');   // 简评卡片现在是真链接，浏览器自己处理回车
    if (card && card.dataset.anime) {
      e.preventDefault();
      openAnime(card.dataset.anime);
    }
  }
});

/* =========================================================
   启动：先把内容渲染出来，再初始化分页状态
   ========================================================= */
renderProfile();
renderTaste();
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
