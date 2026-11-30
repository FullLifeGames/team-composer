import type { Species } from "@pkmn/dex";
import { describe, expect, it } from "vitest";

import { type DexSource, getDex, getGeneration } from "@/util/dex";
import {
  type FilterToken,
  matchesFilter,
  suggest,
  suggestionIndex,
} from "@/util/monFilter";

const GEN9: DexSource = { generation: 9 };

const species = (source: DexSource, ...names: string[]): Species[] =>
  names.map((name) => getDex(source).species.get(name));

const index = (source: DexSource, ...pool: string[]) =>
  suggestionIndex(getGeneration(source), species(source, ...pool));

const first = (source: DexSource, text: string, ...pool: string[]) =>
  suggest(index(source, ...pool), text)[0];

describe("suggest", () => {
  it("finds moves, abilities, types and the league's Pokémon", () => {
    expect(first(GEN9, "uturn")).toEqual({ kind: "move", name: "U-turn" });
    expect(first(GEN9, "intim")).toEqual({
      kind: "ability",
      name: "Intimidate",
    });
    expect(first(GEN9, "fire")).toEqual({ kind: "type", name: "Fire" });
    expect(first(GEN9, "garch", "Garchomp", "Great Tusk")).toEqual({
      kind: "pokemon",
      name: "Garchomp",
    });
    // Only Pokémon of the league are suggested.
    expect(
      suggest(index(GEN9, "Great Tusk"), "garch").map((s) => s.kind),
    ).not.toContain("pokemon");
  });

  it("ends with a name search and skips picked filters", () => {
    const pool = index(GEN9, "Rotom", "Rotom-Wash");
    const suggestions = suggest(pool, "rotom", [
      { kind: "pokemon", name: "Rotom" },
    ]);

    expect(suggestions.map((s) => s.name)).not.toContain("Rotom");
    expect(suggestions.at(-1)).toEqual({ kind: "text", name: "rotom" });
  });

  it("knows only what exists in the generation", () => {
    const gen1: DexSource = { generation: 1 };
    const kinds = (text: string) =>
      suggest(index(gen1), text).map((s) => `${s.kind}:${s.name}`);

    expect(kinds("dark")).not.toContain("type:Dark");
    expect(kinds("intimidate")).toEqual(["text:intimidate"]);
    expect(kinds("uturn")).toEqual(["text:uturn"]);
  });
});

describe("matchesFilter", () => {
  const learnsets = getGeneration(GEN9).learnsets;
  const canLearn = (mon: Species, move: string) =>
    learnsets.canLearn(mon.name, move);
  const [garchomp, greatTusk] = species(GEN9, "Garchomp", "Great Tusk");
  const matches = (mon: Species, ...tokens: FilterToken[]) =>
    matchesFilter(mon, tokens, canLearn);

  it("needs every move and type", async () => {
    const rocks: FilterToken = { kind: "move", name: "Stealth Rock" };
    const spin: FilterToken = { kind: "move", name: "Rapid Spin" };
    const dragon: FilterToken = { kind: "type", name: "Dragon" };

    expect(await matches(garchomp, rocks, dragon)).toBe(true);
    expect(await matches(garchomp, rocks, spin)).toBe(false);
    expect(await matches(greatTusk, rocks, spin)).toBe(true);
    expect(await matches(greatTusk, dragon)).toBe(false);
  });

  it("takes any of several Pokémon, names or abilities", async () => {
    const both: FilterToken[] = [
      { kind: "pokemon", name: "Garchomp" },
      { kind: "pokemon", name: "Great Tusk" },
    ];
    const abilities: FilterToken[] = [
      { kind: "ability", name: "Rough Skin" },
      { kind: "ability", name: "Intimidate" },
    ];

    expect(await matches(garchomp, ...both)).toBe(true);
    expect(await matches(greatTusk, ...both)).toBe(true);
    expect(await matches(greatTusk, { kind: "text", name: "tusk" })).toBe(true);
    expect(await matches(garchomp, { kind: "text", name: "tusk" })).toBe(false);
    expect(await matches(garchomp, ...abilities)).toBe(true);
    expect(await matches(greatTusk, ...abilities)).toBe(false);
  });
});
