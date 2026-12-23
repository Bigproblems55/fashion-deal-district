import { convert } from "html-to-text";

/** @param {string} html */
export function eproloDetails(html) {
  const text = convert(html, {
    wordwrap: false,
    selectors: [{ selector: "img", format: "skip" }, { selector: "a", options: { ignoreHref: true } }],
  });
  const entries = [];
  const paragraphs = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(/\u00a0/g, " ").trim();
    if (!line) continue;
    const field = line.match(/^(?:[-•]\s*)?([^:：]{1,60}?)\s*[:：]\s*(.*)$/u);
    if (!field) paragraphs.push(line);
    else if (field[2]) entries.push([field[1].trim(), field[2]]);
  }
  return { description: paragraphs.join("\n"), specifications: Object.fromEntries(entries) };
}
