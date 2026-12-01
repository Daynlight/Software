export default function RoleBadge({ label }: { label: string }) {
  return (
    <span className="border border-primary px-2 py-1 text-[11px] font-semibold leading-none text-primary">
      {label}
    </span>
  );
}