export type SortKey = "name" | "size";
export type SortOrder = "asc" | "desc";

export function sortEntries<T extends { name: string; size: number }>(
  entries: T[],
  key: SortKey,
  order: SortOrder,
): T[] {
  const direction = order === "asc" ? 1 : -1;
  return [...entries].sort((a, b) => {
    const result =
      key === "size"
        ? a.size - b.size
        : a.name.localeCompare(b.name, undefined, {
            numeric: true,
            sensitivity: "base",
          });
    return result * direction || a.name.localeCompare(b.name);
  });
}

export function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
