/** Qwen3-TTS model id and speaker list. Pure data, safe to import from client components. */
export const QWEN3_TTS_MODEL = "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice";

/** Speaker list from the model card (Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice) and model.get_supported_speakers(). */
export const QWEN3_SPEAKERS = [
  { id: "Serena", description: "Warm, gentle young female voice", nativeLanguage: "Chinese", presentation: "female" },
  { id: "Vivian", description: "Bright young female voice", nativeLanguage: "Chinese", presentation: "female" },
  { id: "Ryan", description: "Dynamic male voice with rhythm", nativeLanguage: "English", presentation: "male" },
  { id: "Aiden", description: "Sunny American male voice", nativeLanguage: "English", presentation: "male" },
  { id: "Uncle_Fu", description: "Seasoned male voice, mellow timbre", nativeLanguage: "Chinese", presentation: "male" },
  { id: "Dylan", description: "Youthful Beijing male voice", nativeLanguage: "Chinese (Beijing)", presentation: "male" },
  { id: "Eric", description: "Lively Chengdu male voice", nativeLanguage: "Chinese (Sichuan)", presentation: "male" },
  { id: "Ono_Anna", description: "Playful Japanese female voice", nativeLanguage: "Japanese", presentation: "female" },
  { id: "Sohee", description: "Warm Korean female voice", nativeLanguage: "Korean", presentation: "female" },
] as const;
