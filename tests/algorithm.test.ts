import type { Species } from "@pkmn/dex";
import { describe, expect, it } from "vitest";

import {
  calculateData,
  calibrate,
  evaluateTeam,
  generateTeam,
} from "@/util/algorithm";
import { CHAMPIONS, type DexSource, getDex, getGeneration } from "@/util/dex";
import { genModes } from "@/util/genModes";
import { rawCSVToMonsList, stringsToSpecies } from "@/util/parsingLogic";

const GEN9: DexSource = { generation: 9 };

function team(source: DexSource, ...names: string[]): Species[] {
  const dex = getDex(source);
  return names.map((name) => {
    const species = dex.species.get(name);
    if (!species.exists) throw new Error(`Unknown species ${name}`);
    return species;
  });
}

function pool(displayName: string): Species[][] {
  const mode = genModes.find((m) => m.displayName === displayName)!;
  return stringsToSpecies(mode, rawCSVToMonsList(mode.csvFunc!()));
}

const check = (
  report: Awaited<ReturnType<typeof evaluateTeam>>,
  label: string,
) => report.roleChecks.find((c) => c.label === label);

describe("roles", () => {
  it("stop paying out once a role's target is met", async () => {
    const full = team(
      GEN9,
      "Great Tusk",
      "Corviknight",
      "Rillaboom",
      "Skarmory",
    );
    const moreRockers = [...full, ...team(GEN9, "Ting-Lu", "Garchomp")];

    const base = await evaluateTeam(full, GEN9);
    const extra = await evaluateTeam(moreRockers, GEN9);

    expect(base.roles).toBeCloseTo(1);
    expect(check(extra, "Stealth Rock")!.count).toBeGreaterThanOrEqual(3);
    expect(extra.roles).toBeCloseTo(1);
  });

  it("want two Stealth Rock users and two hazard removers", async () => {
    const report = await evaluateTeam(team(GEN9, "Great Tusk"), GEN9);

    expect(check(report, "Stealth Rock")).toMatchObject({
      count: 1,
      target: 2,
    });
    expect(check(report, "Hazard removal")).toMatchObject({
      count: 1,
      target: 2,
    });
  });

  it("use the doubles checklist without hazards in doubles", async () => {
    const report = await evaluateTeam(team(GEN9, "Incineroar"), GEN9, true);
    const labels = report.roleChecks.map((c) => c.label);

    expect(labels).toContain("Speed control");
    expect(labels).toContain("Defiant / Competitive");
    expect(labels).not.toContain("Stealth Rock");
    expect(labels).not.toContain("Hazard removal");
    expect(check(report, "Fake Out")!.count).toBe(1);
    expect(check(report, "Intimidate")!.count).toBe(1);
  });

  it("use Spikes, Rapid Spin, status and recovery before Gen 4", async () => {
    const source = (generation: 1 | 3 | 4): DexSource => ({ generation });
    const labels = async (generation: 1 | 3 | 4, ...names: string[]) =>
      (
        await evaluateTeam(
          team(source(generation), ...names),
          source(generation),
        )
      ).roleChecks.map((c) => `${c.label} ${c.count}/${c.target}`);

    // Celebi's Baton Pass is no momentum yet.
    expect(await labels(3, "Forretress", "Breloom", "Celebi")).toEqual([
      "Spikes 1/1",
      "Rapid Spin 1/1",
      "Status spreader 1/2",
      "Recovery 1/2",
    ]);
    // Spikes and Rapid Spin arrive in Gen 2.
    expect(await labels(1, "Chansey", "Jynx")).toEqual([
      "Status spreader 2/2",
      "Recovery 1/2",
    ]);
    expect((await labels(4, "Forretress")).map((l) => l.split(" ")[0])).toEqual(
      ["Stealth", "Hazard", "Momentum", "Other"],
    );
  });

  it("let typing and stats share the score without a checklist", async () => {
    const gen1: DexSource = { generation: 1 };
    const report = await evaluateTeam(team(gen1, "Chansey"), gen1, true);

    expect(report.roleChecks).toEqual([]);
    expect(report.weights.roles).toBe(0);
    expect(report.weights.typing + report.weights.stats).toBeCloseTo(1);
  });

  it("count past-gen Pokémon in National Dex leagues only", async () => {
    const natDex: DexSource = { generation: 9, natDex: true };
    const plain = await evaluateTeam(team(GEN9, "Ferrothorn"), GEN9);
    const national = await evaluateTeam(team(natDex, "Ferrothorn"), natDex);

    expect(check(plain, "Stealth Rock")!.count).toBe(0);
    expect(check(national, "Stealth Rock")!.count).toBe(1);
  });
});

describe("typing", () => {
  it("leaves Stellar out", async () => {
    const report = await evaluateTeam(team(GEN9, "Garchomp"), GEN9);

    expect(report.totalTypes).toBe(18);
    expect(report.typeMatchups.map((t) => t.name)).not.toContain("Stellar");
  });

  it("knows only the types and abilities of the generation", async () => {
    const ground = async (generation: 1 | 2 | 3 | 5) => {
      const source: DexSource = { generation };
      const report = await evaluateTeam(team(source, "Gengar"), source);
      return {
        totalTypes: report.totalTypes,
        net: report.typeMatchups.find((t) => t.name === "Ground")!.net,
      };
    };

    expect(await ground(1)).toEqual({ totalTypes: 15, net: 1 });
    // Levitate arrives in Gen 3, Fairy in Gen 6.
    expect(await ground(2)).toEqual({ totalTypes: 17, net: 1 });
    expect(await ground(3)).toEqual({ totalTypes: 17, net: -1.5 });
    expect((await ground(5)).totalTypes).toBe(17);
  });

  it("only penalises weaknesses that resistances do not balance", async () => {
    const ice = (report: Awaited<ReturnType<typeof evaluateTeam>>) =>
      report.typeMatchups.find((t) => t.name === "Ice")!;
    const balanced = await evaluateTeam(
      team(GEN9, "Great Tusk", "Rillaboom", "Kingambit", "Cetitan"),
      GEN9,
    );
    const stacked = await evaluateTeam(
      team(GEN9, "Great Tusk", "Rillaboom", "Garchomp", "Landorus-Therian"),
      GEN9,
    );

    expect(ice(balanced).value).toBe(1);
    expect(ice(stacked).net).toBe(5);
    expect(ice(stacked).value).toBeCloseTo(0.4);
  });
});

describe("stats", () => {
  it("want physical and special attackers", async () => {
    const physical = await evaluateTeam(
      team(GEN9, "Great Tusk", "Kingambit", "Rillaboom", "Dragonite"),
      GEN9,
    );
    const mixed = await evaluateTeam(
      team(GEN9, "Great Tusk", "Kingambit", "Gholdengo", "Iron Moth"),
      GEN9,
    );

    expect(physical.offenseSplit).toBe(0);
    expect(mixed.offenseSplit).toBe(1);
  });

  it("want spread speed tiers and some fast Pokémon", async () => {
    const slow = await evaluateTeam(
      team(GEN9, "Ting-Lu", "Kingambit", "Hippowdon", "Torkoal"),
      GEN9,
    );
    const spread = await evaluateTeam(
      team(GEN9, "Torkoal", "Rotom-Wash", "Gholdengo", "Dragapult"),
      GEN9,
    );

    expect(slow.fast).toBe(0);
    expect(slow.speedProfile).toBeCloseTo(0.125);
    expect(spread.speedBands).toBe(4);
    expect(spread.speedProfile).toBe(1);
  });
});

describe("weather", () => {
  it("costs 5 points when the setter has no abuser", async () => {
    const alone = await evaluateTeam(
      team(GEN9, "Tyranitar", "Kingambit"),
      GEN9,
    );
    const withAbuser = await evaluateTeam(
      team(GEN9, "Tyranitar", "Excadrill"),
      GEN9,
    );

    expect(alone.unsupportedWeather).toEqual(["Sand"]);
    expect(alone.weatherPenalty).toBe(5);
    expect(withAbuser.weatherPenalty).toBe(0);
  });
});

describe("gen modes", () => {
  it("build the Champions pools", () => {
    const names = (rows: Species[][]) => rows.flat().map((s) => s.name);

    expect(names(pool("Champions"))).not.toContain("Gholdengo");
    expect(pool("Champions VGC")[0].map((s) => s.name)).toContain("Gholdengo");
    expect(names(pool("Champions NatDex"))).toEqual(
      expect.arrayContaining(["Ferrothorn", "Clefable-Mega"]),
    );
    expect(names(pool("Gen 9"))).not.toContain("Mimikyu-Busted");
    // Cosmetic formes are no picks of their own.
    expect(names(pool("Gen 9"))).not.toContain("Gastrodon-East");
    expect(names(pool("Gen 7"))).not.toContain("Minior-Orange");
    expect(names(pool("Champions VGC"))).not.toContain("Vivillon-Polar");
  });

  it("include the Pokémon Regulation M-D added", () => {
    for (const mode of ["Champions", "Champions VGC"])
      expect(pool(mode)[0].map((s) => s.name)).toEqual(
        expect.arrayContaining(["Heatran-Mega", "Latios", "Regieleki"]),
      );
  });

  it.each(genModes.map((mode) => mode.displayName))(
    "leave no Pokémon of %s without moves",
    async (displayName) => {
      const mode = genModes.find((m) => m.displayName === displayName)!;
      const { learnsets } = getGeneration(mode);
      const without: string[] = [];
      for (const { name } of pool(displayName).flat()) {
        const moves = await learnsets.learnable(name);
        if (!moves || Object.keys(moves).length === 0) without.push(name);
      }

      expect(without).toEqual([]);
    },
  );

  it("give formes the moves of the forme they come from", async () => {
    const { learnsets } = getGeneration(CHAMPIONS);

    expect(await learnsets.canLearn("Greninja-Bond", "U-turn")).toBe(true);
    expect(await learnsets.canLearn("Tatsugiri-Droopy-Mega", "Surf")).toBe(
      true,
    );
    // Meowstic-F has a movepool of its own, her Mega must not get the male one.
    expect(await learnsets.canLearn("Meowstic-M-Mega", "Misty Terrain")).toBe(
      true,
    );
    expect(await learnsets.canLearn("Meowstic-F-Mega", "Misty Terrain")).toBe(
      false,
    );
  });
});

describe("generateTeam", () => {
  it("keeps fixed picks, the Species Clause and one Mega", async () => {
    const species = pool("Champions");
    const garchompMega = getDex(CHAMPIONS).species.get("Garchomp-Mega");
    const fixed: (Species | -1)[][] = [[garchompMega, -1, -1, -1]];

    for (let run = 0; run < 3; run++) {
      const [result] = await generateTeam(
        CHAMPIONS,
        species,
        [4, 4, 4],
        fixed,
        undefined,
        false,
        200,
      );
      const flat = result.flat();

      expect(result.map((row) => row.length)).toEqual([4, 4, 4]);
      expect(result[0][0].name).toBe("Garchomp-Mega");
      expect(new Set(flat.map((s) => s.num)).size).toBe(flat.length);
      expect(flat.filter((s) => s.forme.includes("Mega")).length).toBe(1);
    }
  });

  it("beats the average random team of its pool", async () => {
    const species = pool("Champions");
    const state = await calculateData(CHAMPIONS);
    const calibration = await calibrate(state, species, [4, 4, 4]);
    const [, report] = await generateTeam(CHAMPIONS, species, [4, 4, 4]);

    let total = 0;
    for (let i = 0; i < 30; i++) {
      const random = species.map((row) =>
        [...row].sort(() => Math.random() - 0.5).slice(0, 4),
      );
      total += (
        await evaluateTeam(random, state, false, undefined, calibration)
      ).value;
    }

    expect(report.value).toBeGreaterThan(total / 30);
    expect(report.value).toBeLessThanOrEqual(100);
  });
});
