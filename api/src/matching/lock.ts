const queues = new Map<string, Promise<unknown>>();

/**
 * Cola en memoria por negocio: todo lo que crea o cruza pagos pasa en fila. Sin
 * esto, una foto y un aviso que llegan en el mismo segundo crean dos pagos de la
 * misma plata. No es reentrante: no la llames dentro de otra del mismo negocio.
 */
export function withBusinessLock<T>(businessId: string, fn: () => Promise<T>): Promise<T> {
  const previous = queues.get(businessId) ?? Promise.resolve();
  const run = previous.then(fn, fn);
  const tail = run.catch(() => undefined);
  queues.set(businessId, tail);
  void tail.then(() => {
    if (queues.get(businessId) === tail) queues.delete(businessId);
  });
  return run;
}
