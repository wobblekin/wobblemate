// Everyone on the podium: where they stand, in a picture of 800 by 830.

/** The order of the pictures in pictures/crowd.webp, ten in a row. */
export const SHEET = 'angler bat bear bee beetle bunny butterfly capybara cat caterpillar chick coral cow crab crocodile deer dinosaur dog dolphin dragonfly duck elephant firefly fish flamingo fox frog giraffe goat hamster hedgehog hippo horse hummingbird husky jellyfish kangaroo koala ladybug lion llama monkey mouse narwhal octopus ostrich otter owl panda parrot peacock pelican penguin pig pigeon pufferfish raccoon red-panda robin rooster runner-dog seahorse seal shark sheep shell sleepy-cat sloth snail sparrow spider squid squirrel starfish swan tiger toucan turtle whale woodpecker'.split(' ');
export const [WIDE, HIGH] = [800, 830];
export const cell = (id: string) => {
  const i = SHEET.indexOf(id);
  return `background-position:${((i % 10) / 9) * 100}% ${(Math.floor(i / 10) / 7) * 100}%`;
};

const FLAT = 0.19;
const MID = 400;
/** Steps from the water up: how wide, how high its top is, and who stands along its front edge. */
const STEPS: { r: number; y: number; size: number; who: string }[] = [
  { r: 366, y: 655, size: 92, who: 'seahorse jellyfish shark crab octopus seal fish whale starfish pufferfish dolphin shell narwhal squid angler coral' },
  { r: 318, y: 590, size: 92, who: 'crocodile turtle penguin fox bunny cat panda dog red-panda duck snail' },
  { r: 282, y: 534, size: 88, who: 'capybara hamster hedgehog koala pig frog raccoon sheep otter caterpillar' },
  { r: 246, y: 480, size: 86, who: 'swan husky monkey elephant bear lion hippo squirrel dinosaur' },
  { r: 208, y: 427, size: 84, who: 'goat sloth tiger mouse cow kangaroo rooster runner-dog' },
  { r: 170, y: 375, size: 82, who: 'llama chick deer sleepy-cat horse spider pelican' },
  { r: 134, y: 324, size: 82, who: 'flamingo peacock giraffe ostrich' },
];
/** In the air: middle and size. */
const AIR: Record<string, [number, number, number]> = {
  owl: [196, 276, 82], parrot: [618, 262, 86], toucan: [66, 262, 80], robin: [262, 212, 66], hummingbird: [592, 176, 64], bat: [738, 300, 82],
  butterfly: [302, 108, 64], bee: [532, 60, 62], dragonfly: [128, 330, 66], pigeon: [690, 226, 66], ladybug: [560, 300, 56], sparrow: [44, 366, 68],
  woodpecker: [764, 386, 70], firefly: [262, 318, 54], beetle: [352, 34, 54],
};
/** The large ones: left, top, width, height, and what they stand before. */
export const LARGE: Record<string, [number, number, number, number, number]> = {
  dragon: [212, 48, 400, 260, 2],
  phoenix: [23, -5, 198, 223, 1],
  quetzal: [589, 9, 157, 207, 1],
  lion: [0, 385, 207, 167, 3],
  tiger: [582, 388, 218, 174, 3],
  goldfish: [598, 713, 119, 73, 91],
  snake: [27, 699, 151, 122, 90],
};

const drum = (r: number, y: number, wall: number, name: string, mid = MID) => {
  const ry = r * FLAT;
  return `<path fill="url(#${name})" d="M${mid - r} ${y}v${wall}a${r} ${ry} 0 0 0 ${2 * r} 0v${-wall}z"/><ellipse class="${name}-top" cx="${mid}" cy="${y}" rx="${r}" ry="${ry}"/>`;
};
const shade = (id: string, a: string, b: string, c: string) => `<linearGradient id="${id}"><stop stop-color="${a}"/><stop offset=".42" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;

export function crowd(): string {
  const out: string[] = [];
  const at = (x: number, y: number, w: number, h: number) => `left:${((x - w / 2) / WIDE) * 100}%;top:${((y - h / 2) / HIGH) * 100}%;width:${(w / WIDE) * 100}%`;
  STEPS.forEach(({ r, y, size, who }, row) => {
    const ids = who.split(' ');
    ids.forEach((id, i) => {
      const side = ids.length > 1 ? (i / (ids.length - 1)) * 2 - 1 : 0;
      const x = MID + side * (r - size * (row ? 0.3 : 0.12));
      const foot = y + r * FLAT * Math.sqrt(Math.max(0, 1 - ((x - MID) / r) ** 2)) - 4;
      out.push(`<i class="one" data-id="${id}" style="${at(x, foot - size * 0.44, size, size)};z-index:${Math.round(foot / 10)};${cell(id)}"></i>`);
    });
  });
  for (const [id, [x, y, size]] of Object.entries(AIR)) out.push(`<i class="one air" data-id="${id}" style="${at(x, y, size, size)};z-index:12;${cell(id)}"></i>`);
  for (const [id, [x, y, w, h, z]] of Object.entries(LARGE)) out.push(`<span class="big" data-big="${id}" style="${at(x + w / 2, y + h / 2, w, h)};aspect-ratio:${w}/${h};z-index:${z}"><img src="./pictures/${id}.webp" alt="" width="${w}" height="${h}"></span>`);
  const steps = STEPS.slice(1).map(({ r, y }, i) => drum(r, y, STEPS[i].y - y, i % 2 ? 'cream' : 'pink')).join('');
  const bowl = `<svg class="bowl" viewBox="0 0 140 140" aria-hidden="true"><ellipse cx="70" cy="128" rx="52" ry="9" fill="#0d3b2a" opacity=".18"/><circle cx="70" cy="70" r="62" fill="#fff" opacity=".5"/><path d="M12 48a62 62 0 1 0 116 0a58 9 0 0 1-116 0z" fill="#a9e3f2" opacity=".8"/><ellipse cx="70" cy="48" rx="58" ry="9" fill="#e2f8fd" opacity=".95"/><path d="M28 14q42 12 84 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M22 58q-3 26 12 42" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".85"/></svg>`;
  return `<svg class="podium__steps" viewBox="0 0 ${WIDE} ${HIGH}" aria-hidden="true"><defs>
    ${shade('pink', '#f7b3bd', '#ffdbe0', '#ee9dab')}${shade('cream', '#ecdcc0', '#fffaf0', '#e2cda9')}${shade('basin', '#e7d6b8', '#fffaf0', '#dcc6a0')}
    <radialGradient id="water" cx=".5" cy=".9" r=".8"><stop stop-color="#8fe0ee"/><stop offset="1" stop-color="#3fb4d6"/></radialGradient>
    <radialGradient id="ground"><stop stop-color="#0d3b2a" stop-opacity=".3"/><stop offset="1" stop-color="#0d3b2a" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="400" cy="716" rx="400" ry="64" fill="url(#ground)"/>
    ${drum(100, 534, 130, 'cream', 104)}${drum(100, 534, 130, 'pink', 696)}
    ${drum(384, 660, 32, 'basin')}<ellipse cx="400" cy="660" rx="370" ry="68" fill="url(#water)"/>${drum(104, 266, 60, 'pink')}${steps}</svg>${bowl}${out.join('')}`;
}
