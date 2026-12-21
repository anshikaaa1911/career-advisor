export type KnowledgeArticle = { id: string; title: string; text: string; keywords: string[] };

export const knowledgeBase: readonly KnowledgeArticle[] = [
  { id: "requests", title: "Requesting assistance", text: "A senior can create a daily, grocery, mobility, non-emergency medical-support, or other assistance request from the dashboard. The request is visible to directly connected helpers who have current approval. One eligible helper can accept it. The helper can start and complete the request, and the senior can cancel it. GROWNET does not provide medical diagnosis.", keywords: ["help", "request", "support", "volunteer", "care", "medical", "grocery"] },
  { id: "approvals", title: "Assistance approvals", text: "Every helper must have senior approval. If the senior has an active family connection, a linked family member must also approve. Approval can be rejected or revoked. Eligibility is checked against current family connections. Mutual connections are context and do not prove identity or guarantee safety.", keywords: ["permission", "approval", "approve", "family", "trusted", "eligible", "safety"] },
  { id: "connections", title: "Connections and mutual visibility", text: "Connection requests are sent to a verified GROWNET account by email and remain pending until accepted. Either member can revoke or block a connection. Each member separately controls whether their identity can appear in mutual-connection results. The mutual count may be visible to directly connected users; a person's details are shown only when both relevant edges allow visibility.", keywords: ["contacts", "mutual", "relationship", "connect", "block", "privacy", "visibility"] },
  { id: "location", title: "Location sharing", text: "Location sharing is off until the user explicitly enables it in the dashboard. The user chooses active connections who may see the latest location. Coordinates are rounded before storage. Turning sharing off removes the stored point. Seniors only see nearby volunteers who are available, currently approved, directly connected, and have shared their location with that senior. Map display and driving-time estimates require configured Google Maps and Routes API keys.", keywords: ["gps", "map", "nearby", "distance", "location", "sharing", "volunteer"] },
  { id: "sos", title: "SOS incidents", text: "A senior can create an in-app SOS incident. Eligible connected family members and volunteers receive persisted GROWNET notifications. One connected responder can claim an open incident; the senior or assigned responder can resolve it. GROWNET does not contact emergency services. In urgent danger or a medical emergency, contact local emergency services directly.", keywords: ["emergency", "sos", "danger", "incident", "urgent", "respond", "responder"] },
  { id: "account", title: "Account and email", text: "New accounts must verify their email before login. Verification links expire after 30 minutes. Password reset links expire after 20 minutes and can be used once. Password reset signs out existing sessions. If an email does not arrive, check spam and request another verification email from the login page.", keywords: ["login", "password", "email", "verify", "reset", "account"] },
];

const stopWords = new Set(["a", "an", "and", "are", "as", "at", "be", "can", "do", "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on", "or", "the", "to", "what", "when", "where", "with", "you", "your"]);
function terms(value: string) { return value.toLowerCase().match(/[a-z0-9]+/g)?.filter((term) => term.length > 1 && !stopWords.has(term)) ?? []; }

export function retrieveKnowledge(query: string, limit = 3) {
  const queryTerms = terms(query);
  if (!queryTerms.length) return [];
  const tokenized = knowledgeBase.map((article) => terms(`${article.title} ${article.text} ${article.keywords.join(" ")}`));
  const documentFrequency = new Map<string, number>();
  for (const document of tokenized) for (const term of new Set(document)) documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
  const scored = knowledgeBase.map((article, index) => {
    const counts = new Map<string, number>();
    for (const term of tokenized[index]) counts.set(term, (counts.get(term) ?? 0) + 1);
    const score = queryTerms.reduce((sum, term) => {
      const frequency = counts.get(term) ?? 0;
      if (!frequency) return sum;
      const idf = Math.log(1 + (knowledgeBase.length - (documentFrequency.get(term) ?? 0) + 0.5) / ((documentFrequency.get(term) ?? 0) + 0.5));
      return sum + idf * (frequency * 2.2) / (frequency + 1.2);
    }, 0);
    return { article, score };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
  return scored.map(({ article, score }) => ({ id: article.id, title: article.title, text: article.text, score }));
}
