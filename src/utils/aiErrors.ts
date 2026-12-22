const TECHNICAL = /\b(api|key|gemini|model|json|http|quota|token|schema)\b|VITE_|\b[45]\d\d\b/i;

/**
 * Turns an AI service error into something a person can act on. Key names, model names and status
 * codes never reach the screen (docs/design.md §10).
 */
export function friendlyAiError(message: string): string {
  if (/not configured|missing VITE_|api key not valid|\b40[13]\b/i.test(message)) {
    return "AI isn't available right now. Everything else works as normal.";
  }
  if (/\b(429|503|529)\b|quota|rate.?limit|overload|busy/i.test(message)) {
    return 'AI is busy right now. Try again in a minute.';
  }
  if (/network|failed to fetch|timed? ?out|abort|offline/i.test(message)) {
    return "Couldn't reach the AI. Check your connection and try again.";
  }
  if (!TECHNICAL.test(message)) return message;
  // Keep any sentence that still helps, such as "Showing local estimate instead."
  const useful = message
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => sentence && !TECHNICAL.test(sentence));
  return ["The AI's answer couldn't be used.", ...useful].join(' ');
}
