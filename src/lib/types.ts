export type GameStatus = "lobby" | "round" | "reveal" | "finished";

export interface Game {
  id: string;
  code: string;
  host_user_id: string;
  status: GameStatus;
  current_beer_id: string | null;
  created_at: string;
}

export interface Player {
  id: string;
  game_id: string;
  user_id: string;
  name: string;
  emoji: string;
  created_at: string;
}

export interface Beer {
  id: string;
  game_id: string;
  player_id: string | null;
  name: string;
  brewery: string | null;
  style: string | null;
  abv: number | null;
  barcode: string | null;
  image_url: string | null;
  tasted_at: string | null;
  created_at: string;
}

export type CategoryKey = "taste" | "look" | "smell" | "christmas";

export interface Vote {
  id: string;
  game_id: string;
  beer_id: string;
  player_id: string;
  taste: number;
  look: number;
  smell: number;
  christmas: number;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  key: CategoryKey;
  label: string;
  icon: string;
  color: string;
  labels: [string, string, string, string, string];
}

export const CATEGORIES: Category[] = [
  {
    key: "taste",
    label: "Smak",
    icon: "👅",
    color: "#e63946",
    labels: ["Rett i vasken", "Tja…", "Helt grei", "Digg!", "Himmelsk 😇"],
  },
  {
    key: "look",
    label: "Utseende",
    icon: "👀",
    color: "#ffc93c",
    labels: ["Sølevann", "Blass", "Ser ut som øl", "Pen!", "Instagram-klar ✨"],
  },
  {
    key: "smell",
    label: "Lukt",
    icon: "👃",
    color: "#2ec4a6",
    labels: ["Gammel sokk", "Lite å melde", "Grei", "Deilig!", "Parfyme 🌸"],
  },
  {
    key: "christmas",
    label: "Julefølelse",
    icon: "🎅",
    color: "#4cc9f0",
    labels: ["Påskeøl", "Grå november", "Litt jul", "Snø i lufta", "Selveste nissen 🎄"],
  },
];

export const AVATARS = [
  "🎅", "🤶", "🦌", "⛄", "🎄", "🍺", "🍻", "🧝", "🐻‍❄️", "🐧",
  "🍪", "🎁", "🔔", "⭐", "🥨", "🐷", "🦊", "🐸", "🤠", "👑",
];

export const BEER_STYLES = [
  "Juleøl", "Juleale", "Bayer", "Pils", "Lager", "IPA", "NEIPA", "Pale Ale",
  "Stout", "Porter", "Bokk", "Belgisk", "Sour", "Hveteøl", "Alkoholfri", "Annet",
];
