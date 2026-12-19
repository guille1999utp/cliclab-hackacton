import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Button } from "./button";
import { Icon } from "./icon";

export function Pager({ page, pageSize, total, onChange }: { page: number; pageSize: number; total: number; onChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages === 1) return null;
  return (
    <nav aria-label="Páginas" className="flex items-center justify-between gap-3 px-4 py-4 sm:px-6">
      <span className="text-sm text-ink-soft tabular-nums">
        Página {page} de {pages}
      </span>
      <span className="flex gap-2">
        <Button variant="soft" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Página anterior" className="w-11 px-0">
          <Icon icon={ArrowLeft01Icon} />
        </Button>
        <Button variant="soft" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Página siguiente" className="w-11 px-0">
          <Icon icon={ArrowRight01Icon} />
        </Button>
      </span>
    </nav>
  );
}
