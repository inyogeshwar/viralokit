export interface AIModelInfo {
  id: string;
  name: string;
  description?: string;
  contextLength?: number;
  isFree: boolean;
  supportsVision: boolean;
  supportsText: boolean;
}

export interface ModelsResponse {
  autoModel: string;
  freeTextModels: AIModelInfo[];
  freeVisionModels: AIModelInfo[];
  totalAvailable: number;
  cachedAt: string;
}

const GEMINI_MODELS: AIModelInfo[] = [
  {
    id: "gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen (Fastest Next-Gen — Recommended)",
    description: "Latest Gemini 4 fast multimodal model with 1M context window for hooks, captions & vision.",
    contextLength: 1048576,
    isFree: true,
    supportsVision: true,
    supportsText: true,
  },
  {
    id: "gemini-4-neon",
    name: "Gemini 4 Neon (Fast Agentic Quality)",
    description: "High-speed Gemini 4 variant tuned for rapid responsive automations and copywriting.",
    contextLength: 1048576,
    isFree: true,
    supportsVision: true,
    supportsText: true,
  },
  {
    id: "gemini-4-argon",
    name: "Gemini 4 Argon (Balanced Strategy)",
    description: "Efficient Gemini 4 reasoning model for account audits and content strategy.",
    contextLength: 1048576,
    isFree: true,
    supportsVision: true,
    supportsText: true,
  },
  {
    id: "gemini-4-carbon",
    name: "Gemini 4 Carbon (Deep Reasoning)",
    description: "Frontier Gemini 4 reasoning model for complex analysis.",
    contextLength: 1048576,
    isFree: true,
    supportsVision: true,
    supportsText: true,
  },
  {
    id: "gemini-3.5-flash",
    name: "Gemini 3.5 Flash",
    description: "High-speed multimodal Flash release.",
    contextLength: 1048576,
    isFree: true,
    supportsVision: true,
    supportsText: true,
  },
  {
    id: "gemini-2.5-flash",
    name: "Gemini 2.5 Flash (Stable Free Tier)",
    description: "Widely available Google AI Studio free-tier multimodal model.",
    contextLength: 1048576,
    isFree: true,
    supportsVision: true,
    supportsText: true,
  },
  {
    id: "gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash Lite (High Quota)",
    description: "Ultra-fast high-throughput model ideal for batch captions and comment replies.",
    contextLength: 1048576,
    isFree: true,
    supportsVision: true,
    supportsText: true,
  },
  {
    id: "gemini-flash-latest",
    name: "Gemini Flash Latest (Auto Pointer)",
    description: "Automatically tracks Google's latest active Flash release.",
    contextLength: 1048576,
    isFree: true,
    supportsVision: true,
    supportsText: true,
  },
];

export async function fetchFreeModels(_forceRefresh = false): Promise<ModelsResponse> {
  return {
    autoModel: "gemini-4-hydrogen",
    freeTextModels: GEMINI_MODELS,
    freeVisionModels: GEMINI_MODELS,
    totalAvailable: GEMINI_MODELS.length,
    cachedAt: new Date().toISOString(),
  };
}
