// World folder key (content/worlds/NN-<key>) → the code that runs it.
import { startRoom } from './room/index.ts'
import type { StartWorld } from './world.ts'

export const WORLDS: Record<string, StartWorld> = {
  room: startRoom,
}
