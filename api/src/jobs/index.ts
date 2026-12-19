/** Arranca un job que nunca se pisa a sí mismo: si la vuelta anterior sigue, esta se salta. */
export function startJob(name: string, everySeconds: number, run: () => Promise<void>): NodeJS.Timeout {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await run();
    } catch (err) {
      console.error(`[job:${name}]`, err);
    } finally {
      running = false;
    }
  };
  void tick();
  return setInterval(tick, everySeconds * 1000);
}

/** gmailSync y notFoundSweep se registran aquí (Kevin). */
export function startJobs(): void {}
