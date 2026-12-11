/* =========================================================
   夜间 / 白天模式切换
   初始值由 <head> 里的内联脚本设置（避免刷新时闪一下），
   这里只负责「点击切换 + 记住选择」。
   ========================================================= */
(() => {
  const root = document.documentElement;
  const KEY = 'tsukasa-theme';
  const meta = document.querySelector('meta[name="theme-color"]');

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f7f4ef' : '#141824');

    const label = theme === 'light' ? '切换到夜间模式' : '切换到白天模式';
    document.querySelectorAll('.theme-toggle').forEach((btn) => {
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    });
  }

  document.querySelectorAll('.theme-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (_) { /* 隐私模式下忽略 */ }
    });
  });

  apply(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
})();
