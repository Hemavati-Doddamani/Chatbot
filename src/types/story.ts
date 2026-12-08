export type StoryMode = "menu" | "tell" | "interactive" | "create";

export interface StoryChoice {
  letter: "A" | "B" | "C";
  text: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  mode: StoryMode;
  kind?: "menu" | "genre_picker" | "create_prompt" | "story" | "interactive_scene" | "error";
  genreLabel?: string;
  createdAt: number;
  isStreaming?: boolean;
}

export interface SavedSession {
  id: string;
  title: string;
  mode: StoryMode;
  updatedAt: number;
  messages: ChatMessage[];
}

export type VoiceEngineId = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr" | "browser";

export interface NarratorVoiceOption {
  id: VoiceEngineId;
  label: string;
  tone: string;
  engine: "studio" | "browser";
}

export const NARRATOR_VOICES: NarratorVoiceOption[] = [
  { id: "Kore", label: "Kore", tone: "Warm Literary", engine: "studio" },
  { id: "Puck", label: "Puck", tone: "Lively & Expressive", engine: "studio" },
  { id: "Charon", label: "Charon", tone: "Deep Fireside", engine: "studio" },
  { id: "Fenrir", label: "Fenrir", tone: "Dramatic & Bold", engine: "studio" },
  { id: "Zephyr", label: "Zephyr", tone: "Gentle & Calm", engine: "studio" },
  { id: "browser", label: "Device Voice", tone: "Instant Local", engine: "browser" },
];

export const PLAYBACK_SPEEDS = [0.9, 1.0, 1.15, 1.25] as const;

export const GENRES = [
  { number: 1, name: "Fantasy" },
  { number: 2, name: "Mystery" },
  { number: 3, name: "Romance" },
  { number: 4, name: "Sci-Fi" },
  { number: 5, name: "Horror" },
  { number: 6, name: "Adventure" },
  { number: 7, name: "Thriller" },
  { number: 8, name: "Historical Fiction" },
  { number: 9, name: "Comedy" },
  { number: 10, name: "Fairy Tale" },
  { number: 11, name: "Mythology" },
  { number: 12, name: "Superhero" },
  { number: 13, name: "Cyberpunk" },
  { number: 14, name: "Slice of Life" },
  { number: 15, name: "Fable" },
] as const;

export const STORY_MODES = [
  {
    number: 1,
    mode: "tell" as StoryMode,
    title: "Tell me a story",
    description: "Pick from 15 classic and imaginative genres for a complete short story.",
  },
  {
    number: 2,
    mode: "interactive" as StoryMode,
    title: "Be a part of the story",
    description: "Step inside a suspenseful second-person adventure shaped by your choices.",
  },
  {
    number: 3,
    mode: "create" as StoryMode,
    title: "Create your own story",
    description: "Speak or type any characters, setting, or wild idea and hear it come alive.",
  },
] as const;

export const CREATE_STORY_SPARKS = [
  "A retired lighthouse keeper discovers a message bottled by someone from the future",
  "A street violinist in Prague realizes her melodies briefly pause the rain",
  "Two rival bakers in a floating sky-town must share one oven before the royal festival",
] as const;

export const INITIAL_WELCOME_TEXT = `Welcome to StorySphere, where every voice sparks a new world. Choose how you would like our story to begin:

1. Tell me a story
2. Be a part of the story
3. Create your own story

Pick a mode by clicking, typing, or tapping the microphone to speak your choice.`;

export const MODE_ARTWORK: Record<
  StoryMode,
  { src: string; alt: string; caption: string }
> = {
  menu: {
    src: "/src/assets/images/storysphere_atelier_1796019222189.jpg",
    alt: "Open linen hardcover book beside a studio broadcast microphone on an alabaster desk",
    caption: "Voice & Literary Studio",
  },
  tell: {
    src: "/src/assets/images/storysphere_atelier_1796019222189.jpg",
    alt: "Open hardcover book ready for genre narration beside a studio microphone",
    caption: "15 Curated Genres",
  },
  interactive: {
    src: "/src/assets/images/mode_adventure_compass_1796019222521.jpg",
    alt: "Editorial illustration of an antique brass pocket compass and glowing lantern on a trail map",
    caption: "Interactive Adventure",
  },
  create: {
    src: "/src/assets/images/mode_imagination_quill_1796019222399.jpg",
    alt: "Editorial illustration of a fountain pen sketching constellations and sailboats on archival paper",
    caption: "Custom Story Craft",
  },
};

export const FRONT_SCREEN_ARTWORK = {
  src: "/src/assets/images/storysphere_front_scene_1796037069091.jpg",
  alt: "Hand-painted cliffside library observatory glowing with warm lanterns above a starlit bay and sailing vessel under a crescent moon",
  title: "The Observatory of Spoken Tales",
} as const;

