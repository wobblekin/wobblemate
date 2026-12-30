import { characters } from 'wobblekin';

/** The types of drawing in Wobblekin that have a body in 3D. */
export const HERDS = ['Animals', 'Birds', 'Bugs', 'Sea life'] as const;
export const SCENE = 'Large';
/** The large creatures by name only: they themselves are far bigger, and only needed when one is out. */
const LARGE = { phoenix: 'Phoenix', quetzal: 'Long-tailed bird', dragon: 'Dragon', goldfish: 'Goldfish', snake: 'Snake', lion: 'Lion', tiger: 'Tiger' };

export interface Creature { key: string; id: string; name: string; group: string; large: boolean; picture: string; words: string }
export const CREATURES: Creature[] = [
  ...characters.filter((c) => (HERDS as readonly string[]).includes(c.group)).map((c) => ({ key: c.id, id: c.id, name: c.name, group: c.group, large: false, picture: `creatures/fluffy/${c.id}.webp`, words: [c.name, c.group, ...c.tags].join(' ').toLowerCase() })),
  // there are two lions and two tigers
  ...Object.entries(LARGE).map(([id, name]) => ({ key: `large-${id}`, id, name, group: SCENE, large: true, picture: `creatures/${id}-small.webp`, words: `${name} large`.toLowerCase() })),
];
export const creature = (key: string) => CREATURES.find((c) => c.key === key) ?? CREATURES[0];
