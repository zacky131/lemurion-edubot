import type { Machine, MachineId } from '../types';
import { buildRover } from './rover';
import { buildRoverArm } from './roverArm';
import { buildIndustrialArm } from './industrialArm';
import { buildDog } from './dog';
import { buildDrone } from './drone';

export const BUILDERS: Record<MachineId, () => Machine> = {
  'rtl-rover': buildRover,
  'rover-arm': buildRoverArm,
  'industrial-arm': buildIndustrialArm,
  'robot-dog': buildDog,
  'px4-drone': buildDrone,
};
