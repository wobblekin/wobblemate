import type { Choice } from './choice.ts';

/** What there is to eat: drawings of Wobblekin. */
export const FOODS = { sushi: 'Sushi', milk: 'Milk', hotdog: 'Hot dog', burger: 'Burger', carrot: 'Carrot', apple: 'Apple', banana: 'Banana', strawberry: 'Strawberry', popcorn: 'Popcorn', cookie: 'Cookie' } as const;
export type Food = keyof typeof FOODS;
export const isFood = (id: string): id is Food => id in FOODS;

const LOVES: [Food[], string][] = [
  [['sushi', 'milk'], 'cat sleepy-cat'],
  [['hotdog', 'burger'], 'dog husky runner-dog raccoon'],
  [['burger', 'hotdog'], 'lion tiger crocodile dinosaur large-dragon large-lion large-tiger large-snake'],
  [['carrot', 'apple'], 'bunny horse deer goat llama giraffe kangaroo cow sheep'],
  [['banana', 'strawberry'], 'monkey elephant sloth bat parrot toucan large-quetzal'],
  [['apple', 'strawberry'], 'panda red-panda koala pig hippo capybara turtle snail hedgehog caterpillar beetle ladybug spider'],
  [['popcorn', 'cookie'], 'mouse hamster squirrel chick duck pigeon sparrow robin rooster swan peacock ostrich owl woodpecker large-phoenix'],
  [['sushi', 'popcorn'], 'bear fox otter penguin pelican flamingo seal frog large-goldfish'],
  [['strawberry', 'cookie'], 'bee butterfly hummingbird firefly dragonfly'],
];
/** What it likes best, first. Whoever lives in the sea likes sushi. */
export const loves = (key: string): Food[] => LOVES.find(([, who]) => who.split(' ').includes(key))?.[0] ?? ['sushi', 'popcorn'];

/** Hours from full to empty. */
const LASTS = 6;
export interface Meal { at: number; full: number }
/** From 0, hungry, to 1. Whoever never ate is a little hungry. */
export const fullness = (meal: Meal | undefined, now = Date.now()) => (meal ? Math.max(0, Math.min(1, meal.full - Math.max(0, now - meal.at) / (LASTS * 36e5))) : 0.3);
export const ate = (c: Choice, food: Food, now = Date.now()): Choice['meals'] =>
  ({ ...c.meals, [c.key]: { at: now, full: Math.min(1, fullness(c.meals[c.key], now) + (loves(c.key).includes(food) ? 0.4 : 0.25)) } });
export const appetite = (full: number) => (full < 0.35 ? 'Hungry' : full < 0.75 ? 'Could eat' : 'Full and happy');
