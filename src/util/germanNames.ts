/** German → English species names (pokemonTranslation.json). */
export type Translation = Record<string, string>;

/** Splits a German league list into its tier columns. */
export function splitGermanCSV(allText: string): string[][] {
  const draftMons: string[][] = [[], [], [], [], [], []];
  const lines = allText.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const mons = line.split("\t\t");
    for (let j = 0; j < mons.length; j++) {
      const mon = mons[j].trim();
      if (mon === "Lohgock (ohne Speed Boost)\t   \tCastellith") {
        draftMons[j].push("Lohgock (ohne Speed Boost)");
        draftMons[j + 1].push("Castellith");
      } else if (mon !== "") {
        if (mon === "Wolwerock-Tag/Nacht") {
          draftMons[j].push("Wolwerock-Tag");
          draftMons[j].push("Wolwerock-Nacht");
        } else {
          draftMons[j].push(mon);
        }
      }
    }
  }
  return draftMons;
}

/** Names the translation lacks or spells differently from Showdown. */
const OVERRIDES: Translation = {
  "Rotom-Wash": "Rotom-Wash",
  "Porygon-Z": "PorygonZ",
};

/** Misspelled German names found in league lists. */
const TYPOS: Record<string, string> = {
  Burmadam: "Burmadame",
  Fragunz: "Fragrunz",
  Voltoball: "Voltobal",
};

const GENDER = {
  "": "",
  m: "",
  maennlich: "",
  male: "",
  w: "F",
  f: "F",
  weiblich: "F",
  female: "F",
};

/**
 * Forme suffixes per English species: German names, the initials leagues use
 * for them (Rotom-W is Wasch-Rotom) and the English names. "" is the base
 * forme. Keys are lower case without umlauts, spaces or punctuation.
 */
const FORMES: Record<string, Record<string, string>> = {
  Rotom: {
    w: "Wash",
    wasch: "Wash",
    wash: "Wash",
    h: "Heat",
    hitze: "Heat",
    heat: "Heat",
    s: "Mow",
    schneid: "Mow",
    mow: "Mow",
    f: "Frost",
    frost: "Frost",
    wirbel: "Fan",
    fan: "Fan",
  },
  Ogerpon: {
    w: "Wellspring",
    wasser: "Wellspring",
    brunnen: "Wellspring",
    wellspring: "Wellspring",
    c: "Cornerstone",
    gestein: "Cornerstone",
    fundament: "Cornerstone",
    cornerstone: "Cornerstone",
    feuer: "Hearthflame",
    ofen: "Hearthflame",
    hearthflame: "Hearthflame",
  },
  Shaymin: { zenit: "Sky", zenitform: "Sky", sky: "Sky", land: "" },
  Urshifu: {
    fliess: "Rapid-Strike",
    fliessend: "Rapid-Strike",
    fliessenderstil: "Rapid-Strike",
    rapidstrike: "Rapid-Strike",
    wucht: "",
    wuchtstil: "",
    singlestrike: "",
  },
  Deoxys: {
    a: "Attack",
    angriff: "Attack",
    attack: "Attack",
    d: "Defense",
    verteidigung: "Defense",
    defense: "Defense",
    s: "Speed",
    initiative: "Speed",
    speed: "Speed",
  },
  Hoopa: { u: "Unbound", entfesselt: "Unbound", unbound: "Unbound" },
  Ursaluna: { b: "Bloodmoon", blutmond: "Bloodmoon", bloodmoon: "Bloodmoon" },
  Basculegion: GENDER,
  Indeedee: GENDER,
  Meowstic: GENDER,
  Oinkologne: GENDER,
  Oricorio: {
    f: "",
    flamenco: "",
    baile: "",
    c: "Pom-Pom",
    cheerleading: "Pom-Pom",
    pompom: "Pom-Pom",
    h: "Pa'u",
    hula: "Pa'u",
    pau: "Pa'u",
    b: "Sensu",
    buyo: "Sensu",
    sensu: "Sensu",
  },
  Wormadam: {
    pflz: "",
    pflanze: "",
    pflanzenumhang: "",
    plant: "",
    lumpen: "Trash",
    lumpenumhang: "Trash",
    trash: "Trash",
    sand: "Sandy",
    sandumhang: "Sandy",
    sandy: "Sandy",
  },
  Lycanroc: {
    t: "",
    tag: "",
    tagform: "",
    midday: "",
    n: "Midnight",
    nacht: "Midnight",
    nachtform: "Midnight",
    midnight: "Midnight",
    z: "Dusk",
    zwielicht: "Dusk",
    zwielichtform: "Dusk",
    dusk: "Dusk",
  },
};

/** Paldea-Tauros and its breeds; 1–3 follow the Pokédex order. */
const PALDEA_TAUROS: Record<string, string> = {
  "": "Combat",
  "1": "Combat",
  gefecht: "Combat",
  combat: "Combat",
  "2": "Blaze",
  f: "Blaze",
  feuer: "Blaze",
  flammen: "Blaze",
  fire: "Blaze",
  blaze: "Blaze",
  "3": "Aqua",
  w: "Aqua",
  wasser: "Aqua",
  flut: "Aqua",
  water: "Aqua",
  aqua: "Aqua",
};

const REGIONS: Record<string, string> = {
  Alola: "Alola",
  Galar: "Galar",
  Hisui: "Hisui",
  Giga: "Gmax",
};

const key = (text: string) =>
  text
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]/g, "");

const toID = (name: string) =>
  name
    .replace(/♀/g, "f")
    .replace(/♂/g, "m")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

function englishName(
  pokemon: string,
  lookup: (german: string) => string | undefined,
): string | undefined {
  const whole = lookup(pokemon);
  if (whole) return whole;

  // Base forme plus a forme suffix from the table; unknown suffixes are
  // appended as written (Zygarde-10%, Kyurem-Black, Barschuft-B).
  const withForme = (german: string, suffix: string, unknown: string) => {
    const base = lookup(german);
    if (base === undefined) return undefined;
    const forme = FORMES[base]?.[key(suffix)];
    if (forme !== undefined) return forme ? `${base}-${forme}` : base;
    return `${base}${unknown}`;
  };

  const mega = /^Mega-(.+?)(?: ([XY]))?$/.exec(pokemon);
  if (mega) {
    const base = lookup(mega[1]);
    return base && `${base}-Mega${mega[2] ? `-${mega[2]}` : ""}`;
  }

  const region = /^(Alola|Galar|Hisui|Giga|Paldea)-(.+)$/.exec(pokemon);
  if (region) {
    const [, prefix, rest] = region;
    if (prefix === "Paldea") {
      const [, german, suffix = ""] = /^(\S+?)(?:[- ](.+))?$/.exec(rest)!;
      const base = lookup(german);
      if (base === "Tauros") {
        const breed = PALDEA_TAUROS[key(suffix)];
        return breed && `Tauros-Paldea-${breed}`;
      }
      return base && `${base}-Paldea`;
    }
    const base = lookup(rest);
    return base && `${base}-${REGIONS[prefix]}`;
  }

  const brackets = /^(.+?) \((.+)\)$/.exec(pokemon);
  if (brackets) {
    if (brackets[2] === "Tiergeistform") {
      const base = lookup(brackets[1]);
      return base && `${base}-Therian`;
    }
    // Other notes in brackets (Inkarnationsform, ohne Speed Boost) mean the base forme.
    return withForme(brackets[1], brackets[2], "");
  }

  const hyphen = /^([^-]+)-(.+)$/.exec(pokemon);
  if (hyphen)
    return withForme(
      hyphen[1],
      hyphen[2],
      hyphen[2].replace("50%", "").replace("%", ""),
    );

  // "Quajutsu ohne VF": a note after the name
  const spaced = /^(\S+) (.+)$/.exec(pokemon);
  if (spaced) return withForme(spaced[1], spaced[2], "");

  return undefined;
}

/** Showdown ID of a German league entry, or undefined if it is unknown. */
export function translatePokemon(
  pokemon: string,
  translation: Translation,
): string | undefined {
  const lookup = (german: string) =>
    OVERRIDES[german] ?? translation[TYPOS[german] ?? german];
  const english = englishName(pokemon.replace(" (mit VF)", "").trim(), lookup);
  return english === undefined ? undefined : toID(english);
}
