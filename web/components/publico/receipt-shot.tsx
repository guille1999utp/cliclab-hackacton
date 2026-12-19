import { ArrowLeft02Icon, InformationCircleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/ui/icon";

const SIZE = 25;
const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x >= SIZE - 8 && y < 8) || (x < 8 && y >= SIZE - 8);
const nearLogo = (x: number, y: number) => Math.hypot(x - 12, y - 12) < 4.2;
/** Cuadritos de adorno: parece un QR, pero no codifica nada y ningún lector lo abre. */
const DOTS = Array.from({ length: SIZE * SIZE }, (_, i) => [i % SIZE, Math.floor(i / SIZE)] as const)
  .filter(([x, y]) => !inFinder(x, y) && !nearLogo(x, y) && ((x * 73 + y * 151 + x * y * 37) ^ (x * 19 + y * 7)) % 7 < 3)
  .map(([x, y]) => `M${x} ${y}h1v1h-1z`)
  .join("");
const CORNERS = [[0, 0], [SIZE - 7, 0], [0, SIZE - 7]] as const;

/**
 * La captura que manda el cliente, recortada como se ve en el chat. Es un dibujo de
 * ejemplo con datos inventados: sin QR real, sin nombres ni números de nadie.
 */
export function ReceiptShot({ amount, to, reference }: { amount: string; to: string; reference: string }) {
  return (
    <div role="img" aria-label={`Captura de ejemplo de una transferencia de ${amount} para ${to}, referencia ${reference}`} className="relative h-[15.25rem] overflow-hidden rounded-[1.15rem] bg-[#fdf7fd] text-left text-[#200020]">
      <div className="flex h-9 items-center gap-2 px-3 text-[0.8rem] font-semibold">
        <Icon icon={ArrowLeft02Icon} className="size-4" strokeWidth={2.2} /> Detalle del movimiento
        <span className="ml-auto text-[0.65rem] font-medium opacity-70">Ejemplo</span>
      </div>
      <div className="relative mx-2 h-full border-t-2 border-dotted border-[#200020]/25 bg-white px-3 pt-2">
        <Skyline />
        <div className="relative mx-auto size-[4.25rem] rounded-md bg-[#b9f1da] p-[3px]">
          <svg viewBox={`-1.5 -1.5 ${SIZE + 3} ${SIZE + 3}`} shapeRendering="crispEdges" className="size-full rounded-[3px] bg-white">
            <path d={DOTS} />
            {CORNERS.map(([x, y]) => (
              <g key={`${x}-${y}`}>
                <path fillRule="evenodd" d={`M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5z`} />
                <path d={`M${x + 2} ${y + 2}h3v3h-3z`} />
              </g>
            ))}
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/bancos/NEQUI.webp" alt="" className="absolute top-1/2 left-1/2 size-5 -translate-1/2 rounded-full bg-white p-0.5" />
        </div>
        <p className="relative mt-1 flex items-center justify-center gap-1 text-[0.6rem]"><Icon icon={InformationCircleIcon} className="size-3" /> Escanea para verificar tu envío</p>
        <dl className="relative mt-1 grid gap-0.5">
          <Field label="¿Cuánto?" value={`${amount.replace("$", "$ ")},00`} big />
          <Field label="Para" value={to} />
          <Field label="Referencia" value={reference} />
        </dl>
      </div>
    </div>
  );
}

const Field = ({ label, value, big }: { label: string; value: string; big?: boolean }) => (
  <div className="leading-tight">
    <dt className="text-[0.65rem] opacity-75">{label}</dt>
    <dd className={big ? "text-lg leading-tight font-semibold tabular-nums" : "text-[0.8rem] font-medium tabular-nums"}>{value}</dd>
  </div>
);

/** Fondo en línea tenue: sol, montañas y ciudad. */
function Skyline() {
  return (
    <svg aria-hidden viewBox="0 0 220 220" preserveAspectRatio="xMidYMax slice" fill="none" stroke="#200020" strokeWidth="1.6" className="absolute inset-0 size-full opacity-[0.07]">
      <path d="M74 92a36 36 0 0 1 72 0M110 44V30M76 56 66 46M144 56l10-10M62 80l-14-5M158 80l14-5" />
      <path d="M0 118 34 82l26 28 20-20 44 44 28-34 34 36 34-28M0 150h220M14 150v-26h20v26M40 150v-38h18v38M150 150v-30h26v30M182 150v-18h24v18" />
      <circle cx="176" cy="66" r="20" /><path d="M176 46v40M156 66h40M162 52l28 28M190 52l-28 28" />
      <path d="M26 62a12 14 0 0 1 24 0c0 9-7 12-9 18h-6c-2-6-9-9-9-18Z" />
    </svg>
  );
}
