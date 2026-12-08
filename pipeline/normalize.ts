import { cleanTerm } from '../shared/text.ts';

export { cleanTerm, isKana, toHiragana } from '../shared/text.ts';

/** The key a (spelling, reading) pair is indexed under. */
export function pairKey(term: string, reading: string): string {
  return `${term}\t${reading}`;
}

const MAX_VARIANTS = 32;

/**
 * Expand a textbook-style pattern into the concrete strings it stands for.
 *
 *   "友達/友だち"      -> 友達, 友だち           (alternatives)
 *   "まい(ねん/とし)"  -> まいねん, まいとし      (alternatives inside a word)
 *   "じ(ゅ)っぷん"     -> じっぷん, じゅっぷん    (optional part)
 *   "きれい(な)"       -> きれい, きれいな
 *
 * The input is cleaned first, so full-width brackets and slashes work too.
 */
export function expandVariants(pattern: string): string[] {
  const out = new Set<string>();
  for (const alternative of splitTopLevel(cleanTerm(pattern))) {
    for (const variant of expandGroups(alternative)) {
      if (variant) out.add(variant);
      if (out.size >= MAX_VARIANTS) return [...out];
    }
  }
  return [...out];
}

/** Split on "/" that is not inside brackets. */
function splitTopLevel(s: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === '/' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

function expandGroups(s: string): string[] {
  const open = s.indexOf('(');
  if (open === -1) return [s.replace(/\)/g, '')];
  const close = s.indexOf(')', open);
  if (close === -1) return [s.replace(/\(/g, '')];
  const head = s.slice(0, open);
  const options = s.slice(open + 1, close).split('/');
  // A single option is optional text; several are alternatives.
  const choices = options.length === 1 ? ['', options[0]!] : options;
  const tails = expandGroups(s.slice(close + 1));
  const out: string[] = [];
  for (const choice of choices) {
    for (const tail of tails) {
      out.push(head + choice + tail);
      if (out.length >= MAX_VARIANTS) return out;
    }
  }
  return out;
}
