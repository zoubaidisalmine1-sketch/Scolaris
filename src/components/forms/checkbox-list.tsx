export function CheckboxList({
  name, options, checked, emptyText,
}: {
  name: string;
  options: { id: number; label: string }[];
  checked: string[];
  emptyText: string;
}) {
  if (!options.length) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <div className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-2">
      {options.map((o) => (
        <label key={o.id} className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name={name}
            value={o.id}
            defaultChecked={checked.includes(String(o.id))}
            className="size-4 rounded border-input accent-primary"
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}
