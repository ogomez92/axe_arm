/** Breadth-first crawl frontier with a visited set and dedup of queued URLs. */
export class CrawlQueue {
  private queue: string[] = []
  private queued = new Set<string>()
  private visited = new Set<string>()

  enqueue(url: string): void {
    if (this.visited.has(url) || this.queued.has(url)) return
    this.queue.push(url)
    this.queued.add(url)
  }

  next(): string | undefined {
    const url = this.queue.shift()
    if (url !== undefined) this.queued.delete(url)
    return url
  }

  markVisited(url: string): void {
    this.visited.add(url)
  }

  hasVisited(url: string): boolean {
    return this.visited.has(url)
  }

  get size(): number {
    return this.queue.length
  }
}
