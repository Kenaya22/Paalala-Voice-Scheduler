const LEADING = [
  String.raw`paki-?\s*paalala(?:\s+(?:na|mo|sa\s+akin))?`,
  String.raw`paki-?\s*remind\s+(?:me|ako)(?:\s+(?:to|na))?`,
  String.raw`paalalahanan\s+mo\s+ako(?:\s+(?:na|to|ng|tungkol\s+sa))?`,
  String.raw`ipaalala\s+mo(?:\s+sa\s+akin)?(?:\s+na)?`,
  String.raw`paalala(?:\s+(?:na|sa\s+akin|mo|ko))?`,
  String.raw`remind\s+me(?:\s+(?:to|about|of|na|that))?`,
  String.raw`i-?remind\s+mo\s+ako(?:\s+(?:na|to))?`,
  String.raw`set\s+(?:a\s+)?reminder(?:\s+(?:to|for|na))?`,
  String.raw`(?:add|create|new)\s+(?:a\s+|an\s+)?(?:task|event|reminder|to-?do)(?:\s+(?:to|for|na))?`,
  String.raw`reminder(?:\s+(?:to|for|na))?`,
  String.raw`(?:task|to-?do|todo)\s*:?`,
  String.raw`i-?schedule(?:\s+mo)?`,
  String.raw`schedule(?:\s+(?:a|an|my))?`,
  String.raw`kailangan\s+(?:kong|ko\s+ng|ko)`,
  String.raw`(?:i|i'll|i\s+will|i\s+have\s+to|i\s+need\s+to|i\s+must)`,
  String.raw`gawin(?:\s+(?:ang|ko|na))?`,
  String.raw`(?:may|meron(?:\s+akong)?)\s+(?:ako(?:ng)?\s+)?`,
  String.raw`(?:please|pls|paki)`
];

const EDGE_WORDS = [
  'sa', 'ng', 'nang', 'at', 'on', 'by', 'the', 'para', 'na', 'to', 'for', 'ko', 'mo', 'ako', 'akong',
  'yung', "'yung", 'iyong', 'ang', 'ay', 'and', 'tapos', 'then', 'please', 'pls', 'po', 'naman', 'a', 'an',
  'is', 'at', 'ha', 'okay', 'ok', 'din', 'rin', 'lang', 'mga', 'of', 'from', 'with', 'about', 'tungkol', 'bago',
  'before', 'due', 'until', 'hanggang', 'every', 'tuwing', 'kay', 'this', 'that', 'ito', 'iyan', 'yan', 'iyon'
];
const EDGE_RE = new RegExp(String.raw`^(?:${EDGE_WORDS.join('|')}|[,:\-])\s+|\s+(?:${EDGE_WORDS.join('|')}|[,:\-])$`);

/** Put back the user's own capitals ("ana" → "Ana") from the original sentence. */
export function restoreCase(title: string, original: string): string {
  const map = new Map<string, string>();
  const words = original.split(/[\s,.;:!?()"]+/).filter(Boolean);
  // The first word's capital is only grammar, so it is not kept.
  words.slice(1).forEach((word) => {
    const k = word.toLowerCase();
    if (word !== k && !map.has(k)) map.set(k, word);
  });
  return title
    .split(' ')
    .map((w, i) => {
      const o = map.get(w.toLowerCase());
      if (o) return o;
      return i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w;
    })
    .join(' ');
}

export function cleanTitle(rest: string): string {
  let s = ` ${rest} `.replace(/\s+/g, ' ');
  // drop stray command words anywhere
  s = s.replace(/\b(?:paalala|paalalahanan\s+mo\s+ako|remind\s+me(?:\s+to)?)\b/g, ' ');
  s = s.trim();
  let prev = '';
  while (prev !== s) {
    prev = s;
    s = s.replace(new RegExp(String.raw`^(?:${LEADING.join('|')})\s*:?(?:\s+|$)`), '').trim();
    s = s.replace(EDGE_RE, '').trim();
    s = s.replace(/^[,:\-.\s]+|[,:\-.\s]+$/g, '').trim();
  }
  if (EDGE_WORDS.includes(s)) s = ''; // a lone filler word ("this", "ito") is not a title
  s = s.replace(/\s+,/g, ',').replace(/,(\S)/g, ', $1').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1);
}
