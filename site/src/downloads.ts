// The newest version, and which file of it suits this computer.

type Os = 'windows' | 'macos' | 'linux';
const FILES: Record<Os, RegExp> = { windows: /-setup\.exe$/, macos: /\.dmg$/, linux: /\.AppImage$/ };
const LATEST = 'https://api.github.com/repos/wobblekin/wobblemate/releases/latest';

function mine(): Os | undefined {
  const said = `${(navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform ?? ''} ${navigator.userAgent}`;
  if (/android|iphone|ipad|mobile/i.test(said) || (/mac/i.test(said) && navigator.maxTouchPoints > 1)) return;
  return /windows/i.test(said) ? 'windows' : /mac/i.test(said) ? 'macos' : /linux|x11|cros/i.test(said) ? 'linux' : undefined;
}
const each = <T extends HTMLElement>(what: string, then: (el: T) => void) => document.querySelectorAll<T>(what).forEach(then);

export async function downloads() {
  const os = mine();
  // the main button gets the file for this computer; without one it leads to the choice of three
  const link = (name: Os, url: string) => {
    each<HTMLAnchorElement>(`[data-get="${name}"]`, (a) => (a.href = url));
    if (name === os) each<HTMLAnchorElement>('[data-get="mine"]', (a) => (a.href = url));
  };
  const NAMES = { windows: 'Windows', macos: 'macOS', linux: 'Linux' };
  if (os) {
    each('[data-verb]', (el) => (el.textContent = `Download for ${NAMES[os]}`));
    each(`[data-way="${os}"]`, (el) => el.classList.add('is-mine'));
    each<HTMLAnchorElement>(`[data-get="${os}"]`, (a) => link(os, a.href));
  }
  try {
    const { assets } = (await (await fetch(LATEST)).json()) as { assets: { name: string; size: number; browser_download_url: string }[] };
    for (const name of Object.keys(FILES) as Os[]) {
      const file = assets.find((a) => FILES[name].test(a.name));
      if (!file) continue;
      link(name, file.browser_download_url);
      each(`[data-size="${name}"]`, (el) => (el.textContent = `${(file.size / 1e6).toFixed(1)} MB`));
    }
  } catch { /* the links in the page still work */ }
}
