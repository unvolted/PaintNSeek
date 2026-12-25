import type { MapId } from '../data/meta';
import type { LevelDef } from './level';
import { testMap } from './testmap';

export function buildMap(id: MapId, seed: number): LevelDef { void id; void seed; return testMap(); }
