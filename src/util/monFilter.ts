import type { Generation } from "@pkmn/data";
import type { Species } from "@pkmn/dex";

/** "text" is a free-text name search ("rotom" finds every Rotom forme). */
export type FilterKind = "pokemon" | "type" | "ability" | "move" | "text";

export interface FilterToken {
  kind: FilterKind;
  name: string;
}

export const KIND_LABELS: Record<FilterKind, string> = {
  pokemon: "Pokémon",
  type: "Type",
  ability: "Ability",
  move: "Move",
  text: "Name",
};

const KIND_ORDER: FilterKind[] = ["pokemon", "type", "ability", "move"];

const toID = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

interface IndexEntry extends FilterToken {
  id: string;
  words: string[];
}

/** Everything the field can suggest: the league's Pokémon and the generation's types, abilities and moves. */
export function suggestionIndex(
  generation: Generation,
  pool: Species[],
): IndexEntry[] {
  const tokens: FilterToken[] = [
    ...[...new Set(pool.map((s) => s.name))].map((name) => ({
      kind: "pokemon" as const,
      name,
    })),
    ...[...generation.types]
      .filter((t) => t.name !== "???" && t.name !== "Stellar")
      .map((t) => ({ kind: "type" as const, name: t.name })),
    ...[...generation.abilities].map((a) => ({
      kind: "ability" as const,
      name: a.name,
    })),
    ...[...generation.moves]
      .filter((m) => !m.isZ && !m.isMax)
      .map((m) => ({ kind: "move" as const, name: m.name })),
  ];
  return tokens.map((token) => ({
    ...token,
    id: toID(token.name),
    words: token.name.split(/[\s-]+/).map(toID),
  }));
}

function rank(entry: IndexEntry, query: string): number {
  if (entry.id === query) return 0;
  if (entry.id.startsWith(query)) return 1;
  if (entry.words.some((word) => word.startsWith(query))) return 2;
  if (entry.id.includes(query)) return 3;
  return -1;
}

/**
 * Best matches first: exact name, then name start, then word start, then
 * anywhere. Ignores case, spaces and dashes ("uturn" finds U-turn). The last
 * suggestion is always a plain name search for the text.
 */
export function suggest(
  index: IndexEntry[],
  text: string,
  taken: FilterToken[] = [],
  limit = 8,
): FilterToken[] {
  const query = toID(text);
  if (!query) return [];
  const isTaken = (entry: FilterToken) =>
    taken.some((t) => t.kind === entry.kind && t.name === entry.name);

  const matches = index
    .map((entry) => ({ entry, rank: rank(entry, query) }))
    .filter(({ entry, rank }) => rank >= 0 && !isTaken(entry))
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        KIND_ORDER.indexOf(a.entry.kind) - KIND_ORDER.indexOf(b.entry.kind) ||
        a.entry.name.localeCompare(b.entry.name),
    )
    .slice(0, limit)
    .map(({ entry }) => ({ kind: entry.kind, name: entry.name }));

  const nameSearch: FilterToken = { kind: "text", name: text.trim() };
  return isTaken(nameSearch) ? matches : [...matches, nameSearch];
}

/**
 * Moves and types must all match. Pokémon, name searches and abilities each
 * match if any of them does (Garchomp or Great Tusk; Intimidate or Defiant).
 */
export async function matchesFilter(
  species: Species,
  tokens: FilterToken[],
  canLearn: (species: Species, move: string) => Promise<boolean>,
): Promise<boolean> {
  const of = (kind: FilterKind) =>
    tokens.filter((t) => t.kind === kind).map((t) => t.name);

  const names = of("pokemon");
  const texts = of("text").map(toID);
  if (
    (names.length || texts.length) &&
    !names.includes(species.name) &&
    !texts.some((text) => toID(species.name).includes(text))
  )
    return false;

  if (!of("type").every((type) => species.types.includes(type as never)))
    return false;

  const abilities = of("ability");
  const own = Object.values(species.abilities) as string[];
  if (abilities.length && !abilities.some((a) => own.includes(a))) return false;

  for (const move of of("move"))
    if (!(await canLearn(species, move))) return false;
  return true;
}
