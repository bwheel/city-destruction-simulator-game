// Generic object pool: reuse records instead of allocating in hot paths.
export class Pool<T> {
  private free: T[] = [];
  constructor(private readonly make: () => T, private readonly reset?: (item: T) => void) {}
  get(): T {
    return this.free.pop() ?? this.make();
  }
  release(item: T): void {
    this.reset?.(item);
    this.free.push(item);
  }
  get available(): number {
    return this.free.length;
  }
}
