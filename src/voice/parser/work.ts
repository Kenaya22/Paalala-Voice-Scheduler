/**
 * A working copy of the sentence. Each extractor `take`s the words it
 * understood, so whatever is left at the end becomes the title.
 */
export class Work {
  s: string;
  constructor(s: string) {
    this.s = ` ${s} `;
  }
  take(re: RegExp): RegExpExecArray | null {
    const r = new RegExp(re.source, re.flags.replace('g', ''));
    const m = r.exec(this.s);
    if (!m) return null;
    this.s = `${this.s.slice(0, m.index)} ${this.s.slice(m.index + m[0].length)}`;
    return m;
  }
  test(re: RegExp): boolean {
    return new RegExp(re.source, re.flags.replace('g', '')).test(this.s);
  }
  get text(): string {
    return this.s.replace(/\s+/g, ' ').trim();
  }
}

export function normalize(input: string): string {
  return input
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/–|—/g, '-')
    .replace(/\b([ap])\.\s?m\.?/g, '$1m')
    .replace(/(\d)\s*n\.?n\.?\b/g, '$1')
    .replace(/[!?;"()]/g, ' ')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/,/g, ' , ')
    .replace(/(\D)\.(\s|$)/g, '$1 ')
    .replace(/\s+/g, ' ')
    .trim();
}
