/** Deterministic pseudo-random generator for reproducible dev seeding. */
export class DeterministicRng {
  private state: number;

  constructor(seed: string | number) {
    this.state = typeof seed === 'number' ? seed : hashString(seed);
    if (this.state === 0) this.state = 1;
  }

  next(): number {
    this.state = (this.state * 1664525 + 1013904223) >>> 0;
    return this.state / 0x100000000;
  }

  pick<T>(items: T[]): T {
    if (!items.length) {
      throw new Error('Cannot pick from an empty array');
    }
    const index = Math.floor(this.next() * items.length);
    return items[index]!;
  }

  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
