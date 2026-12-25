export type Maker = "Anthropic" | "OpenAI" | "Google";

/**
 * The models a visitor can pick. A fixed list, so one model never shows up under
 * two spellings and nobody can put their own words on the leaderboard.
 */
export const MODELS_BY_MAKER: Record<Maker, string[]> = {
  Anthropic: [
    "Claude Fable 5.2",
    "Claude Fable 5.1",
    "Claude Fable 5",
    "Claude Opus 5.6",
    "Claude Opus 5.5",
    "Claude Opus 5",
    "Claude Opus 4.8",
    "Claude Opus 4.7",
    "Claude Opus 4.6",
    "Claude Opus 4.5",
    "Claude Sonnet 5.6",
    "Claude Sonnet 5.5",
    "Claude Sonnet 5",
    "Claude Sonnet 4.6",
    "Claude Haiku 5.5",
    "Claude Haiku 4.5",
  ],
  OpenAI: ["GPT-6.3 Astra", "GPT-6.2 Sol", "GPT-6 Luna"],
  Google: ["Gemini 4 Argon", "Gemini 3.8 Flash", "Gemini 3.1 Pro"],
};

export const MODELS = Object.values(MODELS_BY_MAKER).flat();

/** Scored like any run, but never ranked. */
export const OTHER_MODEL = "Another model";

/** What an agent can answer when asked which model it is. */
export const NOT_SURE = "Not sure";

export const isModel = (name: string) =>
  name === OTHER_MODEL || MODELS.includes(name);
