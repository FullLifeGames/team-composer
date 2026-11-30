import { describe, expect, it } from "vitest";

import { getDex } from "@/util/dex";
import {
  splitGermanCSV,
  type Translation,
  translatePokemon,
} from "@/util/germanNames";
import translationJSON from "@/assets/pokemonTranslation.json";

const translation: Translation = translationJSON;
const leagues = import.meta.glob<string>("@/assets/leagues/*.csv", {
  query: "?raw",
  import: "default",
  eager: true,
});
const dex = getDex({ generation: 9 });

const english = (german: string) => {
  const id = translatePokemon(german, translation);
  return id === undefined ? undefined : dex.species.get(id).name;
};

describe("German league lists", () => {
  it.each(Object.keys(leagues))("%s names only real Pokémon", (file) => {
    const entries = splitGermanCSV(leagues[file]).flat();
    const unknown = entries.filter((entry) => {
      const id = translatePokemon(entry, translation);
      return id === undefined || !dex.species.get(id).exists;
    });

    expect(unknown).toEqual([]);
  });

  it.each([
    ["Rotom-Wasch", "Rotom-Wash"],
    ["Rotom-Wirbel", "Rotom-Fan"],
    ["Rotom-S", "Rotom-Mow"],
    ["Ogerpon-Brunnen", "Ogerpon-Wellspring"],
    ["Ogerpon-Feuer", "Ogerpon-Hearthflame"],
    ["Paldea-Tauros", "Tauros-Paldea-Combat"],
    ["Paldea-Tauros Flammen", "Tauros-Paldea-Blaze"],
    ["Paldea-Tauros-W", "Tauros-Paldea-Aqua"],
    ["Paldea-Tauros 3", "Tauros-Paldea-Aqua"],
    ["Fragrunz (weiblich)", "Oinkologne-F"],
    ["Psiaugon-Männlich", "Meowstic"],
    ["Servol-W", "Indeedee-F"],
    ["Fragunz-m", "Oinkologne"],
    ["Wulaosu (Fließender Stil)", "Urshifu-Rapid-Strike"],
    ["Wulaosu-Fließ", "Urshifu-Rapid-Strike"],
    ["Wolwerock", "Lycanroc"],
    ["Wolwerock-T", "Lycanroc"],
    ["Wolwerock-N", "Lycanroc-Midnight"],
    ["Wolwerock-Zwielicht", "Lycanroc-Dusk"],
    ["Choreogel-B", "Oricorio-Sensu"],
    ["Choreogel-Cheerleading", "Oricorio-Pom-Pom"],
    ["Burmadame-Pflz.", "Wormadam"],
    ["Burmadam-Lumpen", "Wormadam-Trash"],
    ["Nidoran♀", "Nidoran-F"],
    ["Hisui-Voltoball", "Voltorb-Hisui"],
    ["Shaymin-Zenit", "Shaymin-Sky"],
    ["Deoxys-Verteidigung", "Deoxys-Defense"],
    ["Hoopa-Entfesselt", "Hoopa-Unbound"],
    ["Ursaluna-Blutmond", "Ursaluna-Bloodmoon"],
    ["Mega-Glurak X", "Charizard-Mega-X"],
    ["Galar-Flampivian (mit VF)", "Darmanitan-Galar"],
    ["Demeteros (Tiergeistform)", "Landorus-Therian"],
    ["Zygarde-10%", "Zygarde-10%"],
    ["Quajutsu ohne VF", "Greninja"],
  ])("translates %s to %s", (german, name) => {
    expect(english(german)).toBe(name);
  });

  it("reports names it does not know", () => {
    expect(translatePokemon("Nichtmon", translation)).toBeUndefined();
    expect(translatePokemon("Nichtmon-W", translation)).toBeUndefined();
  });
});
