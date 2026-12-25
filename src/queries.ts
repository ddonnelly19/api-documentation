// crawler's `x-graphql-queries`: the query documents a site sent or has in its code, each listed
// in the search beside the OpenAPI operations.

import { esc, escAttr, nextId } from './ui';
import { formatSdl, highlightSdl } from './sdl';
import { addOperation } from './search';
import { querySamples } from './sample';

export function renderQueries(data: unknown): string {
  const list = (Array.isArray(data) ? data : []).filter((q) => q && typeof q === 'object') as Record<string, unknown>[];
  return `<div class="openapi">${list.map((q) => {
    const [type, name, host, query] = ['type', 'name', 'host', 'query'].map((key) => String(q[key] ?? ''));
    const id = nextId('gq');
    addOperation({ id, method: type.toUpperCase(), path: name, hosts: host ? [host] : [], summary: '', status: q.source === 'code' ? 'discovered' : '', words: ['graphql', query], graphql: true });
    return `
      <details class="op" id="${escAttr(id)}">
        <summary><span class="method m-${escAttr(type)}">${esc(type.toUpperCase())}</span> <code class="op-path">${esc(name)}</code> <span class="op-summary">${esc(host)}</span>${q.source === 'code' ? ' <span class="op-status st-discovered" title="Written in the site\'s code; no captured request sent it">in code</span>' : ''}</summary>
        <div class="op-body">${q.file ? `<div class="small muted">Found in ${esc(q.file)}</div>` : ''}<pre class="example sdl">${highlightSdl(formatSdl(query))}</pre>${querySamples(name, query, host)}</div>
      </details>`;
  }).join('')}</div>`;
}
