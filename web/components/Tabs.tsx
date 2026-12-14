export type Tab = "files" | "tasks";

const TABS: Tab[] = ["files", "tasks"];

type TabsProps = {
  tab: Tab;
  onChange: (tab: Tab) => void;
  activeTaskCount: number;
};

export default function Tabs({ tab, onChange, activeTaskCount }: TabsProps) {
  return (
    <div
      aria-label="Sections"
      className="mt-8 flex gap-1 border-b border-line"
      role="tablist"
    >
      {TABS.map((name) => (
        <button
          aria-selected={tab === name}
          className="tab"
          key={name}
          onClick={() => onChange(name)}
          role="tab"
          type="button"
        >
          {name}
          {name === "tasks" && activeTaskCount > 0 && (
            <span className="ml-2 text-xs text-accent">{activeTaskCount}</span>
          )}
        </button>
      ))}
    </div>
  );
}
