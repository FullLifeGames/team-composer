import type { GenerationNum, ID, Species, TypeName } from "@pkmn/dex";
import type { Types as DataTypes } from "@pkmn/data";

import type { Restriction } from "@/types/league";
import { type DexSource, dexKey, getDex, getGeneration } from "@/util/dex";

// ---------------------------------------------------------------------------
// Roles: which Pokémon can fill which job
// ---------------------------------------------------------------------------

const MOVE_ROLES = {
  rocker: ["Stealth Rock"],
  hazardRemoval: [
    "Rapid Spin",
    "Defog",
    "Court Change",
    "Mortal Spin",
    "Tidy Up",
  ],
  otherHazards: [
    "Spikes",
    "Toxic Spikes",
    "Sticky Web",
    "Stone Axe",
    "Ceaseless Edge",
  ],
  momentum: [
    "U-turn",
    "Volt Switch",
    "Flip Turn",
    "Baton Pass",
    "Teleport",
    "Parting Shot",
    "Chilly Reception",
    "Shed Tail",
  ],
  speedControl: ["Tailwind", "Icy Wind", "Electroweb"],
  tailwind: ["Tailwind"],
  speedDrop: ["Icy Wind", "Electroweb"],
  fakeOut: ["Fake Out"],
  redirection: ["Follow Me", "Rage Powder"],
  trickRoom: ["Trick Room"],
  // Gen 1–3 only. Toxic, Rest and Body Slam are TMs nearly everyone learns.
  status: [
    "Thunder Wave",
    "Stun Spore",
    "Glare",
    "Sleep Powder",
    "Spore",
    "Hypnosis",
    "Lovely Kiss",
    "Sing",
    "Will-O-Wisp",
    "Yawn",
  ],
  recovery: [
    "Recover",
    "Soft-Boiled",
    "Milk Drink",
    "Moonlight",
    "Morning Sun",
    "Synthesis",
    "Slack Off",
    "Wish",
  ],
} satisfies Record<string, string[]>;

type MoveRole = keyof typeof MOVE_ROLES;

const ABILITY_ROLES = {
  intimidate: ["Intimidate"],
  intimidatePunisher: ["Defiant", "Competitive", "Guard Dog"],
} satisfies Record<string, string[]>;

type AbilityRole = keyof typeof ABILITY_ROLES;
type Role = MoveRole | AbilityRole;

interface RoleSpec {
  role: Role;
  label: string;
  weight: number;
  target: number;
}

const SINGLES_ROLES: RoleSpec[] = [
  { role: "rocker", label: "Stealth Rock", weight: 0.3, target: 2 },
  { role: "hazardRemoval", label: "Hazard removal", weight: 0.3, target: 2 },
  { role: "momentum", label: "Momentum", weight: 0.25, target: 2 },
  { role: "otherHazards", label: "Other hazards", weight: 0.15, target: 1 },
];

/**
 * Gen 1–3 singles: no Stealth Rock or U-turn yet. Spikes and Rapid Spin
 * arrive in Gen 2 (one Spikes layer there), so Gen 1 checks only status and
 * recovery.
 */
const EARLY_SINGLES_ROLES: RoleSpec[] = [
  { role: "otherHazards", label: "Spikes", weight: 0.3, target: 1 },
  { role: "hazardRemoval", label: "Rapid Spin", weight: 0.25, target: 1 },
  { role: "status", label: "Status spreader", weight: 0.25, target: 2 },
  { role: "recovery", label: "Recovery", weight: 0.2, target: 2 },
];

const DOUBLES_ROLES: RoleSpec[] = [
  { role: "speedControl", label: "Speed control", weight: 0.3, target: 2 },
  { role: "fakeOut", label: "Fake Out", weight: 0.2, target: 1 },
  { role: "intimidate", label: "Intimidate", weight: 0.15, target: 1 },
  { role: "redirection", label: "Redirection", weight: 0.1, target: 1 },
  { role: "trickRoom", label: "Trick Room", weight: 0.1, target: 1 },
  { role: "momentum", label: "Momentum", weight: 0.1, target: 1 },
  {
    role: "intimidatePunisher",
    label: "Defiant / Competitive",
    weight: 0.05,
    target: 1,
  },
];

// ---------------------------------------------------------------------------
// Weather
// ---------------------------------------------------------------------------

interface WeatherSpec {
  name: string;
  setters: string[];
  abuserAbilities: string[];
  abuserType: TypeName;
}

const WEATHERS: WeatherSpec[] = [
  {
    name: "Sun",
    setters: ["Drought", "Orichalcum Pulse"],
    abuserAbilities: [
      "Chlorophyll",
      "Solar Power",
      "Flower Gift",
      "Protosynthesis",
    ],
    abuserType: "Fire",
  },
  {
    name: "Rain",
    setters: ["Drizzle"],
    abuserAbilities: ["Swift Swim", "Rain Dish", "Dry Skin", "Hydration"],
    abuserType: "Water",
  },
  {
    name: "Sand",
    setters: ["Sand Stream", "Sand Spit"],
    abuserAbilities: ["Sand Force", "Sand Rush"],
    abuserType: "Rock",
  },
  {
    name: "Snow",
    setters: ["Snow Warning"],
    abuserAbilities: ["Slush Rush", "Ice Body"],
    abuserType: "Ice",
  },
];

const WEATHER_PENALTY = 5;

// ---------------------------------------------------------------------------
// Score weights
// ---------------------------------------------------------------------------

const PART_WEIGHTS = { roles: 0.45, typing: 0.35, stats: 0.2 };
const TYPING_WEIGHTS = { defensive: 0.7, spread: 0.3 };
const STATS_WEIGHTS = {
  statValue: 0.4,
  offenseSplit: 0.2,
  defenseSplit: 0.2,
  speedProfile: 0.2,
};

/** A Pokémon leans to one side once that stat is 15% above the other. */
const SPLIT_RATIO = 1.15;
const SPEED_BANDS = [60, 85, 105];
const FAST_SPEED = 100;

// ---------------------------------------------------------------------------
// Algorithm state (per data source and restriction, cached)
// ---------------------------------------------------------------------------

interface StatBooster {
  abilities: string[];
  boost: (stats: MutableStats, doubles: boolean) => void;
}

type MutableStats = {
  hp: number;
  atk: number;
  def: number;
  spa: number;
  spd: number;
  spe: number;
};

const STAT_BOOSTERS: StatBooster[] = [
  { abilities: ["Regenerator"], boost: (s) => (s.hp *= 1.5) },
  { abilities: ["Huge Power", "Pure Power"], boost: (s) => (s.atk *= 2) },
  { abilities: ["Gorilla Tactics"], boost: (s) => (s.atk *= 1.5) },
  { abilities: ["Libero", "Protean"], boost: (s) => (s.atk *= 1.5) },
  {
    abilities: ["Hustle", "Strong Jaw", "Tough Claws"],
    boost: (s) => (s.atk *= 1.3),
  },
  {
    abilities: ["Sheer Force"],
    boost: (s) => {
      s.atk *= 1.3;
      s.spa *= 1.3;
    },
  },
  { abilities: ["Mega Launcher"], boost: (s) => (s.spa *= 1.5) },
  // In doubles Intimidate is scored as a role instead.
  {
    abilities: ["Intimidate"],
    boost: (s, doubles) => {
      if (!doubles) s.def *= 1.5;
    },
  },
  { abilities: ["Ice Scales"], boost: (s) => (s.spd *= 2) },
];

const IMMUNITY_ABILITIES: Partial<Record<TypeName, string[]>> = {
  Ground: ["Levitate", "Earth Eater"],
  Water: ["Dry Skin", "Water Absorb", "Storm Drain"],
  Electric: ["Volt Absorb", "Lightning Rod", "Motor Drive"],
  Fire: ["Flash Fire", "Well-Baked Body"],
  Grass: ["Sap Sipper"],
};

export interface AlgorithmState {
  key: string;
  generation: GenerationNum;
  /** Whether Eviolite exists, so that NFE Pokémon get its bulk boost. */
  eviolite: boolean;

  allSpecies: Species[];
  /** Attacking types the typing part checks (no Stellar). */
  types: TypeName[];
  dataTypes: DataTypes;

  /** Species ids that learn a move of each move role. */
  learners: Record<MoveRole, Set<ID>>;
  /** Roles at least one Pokémon of this data can fill. */
  availableRoles: Set<Role>;

  // Used by the Order Page.
  fakeOutUser: Species[];
  tailwindUser: Species[];
  redirectUser: Species[];
  intimidateUser: Species[];
  speedControlUser: Species[];
  trickRoomUser: Species[];
}

export function isAlgorithmState(
  value: AlgorithmState | DexSource,
): value is AlgorithmState {
  return "allSpecies" in value;
}

/** Abilities arrived in Gen 3; older dex data still lists them. */
function hasAbility(
  generation: GenerationNum,
  species: Species,
  abilities: string[],
): boolean {
  return (
    generation >= 3 &&
    Object.values(species.abilities).some((a) => abilities.includes(a))
  );
}

const stateCache = new Map<string, Promise<AlgorithmState>>();

export function calculateData(
  source: DexSource,
  restriction?: Restriction,
): Promise<AlgorithmState> {
  const key = `${dexKey(source)}|${restriction ?? ""}`;
  let state = stateCache.get(key);
  if (!state) {
    state = buildState(key, source, restriction);
    stateCache.set(key, state);
  }
  return state;
}

async function buildState(
  key: string,
  source: DexSource,
  restriction?: Restriction,
): Promise<AlgorithmState> {
  const generation = source.generation;
  const dex = getDex(source);
  const data = getGeneration(source);
  const allSpecies = dex.species.all().filter((s) => data.species.get(s.name));

  const moveIds = {} as Record<MoveRole, ID[]>;
  for (const role of Object.keys(MOVE_ROLES) as MoveRole[]) {
    moveIds[role] = MOVE_ROLES[role]
      .filter((move) => move !== "Defog" || generation >= 6)
      .filter((move) => move !== "Teleport" || generation >= 8)
      .map((move) => dex.moves.get(move).id);
  }

  const learners = {} as Record<MoveRole, Set<ID>>;
  for (const role of Object.keys(MOVE_ROLES) as MoveRole[])
    learners[role] = new Set();
  for (const species of allSpecies) {
    const moves = await data.learnsets.learnable(species.name, restriction);
    if (!moves) continue;
    for (const role of Object.keys(MOVE_ROLES) as MoveRole[]) {
      if (moveIds[role].some((id) => id in moves))
        learners[role].add(species.id);
    }
  }

  const availableRoles = new Set<Role>();
  // Baton Pass alone is no momentum: U-turn arrives in Gen 4.
  for (const role of Object.keys(learners) as MoveRole[])
    if (learners[role].size > 0 && (generation >= 4 || role !== "momentum"))
      availableRoles.add(role);
  for (const role of Object.keys(ABILITY_ROLES) as AbilityRole[])
    if (allSpecies.some((s) => hasAbility(generation, s, ABILITY_ROLES[role])))
      availableRoles.add(role);

  const byRole = (role: MoveRole) =>
    allSpecies.filter((s) => learners[role].has(s.id));

  return {
    key,
    generation,
    eviolite: data.items.get("Eviolite") !== undefined,

    allSpecies,
    types: [...data.types]
      .map((type) => type.name)
      .filter((name) => name !== "Stellar" && name !== "???"),
    dataTypes: data.types,

    learners,
    availableRoles,

    fakeOutUser: byRole("fakeOut"),
    tailwindUser: byRole("tailwind"),
    redirectUser: byRole("redirection"),
    intimidateUser: allSpecies.filter((s) =>
      hasAbility(generation, s, ["Intimidate"]),
    ),
    speedControlUser: byRole("speedDrop"),
    trickRoomUser: byRole("trickRoom"),
  };
}

function fillsRole(state: AlgorithmState, role: Role, mon: Species): boolean {
  if (role in ABILITY_ROLES)
    return hasAbility(
      state.generation,
      mon,
      ABILITY_ROLES[role as AbilityRole],
    );
  return state.learners[role as MoveRole].has(mon.id);
}

// ---------------------------------------------------------------------------
// Calibration: rescale each sub-score against random teams of the same pool
// ---------------------------------------------------------------------------

const LEAVES = [
  "roles",
  "defensive",
  "spread",
  "statValue",
  "offenseSplit",
  "defenseSplit",
  "speedProfile",
] as const;

type Leaf = (typeof LEAVES)[number];
type Leaves = Record<Leaf, number>;
type Part = keyof typeof PART_WEIGHTS;
type Distribution = { mean: number; sd: number };

/** Leaves and parts are both rescaled, so each weight is that part's swing. */
export interface Calibration {
  leaves: Record<Leaf, Distribution>;
  parts: Record<Part, Distribution>;
}

/** Standard normal CDF (Abramowitz & Stegun 7.1.26). */
function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    t *
    (0.254829592 +
      t *
        (-0.284496736 +
          t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

function distribution(xs: number[]): Distribution {
  const mean = xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1);
  const variance =
    xs.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(xs.length, 1);
  return { mean, sd: Math.max(Math.sqrt(variance), 1e-3) };
}

/**
 * Share of random teams a value beats, scaled so that the best possible value
 * (1 for every leaf but the open-ended stat value) reads as 1.
 */
const rescale = (value: number, { mean, sd }: Distribution, max = 1) =>
  normalCdf((value - mean) / sd) / normalCdf((max - mean) / sd);

const leafMax = (leaf: Leaf) => (leaf === "statValue" ? Infinity : 1);

/** Combines (rescaled) leaves into the three parts. */
function combine(leaf: (leaf: Leaf) => number): Record<Part, number> {
  return {
    roles: leaf("roles"),
    typing:
      TYPING_WEIGHTS.defensive * leaf("defensive") +
      TYPING_WEIGHTS.spread * leaf("spread"),
    stats:
      STATS_WEIGHTS.statValue * leaf("statValue") +
      STATS_WEIGHTS.offenseSplit * leaf("offenseSplit") +
      STATS_WEIGHTS.defenseSplit * leaf("defenseSplit") +
      STATS_WEIGHTS.speedProfile * leaf("speedProfile"),
  };
}

const calibrationCache = new Map<string, Calibration>();

/**
 * Measures every sub-score over random teams from the pool. A sub-score then
 * counts as the share of random teams it beats (about 5% at the 5th
 * percentile, 95% at the 95th), so the part weights are real weights.
 */
export async function calibrate(
  state: AlgorithmState,
  pool: Species[][],
  requirements: number[],
  doubles = false,
  samples = 300,
): Promise<Calibration> {
  const key = [
    state.key,
    doubles,
    requirements.join(","),
    pool.map((row) => row.map((s) => s.id).join(",")).join(";"),
  ].join("|");
  const cached = calibrationCache.get(key);
  if (cached) return cached;

  const sampled: Leaves[] = [];
  for (let i = 0; i < samples; i++) {
    const team = randomTeam(pool, requirements, []).flat();
    if (team.length === 0) break;
    sampled.push(measure(team, state, doubles).leaves);
  }

  const leaves = Object.fromEntries(
    LEAVES.map((leaf) => [leaf, distribution(sampled.map((l) => l[leaf]))]),
  ) as Record<Leaf, Distribution>;
  const parts = sampled.map((l) =>
    combine((leaf) => rescale(l[leaf], leaves[leaf], leafMax(leaf))),
  );
  const calibration: Calibration = {
    leaves,
    parts: {
      roles: distribution(parts.map((p) => p.roles)),
      typing: distribution(parts.map((p) => p.typing)),
      stats: distribution(parts.map((p) => p.stats)),
    },
  };
  calibrationCache.set(key, calibration);
  return calibration;
}

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

export interface RoleCheck {
  label: string;
  count: number;
  target: number;
  weight: number;
}

export interface TypeScore {
  name: TypeName;
  /** Weaknesses minus resistances and immunities. */
  net: number;
  /** 1 while at most one net weakness, then 15% less per extra one. */
  value: number;
}

export interface EvaluationReport {
  /** 0 to 100. */
  value: number;

  /** Weight of each part in the score; roles is 0 without a checklist. */
  weights: Record<"roles" | "typing" | "stats", number>;

  /** The three parts, 0 to 1 (relative to the pool when calibrated). */
  roles: number;
  typing: number;
  stats: number;

  roleChecks: RoleCheck[];

  typeMatchups: TypeScore[];
  defensive: number;
  ownTypes: number;
  totalTypes: number;

  /** Average of HP, Def, SpD, Spe and the better attacking stat. */
  statValue: number;
  physical: number;
  special: number;
  physicallyBulky: number;
  speciallyBulky: number;
  offenseSplit: number;
  defenseSplit: number;
  speedBands: number;
  fast: number;
  fastTarget: number;
  speedProfile: number;

  unsupportedWeather: string[];
  weatherPenalty: number;
}

function adjustedStats(
  mon: Species,
  state: AlgorithmState,
  doubles: boolean,
): MutableStats {
  const stats = { ...mon.baseStats };
  if (state.eviolite && mon.nfe) {
    stats.def *= 1.5;
    stats.spd *= 1.5;
  }
  for (const booster of STAT_BOOSTERS)
    if (hasAbility(state.generation, mon, booster.abilities))
      booster.boost(stats, doubles);
  if (
    mon.types.includes("Rock") &&
    hasAbility(state.generation, mon, ["Sand Stream"])
  )
    stats.spd *= 1.5;
  return stats;
}

/** 1 if each side holds at least a third of the roster, less below that. */
function splitScore(sideA: number, sideB: number, size: number): number {
  return Math.min(1, Math.min(sideA, sideB) / (size / 3));
}

/** Contribution of one Pokémon against one attacking type: + resists, - weak. */
function typeContribution(
  mon: Species,
  type: TypeName,
  state: AlgorithmState,
): number {
  const immunities = IMMUNITY_ABILITIES[type];
  if (immunities && hasAbility(state.generation, mon, immunities)) return 1.5;
  const effectiveness = state.dataTypes.totalEffectiveness(type, mon.types);
  if (effectiveness === 0 || effectiveness <= 0.25) return 1.5;
  if (effectiveness < 1) return 1;
  if (effectiveness === 1) return 0;
  if (effectiveness < 4) return -1;
  return -1.5;
}

function measure(team: Species[], state: AlgorithmState, doubles: boolean) {
  const size = team.length;

  // Roles
  const checklist = doubles
    ? DOUBLES_ROLES
    : state.generation >= 4
      ? SINGLES_ROLES
      : EARLY_SINGLES_ROLES;
  const specs = checklist.filter((spec) => state.availableRoles.has(spec.role));
  const totalWeight = specs.reduce((sum, spec) => sum + spec.weight, 0) || 1;
  const roleChecks: RoleCheck[] = specs.map((spec) => ({
    label: spec.label,
    count: team.filter((mon) => fillsRole(state, spec.role, mon)).length,
    target: spec.target,
    weight: spec.weight / totalWeight,
  }));
  const roles = roleChecks.reduce(
    (sum, check) =>
      sum + (check.weight * Math.min(check.count, check.target)) / check.target,
    0,
  );

  // Typing
  const typeMatchups: TypeScore[] = state.types.map((name) => {
    const balance = team.reduce(
      (sum, mon) => sum + typeContribution(mon, name, state),
      0,
    );
    const net = -balance;
    const value = net <= 1 ? 1 : Math.max(0, 1 - 0.15 * (net - 1));
    return { name, net, value };
  });
  const defensive =
    typeMatchups.reduce((sum, t) => sum + t.value, 0) /
    Math.max(typeMatchups.length, 1);
  const ownTypes = new Set(team.flatMap((mon) => mon.types)).size;
  const spread = Math.min(1, ownTypes / Math.max(state.types.length, 1));

  // Stats
  let statSum = 0;
  let physical = 0;
  let special = 0;
  let physicallyBulky = 0;
  let speciallyBulky = 0;
  const bands = new Set<number>();
  let fast = 0;
  for (const mon of team) {
    const s = adjustedStats(mon, state, doubles);
    statSum += s.hp + s.def + s.spd + s.spe + Math.max(s.atk, s.spa);

    if (s.atk >= SPLIT_RATIO * s.spa) physical++;
    else if (s.spa >= SPLIT_RATIO * s.atk) special++;
    else {
      physical += 0.5;
      special += 0.5;
    }
    if (s.def >= SPLIT_RATIO * s.spd) physicallyBulky++;
    else if (s.spd >= SPLIT_RATIO * s.def) speciallyBulky++;
    else {
      physicallyBulky += 0.5;
      speciallyBulky += 0.5;
    }

    const speed = mon.baseStats.spe;
    bands.add(SPEED_BANDS.filter((limit) => speed >= limit).length);
    if (speed >= FAST_SPEED) fast++;
  }
  const statValue = size > 0 ? statSum / size : 0;
  const offenseSplit = splitScore(physical, special, size);
  const defenseSplit = splitScore(physicallyBulky, speciallyBulky, size);
  const fastTarget = Math.max(1, Math.round(size / 4));
  const speedProfile =
    0.5 * (bands.size / (SPEED_BANDS.length + 1)) +
    0.5 * Math.min(1, fast / fastTarget);

  // Weather
  const unsupportedWeather: string[] = [];
  for (const weather of WEATHERS) {
    const setters = team.filter((mon) =>
      hasAbility(state.generation, mon, weather.setters),
    );
    if (setters.length === 0) continue;
    const abusers = team.filter(
      (mon) =>
        hasAbility(state.generation, mon, weather.abuserAbilities) ||
        mon.types.includes(weather.abuserType),
    );
    const supported = abusers.some((abuser) =>
      setters.some((setter) => setter !== abuser),
    );
    if (!supported)
      unsupportedWeather.push(
        weather.name === "Snow" && state.generation < 9 ? "Hail" : weather.name,
      );
  }

  const leaves: Leaves = {
    roles,
    defensive,
    spread,
    statValue: statValue / 500,
    offenseSplit,
    defenseSplit,
    speedProfile,
  };

  return {
    leaves,
    details: {
      roleChecks,
      typeMatchups,
      defensive,
      ownTypes,
      totalTypes: state.types.length,
      statValue,
      physical,
      special,
      physicallyBulky,
      speciallyBulky,
      offenseSplit,
      defenseSplit,
      speedBands: bands.size,
      fast,
      fastTarget,
      speedProfile,
      unsupportedWeather,
      weatherPenalty: WEATHER_PENALTY * unsupportedWeather.length,
    },
  };
}

/** Without any check (Gen 1 doubles), typing and stats keep their ratio. */
function partWeights(hasRoles: boolean): Record<Part, number> {
  if (hasRoles) return PART_WEIGHTS;
  const rest = PART_WEIGHTS.typing + PART_WEIGHTS.stats;
  return {
    roles: 0,
    typing: PART_WEIGHTS.typing / rest,
    stats: PART_WEIGHTS.stats / rest,
  };
}

function score(
  team: Species[],
  state: AlgorithmState,
  doubles: boolean,
  calibration?: Calibration,
): EvaluationReport {
  const { leaves, details } = measure(team, state, doubles);
  let parts: Record<Part, number>;
  if (calibration) {
    const combined = combine((leaf) =>
      rescale(leaves[leaf], calibration.leaves[leaf], leafMax(leaf)),
    );
    parts = {
      roles: rescale(combined.roles, calibration.parts.roles),
      typing: rescale(combined.typing, calibration.parts.typing),
      stats: rescale(combined.stats, calibration.parts.stats),
    };
  } else {
    parts = combine((leaf) => Math.min(1, leaves[leaf]));
  }
  const weights = partWeights(details.roleChecks.length > 0);
  const roles = weights.roles > 0 ? parts.roles : 0;
  const { typing, stats } = parts;

  const value =
    100 *
      (weights.roles * roles +
        weights.typing * typing +
        weights.stats * stats) -
    details.weatherPenalty;

  return { value, weights, roles, typing, stats, ...details };
}

export async function evaluateTeam(
  teamPokemon: Species[] | Species[][],
  stateOrSource: AlgorithmState | DexSource,
  doubles = false,
  restriction?: Restriction,
  calibration?: Calibration,
): Promise<EvaluationReport> {
  const algorithmState = isAlgorithmState(stateOrSource)
    ? stateOrSource
    : await calculateData(stateOrSource, restriction);
  const team = (teamPokemon as (Species | Species[])[]).flat();
  return score(team, algorithmState, doubles, calibration);
}

// ---------------------------------------------------------------------------
// Team generation: hill climbing over single-Pokémon swaps
// ---------------------------------------------------------------------------

function isMega(species: Species): boolean {
  return species.forme.includes("Mega");
}

/** Species Clause (by Dex number) and at most one Mega. */
function fits(candidate: Species, others: Species[]): boolean {
  return !others.some(
    (other) =>
      other.num === candidate.num || (isMega(other) && isMega(candidate)),
  );
}

function randomPick(row: Species[], others: Species[]): Species | undefined {
  if (row.length === 0) return undefined;
  for (let tries = 0; tries < 100; tries++) {
    const candidate = row[Math.floor(Math.random() * row.length)];
    if (fits(candidate, others)) return candidate;
  }
  return row[Math.floor(Math.random() * row.length)];
}

function fixedPick(
  filterList: (Species | -1)[][],
  row: number,
  slot: number,
): Species | undefined {
  const fixed = filterList[row]?.[slot];
  return fixed && fixed !== -1 ? fixed : undefined;
}

function randomTeam(
  species: Species[][],
  requirements: number[],
  filterList: (Species | -1)[][],
): Species[][] {
  const fixed = filterList.flat().filter((s): s is Species => s !== -1);
  const team: Species[][] = [];
  for (let row = 0; row < requirements.length; row++) {
    const picks: Species[] = [];
    for (let slot = 0; slot < requirements[row]; slot++) {
      const pick =
        fixedPick(filterList, row, slot) ??
        randomPick(species[row] ?? [], [...fixed, ...team.flat(), ...picks]);
      if (pick) picks.push(pick);
    }
    team.push(picks);
  }
  return team;
}

function swapOne(
  team: Species[][],
  species: Species[][],
  filterList: (Species | -1)[][],
): Species[][] | undefined {
  const free: [number, number][] = [];
  team.forEach((picks, row) =>
    picks.forEach((_, slot) => {
      if (!fixedPick(filterList, row, slot) && (species[row]?.length ?? 0) > 1)
        free.push([row, slot]);
    }),
  );
  if (free.length === 0) return undefined;

  const [row, slot] = free[Math.floor(Math.random() * free.length)];
  const others = team.flat().filter((mon) => mon !== team[row][slot]);
  for (let tries = 0; tries < 20; tries++) {
    const candidate =
      species[row][Math.floor(Math.random() * species[row].length)];
    if (candidate === team[row][slot] || !fits(candidate, others)) continue;
    const next = team.map((picks) => [...picks]);
    next[row][slot] = candidate;
    return next;
  }
  return team;
}

export async function generateTeam(
  source: DexSource,
  species: Species[][],
  requirements: number[],
  filterList: (Species | -1)[][] = [],
  algorithmState?: AlgorithmState,
  doubles = false,
  iterations = 1000,
  restriction?: Restriction,
): Promise<[Species[][], EvaluationReport]> {
  const state = algorithmState ?? (await calculateData(source, restriction));
  const calibration = await calibrate(state, species, requirements, doubles);
  const evaluate = (team: Species[][]) =>
    score(team.flat(), state, doubles, calibration);

  const restarts = 4;
  const steps = Math.max(1, Math.floor(iterations / restarts));

  let bestTeam: Species[][] = [];
  let best: EvaluationReport | undefined;
  for (let restart = 0; restart < restarts; restart++) {
    let team = randomTeam(species, requirements, filterList);
    let current = evaluate(team);
    for (let step = 1; step < steps; step++) {
      const candidate = swapOne(team, species, filterList);
      if (!candidate) break;
      const evaluation = evaluate(candidate);
      if (evaluation.value >= current.value) {
        team = candidate;
        current = evaluation;
      }
    }
    if (!best || current.value > best.value) {
      best = current;
      bestTeam = team;
    }
  }

  return [bestTeam, best ?? evaluate(bestTeam)];
}
