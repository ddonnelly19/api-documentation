// Search over the operations of every inline OpenAPI document in the file, so
// that one endpoint can be found across APIs and sites.

import { esc, escAttr } from './ui';

export interface Operation {
  /** The id of the operation's card. */
  id: string;
  method: string;
  path: string;
  hosts: string[];
  summary: string;
  status: string;
  /** Other words to find it by: operationId, GraphQL operation names, the document's title. */
  words: string[];
  /** A GraphQL endpoint, or a query sent to one. */
  graphql?: boolean;
}

export const graphqlBadge = '<span class="gql-badge">GraphQL</span>';

const PAGE = 100;
let operations: Operation[] = [];

export function resetOperations(): void {
  operations = [];
}

export function addOperation(operation: Operation): void {
  operations.push(operation);
}

/** The operations that hold every word of `query` and match the chosen values. */
export function findOperations(list: Operation[], query: string, method = '', host = '', status = '', kind = ''): Operation[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((o) => {
    if ((method && o.method !== method) || (host && !o.hosts.includes(host)) || (status && o.status !== status) || (kind === 'graphql' && !o.graphql)) return false;
    const text = [o.method, o.path, ...o.hosts, o.summary, ...o.words].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

export const searchSection = `
  <section class="doc-section" id="search" hidden>
    <h2>Search operations <span class="count" id="op-count"></span></h2>
    <div class="op-filters">
      <input id="op-query" type="search" placeholder="Path, method, host, name… ( / )" autocomplete="off" aria-label="Search all operations">
      <select id="op-method" aria-label="Method"></select>
      <select id="op-host" aria-label="Host"></select>
      <select id="op-status" aria-label="Status"></select>
      <select id="op-kind" aria-label="Kind"><option value="">All kinds</option><option value="graphql">GraphQL only</option></select>
    </div>
    <div id="op-results"></div>
  </section>`;

/** Fills the search section once the documents are rendered, and so their operations known. */
export function activateSearch(root: HTMLElement): void {
  const section = root.querySelector<HTMLElement>('#search');
  if (!section) return;
  section.hidden = !operations.length;
  const nav = root.querySelector<HTMLElement>('.side-nav [href="#search"]');
  if (nav) nav.hidden = !operations.length;

  const query = section.querySelector<HTMLInputElement>('#op-query')!;
  const [method, host, status] = ['method', 'host', 'status'].map((name) => section.querySelector<HTMLSelectElement>(`#op-${name}`)!);
  const options = (select: HTMLSelectElement, all: string, values: string[]): void => {
    const list = [...new Set(values.filter(Boolean))].sort();
    select.innerHTML = `<option value="">${all}</option>${list.map((v) => `<option value="${escAttr(v)}">${esc(v)}</option>`).join('')}`;
    select.hidden = list.length < 2;
  };
  options(method, 'All methods', operations.map((o) => o.method));
  options(host, 'All hosts', operations.flatMap((o) => o.hosts));
  options(status, 'Any status', operations.map((o) => o.status));
  const kind = section.querySelector<HTMLSelectElement>('#op-kind')!;
  kind.hidden = !operations.some((o) => o.graphql) || operations.every((o) => o.graphql);

  const results = section.querySelector<HTMLElement>('#op-results')!;
  let limit = PAGE;
  const draw = (): void => {
    const asked = Boolean(query.value.trim() || method.value || host.value || status.value || kind.value);
    const found = findOperations(operations, query.value, method.value, host.value, status.value, kind.value);
    section.querySelector('#op-count')!.textContent = asked ? `${found.length} of ${operations.length}` : String(operations.length);
    if (!asked) {
      results.innerHTML = '';
      return;
    }
    results.innerHTML = found.slice(0, limit).map((o) => `
      <button type="button" class="op-hit" data-op="${escAttr(o.id)}">
        <span class="method m-${escAttr(o.method.toLowerCase())}">${esc(o.method)}</span>
        <code>${esc(o.path)}</code>
        ${o.graphql ? graphqlBadge : ''}
        <span class="muted small">${esc(o.hosts.join(', '))}</span>
        ${o.status ? `<span class="op-status st-${escAttr(o.status.replace(/[^a-z]/gi, ''))}">${esc(o.status)}</span>` : ''}
      </button>`).join('')
      + (found.length > limit ? `<button type="button" class="mini-btn" id="op-more">Show ${Math.min(PAGE, found.length - limit)} more</button>` : '')
      || '<div class="muted small">No operation matches.</div>';
  };
  for (const control of [query, method, host, status, kind]) {
    control.addEventListener('input', () => { limit = PAGE; draw(); });
  }
  results.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('#op-more')) {
      limit += PAGE;
      draw();
      return;
    }
    const id = target.closest<HTMLElement>('.op-hit')?.dataset.op;
    const card = id ? document.getElementById(id) : null;
    if (!card) return;
    // Open the operation and every closed part around it.
    for (let node: HTMLElement | null = card; node; node = node.parentElement) {
      if (node instanceof HTMLDetailsElement) node.open = true;
    }
    card.scrollIntoView({ block: 'center' });
    card.querySelector('summary')?.focus({ preventScroll: true });
  });
  // "/" goes to the search box from anywhere on the page.
  document.onkeydown = (e) => {
    if (e.key !== '/' || /^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement).tagName)) return;
    e.preventDefault();
    query.scrollIntoView({ block: 'center' });
    query.focus({ preventScroll: true });
  };
  draw();
}
