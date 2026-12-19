/** Conjunto en memoria que recuerda las últimas N claves (las más viejas salen primero). */
export class RecentSet {
  private readonly keys = new Set<string>();

  constructor(private readonly max = 500) {}

  has(key: string): boolean {
    return this.keys.has(key);
  }

  add(key: string): void {
    this.keys.delete(key);
    this.keys.add(key);
    while (this.keys.size > this.max) {
      const oldest = this.keys.values().next().value as string;
      this.keys.delete(oldest);
    }
  }

  /** true si ya estaba; si no estaba, la agrega y devuelve false. */
  seen(key: string): boolean {
    if (this.keys.has(key)) return true;
    this.add(key);
    return false;
  }
}
