<template>
  <div>
    <b-table
      striped
      hover
      :items="speciesRows"
      :fields="fields"
      :busy="isBusy"
      :sort-null-last="true"
    >
      <template #cell()="data">
        <div v-if="data.item[data.field.key]" class="align-middle">
          {{ data.value }}
          <MonRenderer
            :generation="props.league.generation"
            :mon="data.item[data.field.key] as Species"
          />
        </div>
      </template>
    </b-table>
  </div>
</template>

<script setup lang="ts">
import type { League } from "@/types/league";
import type { MonFilterOption } from "@/types/monFilterOption";
import type { Species } from "@pkmn/dex";
import { getGeneration } from "@/util/dex";
import { matchesFilter } from "@/util/monFilter";
import type { Ref } from "vue";

const props = defineProps<{
  league: League;
  monFilterOption: MonFilterOption;
  species: Species[][];
}>();

const generationData = computed(() => getGeneration(props.league));

const isBusy = ref(false);

const fields = computed(() => {
  return props.league.requirements.map((value, index) => {
    return {
      key: `Tier ${index + 1}`,
      label: `Tier ${index + 1}`,
      sortable: true,
      formatter: ({ value }: { value: unknown }) => {
        return (value as Species | null)?.name ?? "";
      },
      sortByFormatted: true,
    };
  });
});
async function asyncFilter<T>(
  arr: T[],
  predicate: (entry: T) => Promise<boolean>,
) {
  const results = await Promise.all(arr.map(predicate));

  return arr.filter((_v, index) => results[index]);
}

async function filterSpeciesArray(speciesList: Species[]) {
  const tokens = props.monFilterOption.tokens ?? [];
  if (tokens.length === 0) return speciesList;
  const learnsets = generationData.value.learnsets;
  return await asyncFilter(speciesList, (entry) =>
    matchesFilter(entry, tokens, (species, move) =>
      learnsets.canLearn(species.name, move, props.league.restriction),
    ),
  );
}

const filteredSpecies: Ref<Species[][]> = asyncComputed(async () => {
  return await Promise.all(
    props.species.map(
      async (speciesList) => await filterSpeciesArray(speciesList),
    ),
  );
}, []);

const speciesRows = computed(() => {
  if (filteredSpecies.value) {
    const maxLength = Math.max(
      ...filteredSpecies.value.map((entry) => entry.length),
    );
    const returnList: { [fieldName: string]: Species | null }[] = [];
    for (let i = 0; i < maxLength; i++) {
      const currentObject: { [fieldName: string]: Species | null } = {};
      fields.value.forEach((field, index) => {
        currentObject[field.key] =
          filteredSpecies.value[index] &&
          filteredSpecies.value[index].length > i
            ? filteredSpecies.value[index][i]
            : null;
      });
      returnList.push(currentObject);
    }
    return returnList;
  } else {
    return [];
  }
});
</script>
