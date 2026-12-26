/**
 * Strip XML tags to plain text for official-source conversion. Linear scan, no regex backtracking.
 */
export function xmlToPlainText(xml: string): string {
  let out = '';
  let i = 0;
  while (i < xml.length) {
    const lt = xml.indexOf('<', i);
    if (lt === -1) {
      out += xml.slice(i);
      break;
    }
    out += xml.slice(i, lt);
    const gt = xml.indexOf('>', lt + 1);
    if (gt === -1) break;
    i = gt + 1;
  }
  return decodeBasicEntities(out).replace(/\s+/g, ' ').trim();
}

function decodeBasicEntities(raw: string): string {
  return raw
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&')
    .replaceAll('&#167;', '§');
}

/** First inner text of a simple element, or empty string. */
export function firstTagText(block: string, tag: string): string {
  const open = `<${tag}`;
  const start = block.indexOf(open);
  if (start === -1) return '';
  const openEnd = block.indexOf('>', start);
  if (openEnd === -1) return '';
  const close = block.indexOf(`</${tag}>`, openEnd + 1);
  if (close === -1) return '';
  return xmlToPlainText(block.slice(openEnd + 1, close));
}
