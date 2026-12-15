/**
 * Hậu xử lý output của LLM trước khi hiển thị / cache.
 * Model đôi khi tự bọc bản dịch trong dấu ngoặc kép hoặc thêm nhãn "Bản dịch:".
 */

const WRAPPING_QUOTES: Array<[string, string]> = [
  ["「", "」"],
  ["『", "』"],
  ["“", "”"],
  ['"', '"'],
  ["'", "'"],
];

const LEADING_LABEL = /^(bản dịch|bản dịch tiếng việt|translation|訳文|翻訳)\s*[:：]\s*/i;

export function cleanModelOutput(text: string): string {
  let output = text.trim();
  if (!output) return "";

  const withoutLabel = output.replace(LEADING_LABEL, "").trim();
  if (withoutLabel) output = withoutLabel;

  for (const [open, close] of WRAPPING_QUOTES) {
    if (output.length > open.length + close.length && output.startsWith(open) && output.endsWith(close)) {
      output = output.slice(open.length, output.length - close.length).trim();
      break;
    }
  }

  return output;
}
