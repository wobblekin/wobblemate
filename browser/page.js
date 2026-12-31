(() => {
  const { cut, endless, ENOUGH } = globalThis.wobblemate;
  let focus = { left: 0 };
  /** Pixels down on endless pages, in this focus time. Kept for the tab, or loading the page again would be a way round it. */
  let far = 0;
  let cover = null;
  let where = '';
  const KEEP = 'wobblemate-far';
  const kept = () => { try { return Number(sessionStorage.getItem(KEEP)) || 0; } catch { return 0; } };
  const keep = () => { try { focus.left ? sessionStorage.setItem(KEEP, String(Math.round(far))) : sessionStorage.removeItem(KEEP); } catch { /* the site does not allow it */ } };

  async function ask() {
    // the helper was changed or removed: this one has nobody to ask any more
    if (!chrome.runtime?.id) return stop();
    try {
      focus = (await chrome.runtime.sendMessage({})) ?? { left: 0 };
    } catch {
      focus = { left: 0 };
    }
    if (!focus.left) far = 0;
    else far ||= kept();
    keep();
    look();
  }
  function look() {
    const on = focus.left > 0;
    document.documentElement?.toggleAttribute('data-wobblemate-focus', on);
    const { hostname, pathname } = location;
    const what = !on ? '' : cut(hostname, pathname) || (endless(hostname, pathname) && far > ENOUGH * innerHeight ? 'scrolling' : '');
    if (!what) return lift();
    if (cover?.what !== what) {
      lift();
      cover = make(what);
      chrome.runtime.sendMessage({ caught: what }).catch(() => {});
    }
    // some sites clear the page when they change it
    if (!cover.host.isConnected) document.documentElement.append(cover.host);
    const minutes = Math.ceil(focus.left / 60);
    cover.time.textContent = `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} of focus left.`;
    hush();
  }
  const hush = () => { for (const v of document.querySelectorAll('video, audio')) if (!v.paused) v.pause(); };
  function lift() {
    cover?.host.remove();
    cover = null;
  }
  function make(what) {
    const host = document.createElement('div');
    host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647;';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>
      main { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: 14px; padding: 24px; box-sizing: border-box; background: #ffe9d8; color: #171717; font: 400 17px/1.45 system-ui, sans-serif; text-align: center; overscroll-behavior: contain; }
      img { width: 72px; height: 72px; }
      h1 { margin: 0; font-size: 34px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; text-wrap: balance; }
      p { margin: 0; }
      div { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 10px; }
      button { min-height: 44px; padding: 0 20px; border: 0; border-radius: 999px; background: #171717; color: #fff; font: 600 15px system-ui, sans-serif; cursor: pointer; }
      button + button { background: #fff; color: #171717; }
      button:focus-visible { outline: 3px solid #1a5cff; outline-offset: 2px; }
    </style><main role="dialog" aria-modal="true" aria-labelledby="h"><img alt=""><h1 id="h"></h1><p></p><div><button type="button">Close this tab</button></div></main>`;
    const main = root.querySelector('main');
    main.querySelector('img').src = ICON;
    const who = focus.who ? `Your ${focus.who.toLowerCase()} says` : 'Wobblemate says';
    main.querySelector('h1').textContent = what === 'scrolling' ? `${who}: that is enough scrolling` : `${who}: no ${what} now`;
    main.querySelector('button').addEventListener('click', () => chrome.runtime.sendMessage({ close: true }));
    if (what === 'Shorts' || what === 'Reels') {
      const home = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Go to the home page' });
      home.addEventListener('click', () => location.assign('/'));
      main.querySelector('div').append(home);
    }
    main.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
    main.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    document.documentElement.append(host);
    main.querySelector('button').focus();
    return { host, what, time: main.querySelector('p') };
  }
  // as data, so that the site cannot tell who is here
  const ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72"><circle cx="36" cy="36" r="34" fill="#171717"/><g stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M18 34h12M42 34h12"/><path d="M29 50q7-5 14 0" fill="none"/></g></svg>');

  const tops = new WeakMap();
  const off = new AbortController();
  const on = (type, fn) => addEventListener(type, fn, { capture: true, passive: true, signal: off.signal });
  on('scroll', (e) => {
    const box = e.target === document ? document.scrollingElement : e.target;
    if (!box) return;
    const top = box.scrollTop;
    const down = top - (tops.get(box) ?? 0);
    tops.set(box, top);
    // a jump of many screens is the page finding its place again
    if (!focus.left || cover || down <= 0 || down > innerHeight * 3 || !endless(location.hostname, location.pathname)) return;
    far += down;
    if (far > ENOUGH * innerHeight) (keep(), look());
  });
  on('play', () => cover && hush());
  // arrow keys would go on to the next video behind the cover
  addEventListener('keydown', (e) => {
    if (!cover || e.ctrlKey || e.metaKey || e.altKey || ['Tab', 'Enter', ' '].includes(e.key)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
  }, { capture: true, signal: off.signal });
  on('visibilitychange', () => document.hidden || void ask());

  let beats = 0;
  const clock = setInterval(() => {
    // these sites change pages without loading them
    const moved = where !== location.pathname;
    where = location.pathname;
    if (moved || cover) look();
    if (++beats % 8 === 0 && !document.hidden) void ask();
  }, 300);
  function stop() {
    clearInterval(clock);
    off.abort();
    focus = { left: 0 };
    look();
  }
  void ask();
})();
