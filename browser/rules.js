// What is covered while it is focus time. Everything else on these sites stays as it is: videos you look for, messages, one post.
globalThis.wobblemate = (() => {
  const site = (host) => ['youtube.com', 'instagram.com', 'facebook.com', 'tiktok.com', 'x.com', 'twitter.com', 'reddit.com'].find((s) => host === s || host.endsWith(`.${s}`));
  /** Short videos without an end are covered at once. Gives their name. */
  const cut = (host, path) => {
    switch (site(host)) {
      case 'youtube.com': return /^\/shorts(\/|$)/.test(path) ? 'Shorts' : '';
      case 'instagram.com': return /^\/(?:[^/]+\/)?reels?(\/|$)/.test(path) ? 'Reels' : '';
      case 'facebook.com': return /^\/reels?(\/|$)/.test(path) ? 'Reels' : '';
      case 'tiktok.com': return /^\/(messages|business)(\/|$)/.test(path) ? '' : 'TikTok';
      default: return '';
    }
  };
  /** Pages that go on for ever are covered once you have scrolled for a while. */
  const endless = (host, path) => {
    switch (site(host)) {
      case 'youtube.com': return /^\/($|feed\/)/.test(path);
      case 'instagram.com': return /^\/($|explore(\/|$))/.test(path);
      case 'facebook.com': return /^\/($|home\.php|watch(\/|$))/.test(path);
      case 'x.com': case 'twitter.com': return /^\/($|home|explore)/.test(path);
      case 'reddit.com': return !/\/comments\/|^\/(message|chat|settings)/.test(path);
      default: return false;
    }
  };
  /** Screens of an endless page. */
  const ENOUGH = 10;
  return { cut, endless, ENOUGH };
})();
