import type { Data, GenerationNum, ID, ModData, ModdedDex } from "@pkmn/dex";
import { Dex } from "@pkmn/dex";
import { Generation, Generations } from "@pkmn/data";
import * as championsData from "@pkmn/mods/champions";

/** A non-mainline data set that is applied on top of a generation. */
export type DexMod = "champions";

/** The Pokémon data a league is played with: a generation, optionally modded. */
export interface DexSource {
  generation: GenerationNum;
  mod?: DexMod;
  /** National Dex: Pokémon and moves from past games stay legal. */
  natDex?: boolean;
}

export const CHAMPIONS: DexSource = { generation: 9, mod: "champions" };

let championsDex: ModdedDex | undefined;
const generationCache = new Map<string, Generation>();

export function dexKey(source: DexSource): string {
  return `${source.generation}|${source.mod ?? ""}|${source.natDex ? "natdex" : ""}`;
}

export function getDex(source: DexSource): ModdedDex {
  if (source.mod === "champions") {
    championsDex ??= Dex.mod(
      "champions" as ID,
      championsData as unknown as ModData,
    );
    return championsDex;
  }
  return Dex.forGen(source.generation);
}

function natDexExists(data: Data): boolean {
  if (!data.exists) return false;
  if (data.kind === "Ability" && data.id === "noability") return false;
  if (!("isNonstandard" in data) || !data.isNonstandard) return true;
  return data.isNonstandard === "Past" || data.isNonstandard === "Unobtainable";
}

export function getGeneration(source: DexSource): Generation {
  const key = dexKey(source);
  let generation = generationCache.get(key);
  if (!generation) {
    // Built directly: Generations.get() would call forGen() and drop the mod.
    generation = new Generation(
      getDex(source),
      source.natDex ? natDexExists : Generations.DEFAULT_EXISTS,
    );
    generationCache.set(key, generation);
  }
  return generation;
}

export function dexLabel(source: DexSource): string {
  return source.mod === "champions" ? "Champions" : `Gen ${source.generation}`;
}
