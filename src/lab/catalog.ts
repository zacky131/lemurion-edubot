/** Machine and mode lists, without three.js, so the Astro page can render the menus at build time. */
import type { MachineId, ModeId } from './types';

export const MACHINE_ORDER: MachineId[] = ['rtl-rover', 'rover-arm', 'industrial-arm', 'robot-dog', 'px4-drone'];

/** Modes in tab order. Only modes listed here are shown and routable. */
export const MODE_ORDER: ModeId[] = ['explore', 'assemble', 'wire', 'code', 'sensors', 'schematics', 'calculators', 'parts', 'find', 'quiz', 'compare'];

export const DEFAULT_MACHINE: MachineId = 'rtl-rover';
export const DEFAULT_MODE: ModeId = 'explore';
