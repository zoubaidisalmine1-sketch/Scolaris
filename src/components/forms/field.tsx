import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function Field({
  label, htmlFor, error, hint, className, children,
}: { label: string; htmlFor?: string; error?: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p role="alert" className="text-xs text-danger-foreground">{error}</p>}
    </div>
  );
}
