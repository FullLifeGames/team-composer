import type { DexSource } from "@/util/dex";

export type Restriction = "Pentagon" | "Plus" | "Galar" | "Paldea";

export interface League extends DexSource {
  displayName: string;
  restriction?: Restriction;
  requirements: number[];
  language: "en" | "de";
  csvFunc?: () => string;
  csvLink?: string;
  doubles?: boolean;
}
