<template>
  <div>
    <b-form-select
      v-model="selectedLeague"
      :options="leaguesOptions"
      text-field="name"
      value-field="league"
    ></b-form-select>
  </div>
</template>

<script setup lang="ts">
import type { League } from "@/types/league";

import type { Species } from "@pkmn/dex";
import { CHAMPIONS, type DexSource, dexLabel, getDex } from "@/util/dex";

import brlS2CSV from "@/assets/leagues/BRL_S2.csv?url";
import gpcCSV from "@/assets/leagues/GPC.csv?url";
import gplS5CSV from "@/assets/leagues/GPL_S5.csv?url";
import gplS6CSV from "@/assets/leagues/GPL_S6.csv?url";
import gplS7CSV from "@/assets/leagues/GPL_S7.csv?url";
import gplS8CSV from "@/assets/leagues/GPL_S8.csv?url";
import gplS9CSV from "@/assets/leagues/GPL_S9.csv?url";
import gplS10CSV from "@/assets/leagues/GPL_S10.csv?url";
import gplS10POCSV from "@/assets/leagues/GPL_S10_PO.csv?url";
import miniHKPCSV from "@/assets/leagues/Mini-HKP.csv?url";
import mplCSV from "@/assets/leagues/MPL.csv?url";
import npblS6CSV from "@/assets/leagues/NPBL_S6.csv?url";
import npblS7CSV from "@/assets/leagues/NPBL_S7.csv?url";
import palsCSV from "@/assets/leagues/PALs.csv?url";
import pbaS2CSV from "@/assets/leagues/PBA_S2.csv?url";
import pbaS3CSV from "@/assets/leagues/PBA_S3.csv?url";
import pbaS5CSV from "@/assets/leagues/PBA_S5.csv?url";
import rclCSV from "@/assets/leagues/RCL.csv?url";
import smlS8CSV from "@/assets/leagues/SML_S8.csv?url";
import smlS9CSV from "@/assets/leagues/SML_S9.csv?url";
import splS11CSV from "@/assets/leagues/SPL_S11.csv?url";
import mtlCSV from "@/assets/leagues/MTL.csv?url";
import ubrlCSV from "@/assets/leagues/UBRL.csv?url";
import udtS8CSV from "@/assets/leagues/UDT_S8.csv?url";
import vblS3CSV from "@/assets/leagues/VBL_S3.csv?url";
import { useRouter } from "vue-router";

const router = useRouter();

function dexReceiver(source: DexSource): League {
  // Champions has no NU tier: everything below UU is RU.
  const rowCount = source.mod === "champions" || source.generation <= 4 ? 3 : 4;

  function createCSV() {
    const allSpecies = getDex(source)
      .species.all()
      .filter(
        (species) =>
          !species.isNonstandard &&
          // In-battle formes (Mimikyu-Busted, ...) are no picks, Megas are.
          (!species.battleOnly ||
            species.forme.includes("Mega") ||
            species.isPrimal),
      );
    const inTiers = (...tiers: string[]) =>
      allSpecies.filter((species) => tiers.includes(species.tier));
    const ou = inTiers("OU", "(OU)", "UUBL");
    const uu = inTiers("UU", "RUBL");
    const ru = inTiers("RU", "NUBL");
    const nu = inTiers("NU", "PUBL");

    let rows: Species[][];
    if (source.mod === "champions") rows = [ou, uu, ru];
    else if (source.generation > 4) rows = [ou, uu, ru, nu];
    else rows = [ou, [...uu, ...ru], nu];
    return rows.map((row) => row.join("\t\t")).join("\n");
  }

  return {
    ...source,
    displayName: dexLabel(source),
    language: "en",
    requirements: rowCount === 4 ? [3, 3, 3, 3] : [4, 4, 4],
    csvFunc: createCSV,
  };
}

const props = defineProps({
  routeName: {
    type: String,
    default: "LeagueSelected",
  },
});

let initalLeagueObject: League = {
  displayName: "GPC",
  csvLink: gpcCSV,
  generation: 9,
  requirements: [2, 3, 3, 3],
  language: "de",
  restriction: "Paldea",
};

const leagues: League[] = [
  {
    displayName: "BRL S2",
    csvLink: brlS2CSV,
    generation: 4,
    requirements: [3, 4, 4],
    language: "de",
  },
  dexReceiver({ generation: 1 }),
  dexReceiver({ generation: 2 }),
  dexReceiver({ generation: 3 }),
  dexReceiver({ generation: 4 }),
  dexReceiver({ generation: 5 }),
  dexReceiver({ generation: 6 }),
  dexReceiver({ generation: 7 }),
  dexReceiver({ generation: 8 }),
  dexReceiver({ generation: 9 }),
  dexReceiver(CHAMPIONS),
  initalLeagueObject,
  {
    displayName: "GPL S5",
    csvLink: gplS5CSV,
    generation: 7,
    requirements: [2, 2, 3, 2, 2],
    language: "de",
  },
  {
    displayName: "GPL S6",
    csvLink: gplS6CSV,
    generation: 7,
    requirements: [2, 2, 3, 2, 2],
    language: "de",
  },
  {
    displayName: "GPL S7",
    csvLink: gplS7CSV,
    generation: 8,
    requirements: [2, 3, 3, 3],
    language: "de",
  },
  {
    displayName: "GPL S8",
    csvLink: gplS8CSV,
    generation: 8,
    requirements: [2, 2, 3, 2, 2],
    language: "de",
  },
  {
    displayName: "GPL S9",
    csvLink: gplS9CSV,
    generation: 8,
    requirements: [2, 3, 3, 2, 1],
    language: "de",
    doubles: true,
  },
  {
    displayName: "GPL S10",
    csvLink: gplS10CSV,
    generation: 9,
    requirements: [2, 3, 3, 2, 1],
    language: "de",
    restriction: "Paldea",
    doubles: true,
  },
  {
    displayName: "GPL S10 POs",
    csvLink: gplS10POCSV,
    generation: 9,
    requirements: [2, 3, 3, 2, 1],
    language: "de",
    restriction: "Paldea",
    doubles: true,
  },
  {
    displayName: "Mini-KHP",
    csvLink: miniHKPCSV,
    generation: 3,
    requirements: [2, 3, 3, 3],
    language: "de",
  },
  {
    displayName: "MPL (Nat Dex)",
    csvLink: mplCSV,
    generation: 8,
    requirements: [2, 2, 3, 2, 2],
    language: "de",
  },
  {
    displayName: "NPBL S6",
    csvLink: npblS6CSV,
    generation: 8,
    requirements: [2, 2, 3, 2, 2],
    language: "de",
  },
  {
    displayName: "NPBL S7",
    csvLink: npblS7CSV,
    generation: 9,
    requirements: [1, 2, 3, 3, 2],
    language: "de",
    restriction: "Paldea",
  },
  {
    displayName: "PALs",
    csvLink: palsCSV,
    generation: 3,
    requirements: [2, 3, 3, 3],
    language: "de",
  },
  {
    displayName: "PBA S2",
    csvLink: pbaS2CSV,
    generation: 5,
    requirements: [2, 3, 3, 3],
    language: "de",
  },
  {
    displayName: "PBA S3",
    csvLink: pbaS3CSV,
    generation: 6,
    requirements: [2, 3, 3, 3],
    language: "de",
  },
  {
    displayName: "PBA S5",
    csvLink: pbaS5CSV,
    generation: 5,
    requirements: [2, 3, 3, 3],
    language: "de",
  },
  {
    displayName: "RCL",
    csvLink: rclCSV,
    generation: 8,
    requirements: [2, 3, 3, 3],
    language: "de",
  },
  {
    displayName: "SML S8",
    csvLink: smlS8CSV,
    generation: 8,
    requirements: [3, 3, 3, 3],
    language: "de",
  },
  {
    displayName: "SML S9",
    csvLink: smlS9CSV,
    generation: 9,
    requirements: [3, 3, 3, 3],
    language: "de",
  },
  {
    displayName: "SPL S11",
    csvLink: splS11CSV,
    generation: 9,
    requirements: [2, 2, 3, 3, 1],
    language: "de",
    restriction: "Paldea",
  },
  {
    displayName: "MTL",
    csvLink: mtlCSV,
    generation: 9,
    requirements: [2, 3, 3, 2, 1],
    language: "de",
  },
  {
    displayName: "UBRL",
    csvLink: ubrlCSV,
    generation: 4,
    requirements: [3, 8],
    language: "de",
  },
  {
    displayName: "UDT S8",
    csvLink: udtS8CSV,
    generation: 9,
    requirements: [1, 2, 2, 2, 1, 4],
    language: "de",
    restriction: "Paldea",
  },
  {
    displayName: "VBL S3 (Nat Dex)",
    csvLink: vblS3CSV,
    generation: 9,
    requirements: [2, 2, 3, 3, 1],
    language: "de",
  },
];

const leaguesOptions = computed(() =>
  leagues.map((league) => {
    const label = dexLabel(league);
    return {
      name:
        league.displayName === label
          ? label
          : `${league.displayName} (${label})`,
      league: league,
    };
  }),
);

const emit = defineEmits<{
  (e: "change", league: League): void;
}>();

const leagueParam = router.currentRoute.value.params.league;
if (leagueParam) {
  const paramLeagueObject = leagues.find(
    (league) => league.displayName === leagueParam,
  );
  if (paramLeagueObject) {
    initalLeagueObject = paramLeagueObject;
  }
} else {
  router.replace({
    name: props.routeName,
    params: { league: initalLeagueObject.displayName },
  });
}
const selectedLeague = ref(initalLeagueObject);

emit("change", initalLeagueObject);

watch(selectedLeague, () => {
  if (selectedLeague.value) {
    router.replace({
      name: props.routeName,
      params: { league: selectedLeague.value.displayName },
    });
    emit("change", selectedLeague.value);
  }
});
</script>
