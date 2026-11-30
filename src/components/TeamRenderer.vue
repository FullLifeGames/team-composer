<template>
  <div>
    <b-spinner v-if="loading" label="Loading..."></b-spinner>
    <b-row
      v-else
      align-v="center"
      align-h="center"
      style="width: 100%"
      class="justify-content-md-center"
    >
      <b-col align-self="center" cols="8">
        <div v-for="(line, key) of props.team" :key="key">
          <b-row align-h="center" class="smallBottom">
            <b-col v-for="mon of line" :key="mon.num" align-self="center">
              <MonRenderer :generation="props.league.generation" :mon="mon" />
            </b-col>
          </b-row>
          <b-row class="smallBottom">
            <b-col v-for="mon of line" :key="mon.num">
              <p>{{ mon.name }}</p>
            </b-col>
          </b-row>
        </div>
      </b-col>
      <b-col v-if="report" class="smallBottom" align-self="center" col>
        <b-list-group>
          <b-list-group-item>
            <span class="score">Score {{ fixed(report.value) }}</span> / 100
          </b-list-group-item>

          <b-list-group-item
            v-for="part of parts"
            :key="part.key"
            button
            @click="open[part.key] = !open[part.key]"
          >
            <div class="d-flex justify-content-between">
              <span>{{ part.label }} ({{ percent(part.weight) }})</span>
              <span>{{ fixed(part.value * 100) }}</span>
            </div>
            <b-collapse v-model="open[part.key]">
              <ul class="details">
                <li v-for="(line, index) of part.details" :key="index">
                  {{ line }}
                </li>
              </ul>
            </b-collapse>
          </b-list-group-item>

          <b-list-group-item v-if="report.weatherPenalty > 0" variant="warning">
            Weather without abuser:
            {{ report.unsupportedWeather.join(", ") }} (−{{
              report.weatherPenalty
            }})
          </b-list-group-item>

          <b-list-group-item>
            <b-button class="m-1" @click="matchupsVisible = !matchupsVisible"
              >Type Matchups</b-button
            >
            <b-collapse v-model="matchupsVisible">
              <b-card>
                <b-list-group>
                  <b-list-group-item
                    v-for="typeScore of report.typeMatchups"
                    :key="typeScore.name"
                  >
                    {{ typeScore.name }}: net {{ signed(typeScore.net) }} →
                    {{ fixed(typeScore.value * 100) }}%
                  </b-list-group-item>
                </b-list-group>
              </b-card>
            </b-collapse>
          </b-list-group-item>
        </b-list-group>
      </b-col>
    </b-row>
  </div>
</template>

<script setup lang="ts">
import type { Species } from "@pkmn/dex";
import type { EvaluationReport } from "@/util/algorithm";
import type { League } from "@/types/league";
const props = defineProps<{
  evaluationReport?: EvaluationReport;
  league: League;
  team: Species[][];
  loading: boolean;
}>();

const report = computed(() => props.evaluationReport);

const fixed = (value: number) => value.toFixed(1);
const signed = (value: number) => (value > 0 ? `+${value}` : `${value}`);
const percent = (value: number) => `${Math.round(value * 100)}%`;

const open = reactive({ roles: false, typing: false, stats: false });
const matchupsVisible = ref(false);

const parts = computed(() => {
  const r = report.value;
  if (!r) return [];
  const worst = [...r.typeMatchups]
    .sort((a, b) => b.net - a.net)
    .slice(0, 3)
    .map((t) => `${t.name} (net ${signed(t.net)})`);
  return [
    {
      key: "roles" as const,
      label: "Roles",
      weight: r.weights.roles,
      value: r.roles,
      details: r.roleChecks.map(
        (check) =>
          `${check.count >= check.target ? "✓" : "✗"} ${check.label}: ${
            check.count
          } / ${check.target}`,
      ),
    },
    {
      key: "typing" as const,
      label: "Typing",
      weight: r.weights.typing,
      value: r.typing,
      details: [
        `Defensive: ${percent(r.defensive)}`,
        `Weakest: ${worst.join(", ")}`,
        `Own types: ${r.ownTypes} / ${r.totalTypes}`,
      ],
    },
    {
      key: "stats" as const,
      label: "Stats",
      weight: r.weights.stats,
      value: r.stats,
      details: [
        `Average stats: ${Math.round(r.statValue)}`,
        `Offense: ${r.physical} physical / ${r.special} special (${percent(
          r.offenseSplit,
        )})`,
        `Defense: ${r.physicallyBulky} physical / ${
          r.speciallyBulky
        } special (${percent(r.defenseSplit)})`,
        `Speed: ${r.speedBands} / 4 tiers, ${r.fast} / ${
          r.fastTarget
        } fast (${percent(r.speedProfile)})`,
      ],
    },
  ].filter((part) => part.weight > 0);
});
</script>

<style scoped>
.smallBottom {
  margin-bottom: 0.75rem;
}
.score {
  font-size: 1.5rem;
  font-weight: 600;
}
.details {
  text-align: left;
  margin: 0.5rem 0 0;
  padding-left: 1.25rem;
  font-size: 0.9rem;
}
</style>
