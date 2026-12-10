import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function Pagination({
  page, pages, basePath, params,
}: { page: number; pages: number; basePath: string; params: Record<string, string> }) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(params);
    sp.set("page", String(p));
    return `${basePath}?${sp.toString()}`;
  };
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm">
      <span className="text-muted-foreground">Page {page} sur {pages}</span>
      <div className="flex gap-2">
        {page > 1 && <Link href={href(page - 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Précédent</Link>}
        {page < pages && <Link href={href(page + 1)} className={buttonVariants({ variant: "outline", size: "sm" })}>Suivant</Link>}
      </div>
    </nav>
  );
}
