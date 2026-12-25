import { usePreferencesStore } from "@/stores/preferences-store";
import type { Language } from "@/types/food";

import { bn } from "./bn";
import { en, type Strings } from "./en";

const STRINGS: Record<Language, Strings> = { en, bn };

/** UI copy in the user's chosen language. Re-renders when the language changes. */
export const useStrings = () => STRINGS[usePreferencesStore((s) => s.language)];

/** The same copy outside React, e.g. in class components. Not reactive. */
export const getStrings = () => STRINGS[usePreferencesStore.getState().language];
