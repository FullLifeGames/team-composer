import type { Species } from "@pkmn/dex";
import translationUrl from "@/assets/pokemonTranslation.json?url";

import { type DexSource, getDex } from "@/util/dex";
import {
  splitGermanCSV,
  type Translation,
  translatePokemon,
} from "@/util/germanNames";

const responseCollection: { [draftMonsUrl: string]: string } = {};

export async function retrieveFile(draftMonsUrl: string) {
  let allText = "";
  if (responseCollection[draftMonsUrl]) {
    allText = responseCollection[draftMonsUrl];
  } else {
    const response = await fetch(draftMonsUrl);
    allText = await response.text();
    responseCollection[draftMonsUrl] = allText;
  }
  return allText;
}

export async function parseFile(draftMonsUrl: string) {
  const allText = await retrieveFile(draftMonsUrl);
  return parseString(allText);
}

export async function parseString(allText: string) {
  const response = await fetch(translationUrl);
  const translation: Translation = await response.json();
  const draftMons = splitGermanCSV(allText);

  const monsList: string[][] = [];
  const errors: string[] = [];
  for (let i = 0; i < draftMons.length; i++) {
    const currentTierList: string[] = [];
    for (let j = 0; j < draftMons[i].length; j++) {
      const pokemon = draftMons[i][j];
      const translatedPokemon = translatePokemon(pokemon, translation);
      if (translatedPokemon === undefined) errors.push(pokemon);
      else currentTierList.push(translatedPokemon);
    }
    monsList.push(currentTierList);
  }
  if (errors.length > 0) {
    throw String(errors);
  }
  return monsList;
}

export async function rawCSVFileToMonsList(csvFile: string) {
  const response = await fetch(csvFile);
  const allText = await response.text();
  return rawCSVToMonsList(allText);
}

export function rawCSVToMonsList(csv: string): string[][] {
  return csv
    .split("\n")
    .map((row) => row.split("\t\t").filter((entry) => entry.trim() !== ""));
}

export function stringsToSpecies(
  source: DexSource,
  monsList: string[][],
): Species[][] {
  const generationDex = getDex(source);
  const speciesList: Species[][] = [];
  for (const monList of monsList) {
    const tempList: Species[] = [];
    for (const mon of monList) tempList.push(generationDex.species.get(mon));

    speciesList.push(tempList);
  }
  return speciesList;
}
