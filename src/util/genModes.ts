import type { GenerationNum, Species } from "@pkmn/dex";
import { Dex } from "@pkmn/dex";
import type { League } from "@/types/league";
import { CHAMPIONS, type DexSource, dexLabel, getDex } from "@/util/dex";

const OU = ["OU", "(OU)", "UUBL"];
const UU = ["UU", "RUBL"];
const RU = ["RU", "NUBL"];
const NU = ["NU", "PUBL"];

/**
 * In-battle formes (Mimikyu-Busted, ...) and cosmetic formes (Vivillon-Polar,
 * Gastrodon-East, ...) are no picks of their own; Megas are.
 */
function isDraftable(species: Species): boolean {
  if (species.isCosmeticForme) return false;
  return (
    !species.battleOnly || species.forme.includes("Mega") || !!species.isPrimal
  );
}

function rows(
  pool: Species[],
  tierOf: (s: Species) => string,
  tiers: string[][],
) {
  return tiers.map((row) => pool.filter((s) => row.includes(tierOf(s))));
}

function toCSV(speciesRows: Species[][]): string {
  return speciesRows.map((row) => row.join("\t\t")).join("\n");
}

function standardPool(source: DexSource): Species[] {
  return getDex(source)
    .species.all()
    .filter((s) => !s.isNonstandard && isDraftable(s));
}

function genMode(generation: GenerationNum): League {
  const source: DexSource = { generation };
  const old = generation <= 4;
  return {
    ...source,
    displayName: dexLabel(source),
    language: "en",
    requirements: old ? [4, 4, 4] : [3, 3, 3, 3],
    csvFunc: () => {
      const tierOf = (s: Species) => s.tier;
      const tiers = old ? [OU, [...UU, ...RU], NU] : [OU, UU, RU, NU];
      return toCSV(rows(standardPool(source), tierOf, tiers));
    },
  };
}

// Champions has no NU: everything below UU is RU.
const champions: League = {
  ...CHAMPIONS,
  displayName: "Champions",
  language: "en",
  requirements: [4, 4, 4],
  csvFunc: () =>
    toCSV(rows(standardPool(CHAMPIONS), (s) => s.tier, [OU, UU, RU])),
};

// VGC bans nothing, so the singles Ubers join the top row.
const championsVGC: League = {
  ...CHAMPIONS,
  displayName: "Champions VGC",
  language: "en",
  requirements: [4, 4, 4],
  doubles: true,
  csvFunc: () =>
    toCSV(
      rows(standardPool(CHAMPIONS), (s) => s.tier, [["Uber", ...OU], UU, RU]),
    ),
};

const CHAMPIONS_NATDEX: DexSource = { ...CHAMPIONS, natDex: true };

const championsNatDex: League = {
  ...CHAMPIONS_NATDEX,
  displayName: "Champions NatDex",
  language: "en",
  requirements: [4, 4, 4],
  csvFunc: () => {
    // The Champions mod clears the National Dex tiers, Gen 9 still has them.
    const gen9 = Dex.forGen(9);
    const pool = getDex(CHAMPIONS_NATDEX)
      .species.all()
      .filter(
        (s) =>
          (!s.isNonstandard || s.isNonstandard === "Past") && isDraftable(s),
      );
    const tierOf = (s: Species) => {
      const natDexTier = gen9.species.get(s.name).natDexTier;
      // Megas new to Champions have no National Dex tier yet.
      if (!natDexTier && !s.isNonstandard) return s.tier;
      return natDexTier;
    };
    return toCSV(rows(pool, tierOf, [OU, UU, ["RU"]]));
  },
};

export const genModes: League[] = [
  ...([1, 2, 3, 4, 5, 6, 7, 8, 9] as GenerationNum[]).map(genMode),
  champions,
  championsVGC,
  championsNatDex,
];
