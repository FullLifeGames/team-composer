<template>
  <div>
    <TeamRenderer
      v-if="team.length > 0"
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
import type { GenerationNum, Species } from "@pkmn/dex";
import { Sets } from "@pkmn/sets";
import type { Ref } from "vue";
import type { EvaluationReport } from "@/util/algorithm";
import { evaluateTeam } from "@/util/algorithm";
import type { League } from "@/types/league";
import { CHAMPIONS, type DexSource, dexLabel, getDex } from "@/util/dex";

const currentGen = 9;

const sources: DexSource[] = [];
for (let i = 1; i <= currentGen; i++) {
  sources.push({ generation: i as GenerationNum });
}
sources.push(CHAMPIONS);

const options = sources.map((source, index) => ({
  value: index,
  text: dexLabel(source),
}));

const format = ref(currentGen - 1);
const source = computed(() => sources[format.value]);

const team: Ref<Species[][]> = ref([]);
const evaluationReport: Ref<EvaluationReport> = ref({ value: 0 });

const teamDefinition = ref("");

const league = computed(() => ({ ...source.value }) as League);

async function evaluate() {
  const sets = teamDefinition.value.split("\n\n");
  const dex = getDex(source.value);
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
  evaluationReport.value = await evaluateTeam(team.value, source.value);
}
</script>

<style scoped>
.moreSpace {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
}
</style>
