import { bodyMotion, bodyPart } from '../motion.ts';
import { bounds } from '../geometry.ts';
import { artOf, characters } from '../index.ts';
import { petOf } from '../pets/index.ts';
import type { MotionId } from '../types.ts';
import type { Art } from './model.ts';
import type { LimbKind } from './rig.ts';
import type { Side } from './stance.ts';

export { PLAYS, suits } from './acts.ts';
export type { Play } from './acts.ts';
export { SOLIDS } from './looks.ts';
export type { SolidId } from './looks.ts';
export { hold, mount, pointAt } from './stage.ts';
export type { Solid, SolidOptions } from './stage.ts';
export type { Art };
export { chase } from './chase.ts';
export type { ChaseOptions, Chaser } from './chase.ts';
export { pack, unpack } from './pack.ts';
export { petOf } from '../pets/index.ts';
export { helpers } from '../pets/groom.ts';

/** Drawings made from the side, by the way they look. All others face you. */
const SIDES: [Side, string][] = [
  [-1, 'elephant sleepy-cat dinosaur crocodile capybara runner-dog duck toucan flamingo parrot robin pigeon rooster pelican hummingbird ostrich bee caterpillar whale fish narwhal shark seahorse dolphin angler train plane submarine'],
  [1, 'turtle snail swan cyclist runner car bus truck scooter tractor'],
];
/** Animals that stand up and face you, whose arms and feet are only hinted at: here they are modelled. */
const LIMBS: Record<LimbKind, string> = {
  paw: 'cat dog bunny bear panda fox mouse lion koala monkey tiger hippo raccoon squirrel otter husky kangaroo red-panda',
  hoof: 'pig cow giraffe deer horse goat',
};
const limbsOf = new Map(Object.entries(LIMBS).flatMap(([kind, ids]) => ids.split(' ').map((id): [string, LimbKind] => [id, kind as LimbKind])));
const sideOf = new Map(SIDES.flatMap(([side, ids]) => ids.split(' ').map((id): [string, Side] => [id, side])));

/** The marks of a drawing, ready to be given a body. `motion` changes how all of it moves. */
export function solidArt(id: string, motion?: MotionId): Art {
  const marks = artOf(id);
  const c = characters.find((k) => k.id === id)!;
  const own = motion ?? bodyMotion(c);
  return { size: c.size, tall: c.tall, marks, side: petOf(id) ? undefined : sideOf.get(id), limbs: limbsOf.get(id), pet: petOf(id), body: own && !c.tall ? bodyPart(own, bounds(marks.flatMap((k) => k.pts)), id) : undefined };
}
