/** Optional OpenAI integration is disabled until configured. Never send actor media off-box by default. */
export function isOpenAiEnabled(): boolean {
  return process.env.STUDIO_OPENAI_ENABLED === "true" && Boolean(process.env.OPENAI_API_KEY);
}
