import { prisma } from "./contracts.js";

/** Miembro activo con su negocio, o null. `phone` es único en toda la tabla. */
export async function findActiveMember(phone: string) {
  const member = await prisma.member.findFirst({
    where: { phone, active: true },
    include: { business: true },
  });
  return member;
}

export type ActiveMember = NonNullable<Awaited<ReturnType<typeof findActiveMember>>>;

const DAY_MS = 24 * 60 * 60 * 1000;
const unregisteredNotifiedAt = new Map<string, number>();

/** Al número no registrado se le contesta una vez cada 24 h; después, silencio. */
export function shouldNotifyUnregistered(phone: string, now = Date.now()): boolean {
  const last = unregisteredNotifiedAt.get(phone);
  if (last !== undefined && now - last < DAY_MS) return false;
  unregisteredNotifiedAt.set(phone, now);
  if (unregisteredNotifiedAt.size > 5_000) {
    for (const [p, t] of unregisteredNotifiedAt) if (now - t >= DAY_MS) unregisteredNotifiedAt.delete(p);
  }
  return true;
}
