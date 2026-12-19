import { config } from "../config.js";
import { syncAllGmail } from "../gmail/sync.js";
import { errorTag } from "../lib/text.js";
import { notFoundSweep } from "../matching/sweep.js";

/** Arranca un job que nunca se pisa a sí mismo: si la vuelta anterior sigue, esta se salta. */
export function startJob(name: string, everySeconds: number, run: () => Promise<void>): NodeJS.Timeout {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await run();
    } catch (err) {
      console.error(`[job:${name}] ${errorTag(err)}`);
    } finally {
      running = false;
    }
  };
  void tick();
  return setInterval(tick, everySeconds * 1000);
}

export function startJobs(): void {
  startJob("gmailSync", config.GMAIL_SYNC_SECONDS, syncAllGmail);
  startJob("notFoundSweep", 60, () => notFoundSweep());
}
