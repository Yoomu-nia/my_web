/* =========================================================
   简评详情页
   地址形如 review.html?id=r1
   正文有两种来源（可以混用）：
     1. data.js 里直接写 content: ["段落1", "段落2"]   → 短文章
     2. 单独文件 posts/<id>.js，里面写 window.POSTS.<id> = `...`  → 长文章
   版式参考博客文章页：左侧正文卡片 + 右侧作者卡 / 目录 / 更多简评
   ========================================================= */
(async () => {
  const DATA = window.SITE_DATA || {};
  const $ = (sel, root = document) => root.querySelector(sel);

  /* 把文字里的 < > & 等符号转义 */
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* 拦掉危险协议；http/https、相对路径、站内锚点都放行 */
  function safeUrl(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^(javascript|data|vbscript|file):/i.test(u)) return '';
    return u;
  }

  /* 段落里的小标记（先转义再替换，图片要在链接之前处理）
       ![图注](https://...) → 图片
       [文字](https://...)  → 链接
       **文字**             → 加粗 */
  function rich(str) {
    return esc(str)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (all, alt, url) => {
        const src = safeUrl(url);
        if (!src) return '';
        return `<img src="${src}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer">`;
      })
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, text, url) => {
        const href = safeUrl(url);
        if (!href) return text;
        return `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
      });
  }

  /* 一个段落 → HTML。整段只有一张图时，渲染成带图注的 figure */
  const ONLY_IMG = /^\s*!\[([^\]]*)\]\(\s*([^)\s]+)\s*\)\s*$/;

  function paraHTML(text) {
    const m = ONLY_IMG.exec(text);
    if (m) {
      const src = safeUrl(m[2]);
      if (!src) return '';
      const caption = m[1].trim();
      return `<figure class="article__figure">
        <img src="${esc(src)}" alt="${esc(caption)}" loading="lazy" referrerpolicy="no-referrer">
        ${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}
      </figure>`;
    }
    return `<p>${rich(text)}</p>`;
  }

  /* 评分（10 分制）→ 5 颗星，9 分 = 4.5 颗（和首页保持一致） */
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

  function getSortedReviews() {
    return (DATA.reviews || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  /* ---------- 正文加载 ---------- */

  /* 把 posts/xxx.js 里的整段文字切成段落数组
     空行分段，段内换行合并成空格 */
  function toParagraphs(raw) {
    if (!raw) return null;
    if (Array.isArray(raw)) return raw.filter((x) => String(x).trim());
    return String(raw)
      .trim()
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\n/g, ' ').trim())
      .filter(Boolean);
  }

  /* 拿到某篇的正文：优先 data.js 里的 content，其次 posts/<id>.js */
  function loadBody(rev) {
    if (Array.isArray(rev.content) && rev.content.length) {
      return Promise.resolve(rev.content);
    }

    const cached = window.POSTS && window.POSTS[rev.id];
    if (cached) return Promise.resolve(toParagraphs(cached));

    const src = rev.file || ('posts/' + rev.id + '.js');

    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve(toParagraphs(window.POSTS && window.POSTS[rev.id]));
      s.onerror = () => resolve(null);
      document.head.appendChild(s);
    });
  }

  /* ---------- 正文结构 ---------- */

  /* 段落 → 区块。单独一行 "## 标题" 变成小标题，并分配锚点 id */
  function parseBlocks(paragraphs) {
    let n = 0;
    return paragraphs.map((text) => {
      const m = /^##\s+(.+)$/.exec(String(text).trim());
      if (m) {
        n += 1;
        return { type: 'h2', text: m[1].trim(), id: 'sec-' + n };
      }
      return { type: 'p', text };
    });
  }

  const box = $('#reviewDetail');
  const side = $('#reviewSide');
  if (!box) return;

  const id = new URLSearchParams(location.search).get('id');
  const list = getSortedReviews();
  const index = list.findIndex((r) => r.id === id);

  if (index === -1) {
    document.title = '找不到这篇简评 · Tsukasa';
    box.innerHTML = '<p class="empty">没有找到这篇简评，可能是链接里的编号不对。</p>';
    if (side) side.remove();
    const grid = $('.detail__grid');
    if (grid) grid.classList.add('detail__grid--single');
    return;
  }

  const r = list[index];
  const anime = (DATA.anime || []).find((a) => a.id === r.animeId);
  const no = String(list.length - index).padStart(2, '0');

  document.title = r.title + ' · Tsukasa';

  const paragraphs = await loadBody(r);

  if (!paragraphs || !paragraphs.length) {
    const path = r.file || ('posts/' + r.id + '.js');
    box.innerHTML = `
      <p class="empty">
        没有找到这篇正文。<br>
        要么在 data.js 里给它写 <code>content: [...]</code>，
        要么新建 <code>${esc(path)}</code>，里面写
        <code>window.POSTS.${esc(r.id)} = \`正文…\`</code>。
      </p>`;
    if (side) side.remove();
    const grid = $('.detail__grid');
    if (grid) grid.classList.add('detail__grid--single');
    return;
  }

  const blocks = parseBlocks(paragraphs);
  const headings = blocks.filter((b) => b.type === 'h2');

  /* 字数与阅读时长（按每分钟 300 字估算） */
  const chars = paragraphs.join('').replace(/\s/g, '').length;
  const minutes = Math.max(1, Math.round(chars / 300));

  const desc = $('meta[name="description"]');
  if (desc) desc.setAttribute('content', paragraphs[0] || r.title);

  box.innerHTML = `
    <div class="article__head">
      <div class="article__tags">
        <span class="article__no">No.${no}</span>
        ${anime ? `<a class="article__anime" href="index.html#anime">《${esc(anime.title)}》</a>` : ''}
      </div>
      <h1 class="article__title"><span>${esc(r.title)}</span></h1>
      <div class="article__meta">
        <time datetime="${esc(r.date)}">${esc(r.date)}</time>
        <span>${chars} 字</span>
        <span>约 ${minutes} 分钟</span>
        ${starsHTML(r.rating)}
      </div>
    </div>

    <div class="article__body">
      ${blocks.map((b) => (b.type === 'h2'
        ? `<h2 class="article__h2" id="${b.id}">${esc(b.text)}</h2>`
        : paraHTML(b.text))).join('')}
    </div>

    <div class="article__foot">
      <div class="chips">${(r.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
      <a class="rcard__more" href="index.html#review">← 返回列表</a>
    </div>
  `;

  if (!side) return;

  const profile = DATA.profile || {};
  const others = list.filter((x) => x.id !== r.id);

  /* 有小标题才显示目录（至少两个才值得） */
  const tocHTML = headings.length >= 2
    ? `<section class="side-card panel">
         <h3 class="side-card__title">文章目录</h3>
         <nav class="toc" id="articleToc">
           ${headings.map((h) => `<a class="toc__item" href="#${h.id}">${esc(h.text)}</a>`).join('')}
         </nav>
       </section>`
    : '';

  side.innerHTML = `
    <section class="side-card panel">
      <div class="side-card__top">
        <img class="side-card__avatar" src="${esc(profile.avatar || 'assets/avatar.webp')}"
             alt="${esc(profile.name || '')} 的头像" width="96" height="96">
        <div>
          <p class="side-card__hello">你好，我是</p>
          <h3 class="side-card__name">${esc(profile.name || '')}</h3>
        </div>
      </div>
      <p class="side-card__desc">${esc(profile.short || profile.role || '')}</p>
      <a class="side-card__btn" href="index.html#about">关于我 <span>→</span></a>
    </section>

    ${tocHTML}

    ${others.length ? `
    <section class="side-card panel">
      <h3 class="side-card__title">更多简评</h3>
      <ul class="side-list">
        ${others.map((x) => {
          const n = String(list.length - list.indexOf(x)).padStart(2, '0');
          return `<li>
            <a class="side-list__item" href="review.html?id=${encodeURIComponent(x.id)}">
              <span class="side-list__no">No.${n}</span>
              <span class="side-list__t">${esc(x.title)}</span>
              <time class="side-list__d">${esc(x.date)}</time>
            </a>
          </li>`;
        }).join('')}
      </ul>
    </section>` : ''}
  `;

  /* ---------- 目录：点击平滑滚动 + 滚动时高亮 ---------- */
  const toc = $('#articleToc');
  if (!toc) return;

  const links = [...toc.querySelectorAll('.toc__item')];
  const targets = links.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);

  links.forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = document.getElementById(a.getAttribute('href').slice(1));
      if (!target) return;
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  let ticking = false;
  function syncToc() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const line = 120; // 顶栏下方一点
      let active = -1;
      targets.forEach((el, i) => {
        if (el.getBoundingClientRect().top <= line) active = i;
      });
      links.forEach((a, i) => a.classList.toggle('is-active', i === active));
    });
  }

  window.addEventListener('scroll', syncToc, { passive: true });
  syncToc();
})();
