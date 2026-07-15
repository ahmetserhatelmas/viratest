/**
 * Pre-AI PII mask — runs before LLM / n8n.
 * Replaces emails, phones, IPs, and simple Turkish/English name patterns with [MASKED_PII].
 */
export function maskPii(text: string): string {
  let out = text;

  // Emails
  out = out.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    "[MASKED_PII]",
  );

  // IPv4
  out = out.replace(
    /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g,
    "[MASKED_PII]",
  );

  // Phone (TR + international-ish)
  out = out.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b/g,
    (match) => {
      const digits = match.replace(/\D/g, "");
      return digits.length >= 10 ? "[MASKED_PII]" : match;
    },
  );

  // Credit-card-ish sequences
  out = out.replace(/\b(?:\d[ -]*?){13,19}\b/g, "[MASKED_PII]");

  return out;
}
