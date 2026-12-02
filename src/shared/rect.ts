export interface Rect { left: number; top: number; width: number; height: number }

export const toRect = (r: DOMRect): Rect => ({ left: r.left, top: r.top, width: r.width, height: r.height })
