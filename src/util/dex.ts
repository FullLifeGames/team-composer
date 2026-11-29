import type { GenerationNum, ID, ModData, ModdedDex } from "@pkmn/dex";
import { Dex } from "@pkmn/dex";
import { Generation, Generations } from "@pkmn/data";
import * as championsData from "@pkmn/mods/champions";

/** A non-mainline data set that is applied on top of a generation. */
export type DexMod = "champions";

/** The Pokémon data a league is played with: a generation, optionally modded. */
export interface DexSource {
  generation: GenerationNum;
  mod?: DexMod;
}

export const CHAMPIONS: DexSource = { generation: 9, mod: "champions" };

const generations = new Generations(Dex);

let championsDex: ModdedDex | undefined;
let championsGeneration: Generation | undefined;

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

export function getGeneration(source: DexSource): Generation {
  if (source.mod === "champions") {
    // Generations.get() would call forGen() and drop the mod again.
    championsGeneration ??= new Generation(
      getDex(source),
      Generations.DEFAULT_EXISTS,
    );
    return championsGeneration;
  }
  return generations.get(source.generation);
}

export function dexLabel(source: DexSource): string {
  return source.mod === "champions" ? "Champions" : `Gen ${source.generation}`;
}
