<template>
  <div>
    <TeamRenderer
      v-if="team.length > 0 && evaluationReport"
      :evaluation-report="evaluationReport"
      :league="league"
      :loading="false"
      :team="team"
    />
    <b-form-textarea
      id="textarea"
      v-model="teamDefinition"
      class="moreSpace"
      placeholder="Input Showdown Importable"
      rows="3"
    ></b-form-textarea>
    <b-form-select
      v-model="format"
      class="moreSpace"
      :options="options"
    ></b-form-select>
    <b-button class="moreSpace" @click="evaluate"> Evaluate </b-button>
  </div>
</template>

<script setup lang="ts">
import type { Species } from "@pkmn/dex";
import { Sets } from "@pkmn/sets";
import type { Ref } from "vue";
import type { EvaluationReport } from "@/util/algorithm";
import { calculateData, calibrate, evaluateTeam } from "@/util/algorithm";
import { getDex } from "@/util/dex";
import { genModes } from "@/util/genModes";
import { rawCSVToMonsList, stringsToSpecies } from "@/util/parsingLogic";

const options = genModes.map((mode, index) => ({
  value: index,
  text: mode.displayName,
}));

const format = ref(genModes.findIndex((mode) => mode.displayName === "Gen 9"));
const league = computed(() => genModes[format.value]);

const team: Ref<Species[][]> = ref([]);
const evaluationReport: Ref<EvaluationReport | undefined> = ref();

const teamDefinition = ref("");

async function evaluate() {
  const mode = league.value;
  const sets = teamDefinition.value.split("\n\n");
  const dex = getDex(mode);
  team.value = [];
  for (let i = 0; i < sets.length; i++) {
    if (i % 3 == 0) {
      team.value.push([]);
    }
    if (sets[i].trim() !== "") {
      const setObj = Sets.importSet(sets[i]);
      if (setObj.species) {
        team.value[team.value.length - 1].push(dex.species.get(setObj.species));
      }
    }
  }
  const size = team.value.flat().length;
  const state = await calculateData(mode);
  // Compare against random teams of the same size from this mode's pool.
  const pool = stringsToSpecies(mode, rawCSVToMonsList(mode.csvFunc!())).flat();
  const calibration = await calibrate(state, [pool], [size], mode.doubles);
  evaluationReport.value = await evaluateTeam(
    team.value,
    state,
    mode.doubles,
    undefined,
    calibration,
  );
}
</script>

<style scoped>
.moreSpace {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
}
</style>
