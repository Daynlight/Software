import Link from "next/link";

const tabs = [
  { key: "groups", href: "/gielda", label: "Grupy" },
  { key: "students", href: "/gielda/studenci", label: "Studenci szukający grupy" },
] as const;

export default function GieldaTabs({
  active,
}: {
  active: (typeof tabs)[number]["key"];
}) {
  return (
    <nav aria-label="Rodzaj ogłoszeń" className="flex flex-wrap gap-6">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={`border-b-2 pb-1 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            tab.key === active
              ? "border-primary text-primary"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}