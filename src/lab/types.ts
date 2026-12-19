/**
 * Shared types of the 3D Robotics Lab (/[lang]/lab/).
 *
 * A machine is a tree of plain groups (kinematic pivots) with "part nodes" hanging off them.
 * A part (e.g. "LiDAR LD06", or "4 hip motors") owns one or more nodes; exploded view and
 * assembly move/hide those nodes, never the pivots, so joints keep working in every mode.
 */
import type * as THREE from 'three';

export type Lang = 'id' | 'en';
export type MachineId = 'rtl-rover' | 'rover-arm' | 'industrial-arm' | 'robot-dog' | 'px4-drone';
export type ModeId =
  | 'explore' | 'assemble' | 'wire' | 'code' | 'sensors' | 'schematics'
  | 'calculators' | 'parts' | 'find' | 'quiz' | 'compare';
export type Category = 'frame' | 'drive' | 'power' | 'brain' | 'sense' | 'actuator' | 'link';

export interface PartNode {
  obj: THREE.Group;
  base: THREE.Vector3;     // assembled position (parent space)
  explode: THREE.Vector3;  // offset when fully exploded (parent space)
}

export interface Part {
  id: string;              // e.g. 'rtl.lidar'; text lives in i18n under the same id
  category: Category;
  step: number;            // assembly step (1-based); several parts may share a step
  spec: string;            // language-neutral hardware spec line
  topic?: string;          // ROS 2 topic this part publishes/subscribes, if any
  nodes: PartNode[];
  meshes: THREE.Mesh[];
}

/** Declarative Explore-mode controls; the machine interprets the values in animate(). */
export type Control =
  | { type: 'slider'; key: string; min: number; max: number; step: number; unit: string; value: number }
  | { type: 'choice'; key: string; options: string[]; value: string }
  | { type: 'presets'; key: string; options: Record<string, Record<string, number | string>> }
  | { type: 'toggle'; key: string; value: boolean };

export type State = Record<string, number | string | boolean>;

export interface DriveSpec {
  vMax: number;            // m/s
  wMax: number;            // rad/s
  radius: number;          // collision radius, m
  topics: string[];        // overlays offered in Explore: '/scan', '/range', '/cmd_vel', '/odom'
  scanHeight?: number;     // LiDAR scan plane, m
  rangeHeight?: number;    // sonar height, m
}

export interface SelfMotion { move?: [number, number]; turn?: number }

export interface Machine {
  id: MachineId;
  root: THREE.Group;       // placed in the world by the app (pose while driving)
  parts: Part[];
  controls: Control[];
  drive?: DriveSpec;
  /**
   * Apply the Explore state (smoothed by the machine itself) + idle animation.
   * `motion` is the drive command for wheeled machines. Machines that move themselves (the dog's
   * gait, the drone) return their own motion this frame: move = [forward, right] in metres in the
   * machine's heading frame, turn = radians (+ = left). Height (the drone) stays inside the machine.
   */
  animate(dt: number, state: State, motion: { v: number; w: number }): void | SelfMotion;
  /** Default state = home pose. */
  defaults(): State;
  /** Height the camera should follow (the drone's altitude); omitted = fixed. */
  focusHeight?(): number;
  dispose(): void;
}
