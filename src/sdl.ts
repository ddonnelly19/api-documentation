// Inline GraphQL, a schema or a query: indented by graphql-js and syntax highlighted.

import { parse, print } from 'graphql';
import { esc } from './ui';

/** `sdl` laid out by graphql-js, with its leading comments; text it cannot parse is left as it is. */
export function formatSdl(sdl: string): string {
  const header = /^(?:[ \t]*(?:#[^\n]*)?\n)*/.exec(sdl)![0].trim();
  try {
    const body = print(parse(sdl));
    return header ? `${header}\n\n${body}` : body;
  } catch {
    return sdl;
  }
}

// In this order, so that nothing inside a comment or a string is coloured again.
const TOKEN = /(#[^\n]*)|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*")|([@$]\w+)|\b((?:query|mutation|subscription|fragment)\b(?!\s*:)|(?:schema|type|input|enum|interface|union|scalar|directive|extend|implements|on|repeatable)\b(?!\s*[:(]))|([A-Za-z_]\w*)(?=\s*[:(])|\b([A-Z]\w*)\b|(-?\b\d+(?:\.\d+)?\b)|([{}()[\]!:=|&])/g;
const KINDS = ['comment', 'string', 'directive', 'keyword', 'field', 'type', 'number', 'punct'];

/** The schema as HTML, each token in a `gql-…` span; everything is escaped. */
export function highlightSdl(sdl: string): string {
  let out = '';
  let last = 0;
  for (const match of sdl.matchAll(TOKEN)) {
    const kind = KINDS[match.slice(1).findIndex((group) => group !== undefined)];
    out += `${esc(sdl.slice(last, match.index))}<span class="gql-${kind}">${esc(match[0])}</span>`;
    last = match.index + match[0].length;
  }
  return out + esc(sdl.slice(last));
}
