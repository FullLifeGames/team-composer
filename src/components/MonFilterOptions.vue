<template>
  <div class="mb-3">
    <label for="filter-input" class="form-label">Filter</label>
    <div v-if="tokens.length" class="d-flex flex-wrap gap-1 mb-2">
      <span
        v-for="(token, index) of tokens"
        :key="`${token.kind}:${token.name}`"
        class="badge rounded-pill d-inline-flex align-items-center token"
        :class="KIND_CLASSES[token.kind]"
      >
        {{ tokenLabel(token) }}
        <button
          type="button"
          class="btn-close btn-close-white ms-2"
          :aria-label="`Remove ${tokenLabel(token)}`"
          @click="removeToken(index)"
        ></button>
      </span>
    </div>
    <div class="position-relative">
      <b-input-group>
        <input
          id="filter-input"
          v-model="text"
          class="form-control"
          type="search"
          autocomplete="off"
          placeholder="Pokémon, move, ability or type"
          role="combobox"
          aria-autocomplete="list"
          aria-controls="filter-suggestions"
          :aria-expanded="showSuggestions"
          @focus="open = true"
          @blur="open = false"
          @input="open = true"
          @keydown="onKeydown"
        />
        <template #append>
          <b-button @click="removeFilters">Clear</b-button>
        </template>
      </b-input-group>
      <ul
        v-if="showSuggestions"
        id="filter-suggestions"
        class="list-group position-absolute w-100 shadow suggestions"
        role="listbox"
      >
        <li
          v-for="(suggestion, index) of suggestions"
          :key="`${suggestion.kind}:${suggestion.name}`"
          class="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
          :class="{ active: index === highlighted }"
          role="option"
          :aria-selected="index === highlighted"
          @mousedown.prevent="pick(suggestion)"
          @mouseenter="highlighted = index"
        >
          <span>{{ suggestionLabel(suggestion) }}</span>
          <span class="badge" :class="KIND_CLASSES[suggestion.kind]">{{
            KIND_LABELS[suggestion.kind]
          }}</span>
        </li>
      </ul>
    </div>
    <div class="form-text">
      Moves and types must all match; several Pokémon or abilities show any of
      them.
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Species } from "@pkmn/dex";
import type { League } from "@/types/league";
import type { MonFilterOption } from "@/types/monFilterOption";

import { getGeneration } from "@/util/dex";
import {
  type FilterKind,
  type FilterToken,
  KIND_LABELS,
  suggest,
  suggestionIndex,
} from "@/util/monFilter";

const props = defineProps<{
  league: League;
  species: Species[][];
}>();

const emit = defineEmits<{
  (e: "change", filterOptions: MonFilterOption): void;
}>();

const KIND_CLASSES: Record<FilterKind, string> = {
  pokemon: "text-bg-primary",
  type: "text-bg-warning",
  ability: "text-bg-info",
  move: "text-bg-success",
  text: "text-bg-secondary",
};

const searchIndex = computed(() =>
  suggestionIndex(getGeneration(props.league), props.species.flat()),
);

const text = ref("");
const tokens = ref([] as FilterToken[]);
const open = ref(false);
const highlighted = ref(0);

const suggestions = computed(() =>
  suggest(searchIndex.value, text.value, tokens.value),
);
const showSuggestions = computed(
  () => open.value && suggestions.value.length > 0,
);

watch(text, () => (highlighted.value = 0));

const tokenLabel = (token: FilterToken) =>
  token.kind === "text"
    ? `Name: ${token.name}`
    : `${KIND_LABELS[token.kind]}: ${token.name}`;

const suggestionLabel = (token: FilterToken) =>
  token.kind === "text" ? `Name contains “${token.name}”` : token.name;

function changeFilter() {
  emit("change", { tokens: [...tokens.value] });
}

function pick(token: FilterToken) {
  tokens.value.push(token);
  text.value = "";
  changeFilter();
}

function removeToken(position: number) {
  tokens.value.splice(position, 1);
  changeFilter();
}

function removeFilters() {
  text.value = "";
  tokens.value = [];
  changeFilter();
}

function onKeydown(event: KeyboardEvent) {
  const count = suggestions.value.length;
  if (event.key === "ArrowDown" && count) {
    event.preventDefault();
    open.value = true;
    highlighted.value = (highlighted.value + 1) % count;
  } else if (event.key === "ArrowUp" && count) {
    event.preventDefault();
    highlighted.value = (highlighted.value - 1 + count) % count;
  } else if (event.key === "Enter" && showSuggestions.value) {
    event.preventDefault();
    pick(suggestions.value[highlighted.value]);
  } else if (event.key === "Escape") {
    open.value = false;
  } else if (event.key === "Backspace" && !text.value && tokens.value.length) {
    removeToken(tokens.value.length - 1);
  }
}
</script>

<style scoped>
.suggestions {
  z-index: 1000;
  max-height: 22rem;
  overflow-y: auto;
  text-align: left;
}
.token {
  font-size: 0.9rem;
  font-weight: 500;
}
.token .btn-close {
  font-size: 0.6rem;
}
.text-bg-warning .btn-close,
.text-bg-info .btn-close {
  filter: none;
}
</style>
