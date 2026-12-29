/** Lets pending loading work end as soon as its owner is released. */
export function createReleaseGate() {
  let release!: () => void
  const released = new Promise<never>((_, reject) => {
    release = () => reject(new Error('Mascot scene was released while loading'))
  })
  released.catch(() => {})
  return {
    release,
    wait: <T>(work: Promise<T>): Promise<T> => Promise.race([work, released]),
  }
}
