/** The whole fixture map: every generated file, with the outcome the reader must report for it. */
import { c2paFixtures } from './c2pa';
import { jpegFixtures } from './jpeg';
import { limitFixtures } from './limits';
import { pngFixtures } from './png';
import { textFixtures } from './text';
import { xmpFixtures } from './xmp';
import type { Fixture } from './types';

export type { Fixture, Expected, Outcome } from './types';

export function allFixtures(): Fixture[] {
  return [...pngFixtures(), ...textFixtures(), ...limitFixtures(), ...xmpFixtures(), ...jpegFixtures(), ...c2paFixtures()];
}
