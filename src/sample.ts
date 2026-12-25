// Sample requests and responses: made up from the schema's types, and beside
// them the recorded ones of crawler's `x-crawler-samples`, when the file has any.

import { parse, type OperationDefinitionNode, type SelectionSetNode, type TypeNode } from 'graphql';
import type { RefResolver } from './schema';
import { esc } from './ui';

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});

const FORMATS: Record<string, string> = {
  'date': '2026-01-01', 'date-time': '2026-01-01T00:00:00Z', 'email': 'user@example.com',
  'uuid': '00000000-0000-0000-0000-000000000000', 'uri': 'https://example.com',
};

/** A value of the shape `schema` describes. */
export function sampleOf(schema: unknown, resolve: RefResolver, depth = 0): unknown {
  let s = asObj(schema);
  if (typeof s.$ref === 'string') s = asObj(resolve(s.$ref));
  if (depth > 8) return null;
  if (s.example !== undefined) return s.example;
  if (s.const !== undefined) return s.const;
  if (Array.isArray(s.enum) && s.enum.length) return s.enum[0];
  const variants = (s.oneOf || s.anyOf) as unknown[] | undefined;
  if (Array.isArray(variants) && variants.length) {
    return sampleOf(variants.find((v) => asObj(v).type !== 'null') ?? variants[0], resolve, depth + 1);
  }
  if (Array.isArray(s.allOf)) return Object.assign({}, ...s.allOf.map((v) => asObj(sampleOf(v, resolve, depth + 1))));
  const type = Array.isArray(s.type) ? s.type.find((t) => t !== 'null') : s.type;
  if (type === 'object' || s.properties) {
    const out = Object.fromEntries(Object.entries(asObj(s.properties)).map(([k, v]) => [k, sampleOf(v, resolve, depth + 1)]));
    // A GraphQL request variant is titled with its operation name.
    if ('operationName' in out && 'query' in out && typeof s.title === 'string') out.operationName = s.title;
    return out;
  }
  if (type === 'array') return [sampleOf(s.items, resolve, depth + 1)];
  if (type === 'integer' || type === 'number') return 0;
  if (type === 'boolean') return true;
  if (type === 'string') return FORMATS[String(s.format)] ?? 'string';
  return null;
}

export function sampleBlock(label: string, value: unknown): string {
  return `
    <details class="sample">
      <summary>${esc(label)} <span class="muted small">made-up values</span></summary>
      <pre class="example">${esc(JSON.stringify(value, null, 2))}</pre>
    </details>`;
}

/** Recorded calls, by `host METHOD path` and by `host gql Name`. */
const recorded = new Map<string, Obj>();

export function keepRecorded(data: unknown): void {
  for (const item of Array.isArray(data) ? data : []) {
    const s = asObj(item);
    recorded.set(`${s.host} ${s.method} ${s.path}`, s);
    if (s.graphql) recorded.set(`${s.host} gql ${s.graphql}`, s);
  }
}

/** The recorded request and response of the first host that has them, or nothing. */
export function recordedBlocks(keys: string[]): string {
  const s = keys.map((k) => recorded.get(k)).find(Boolean);
  if (!s) return '';
  const block = (label: string, value: unknown): string => value === undefined ? '' : `
    <details class="sample">
      <summary>${esc(label)} <span class="muted small">real values</span></summary>
      <pre class="example">${esc(typeof value === 'string' ? value : JSON.stringify(value, null, 2))}</pre>
    </details>`;
  const request = asObj(s.request);
  return block('Captured request', request.body === undefined ? request.url : request)
    + block(`Captured response (${s.status})`, s.response);
}

/** Response data samples by GraphQL operation, from the `<Name>Data` schemas of the OpenAPI documents. */
const responses = new Map<string, unknown>();
export const resetSamples = (): void => { responses.clear(); recorded.clear(); };

export function keepDataSchemas(schema: unknown, resolve: RefResolver): void {
  const data = asObj(asObj(asObj(schema).properties).data);
  for (const variant of (data.anyOf || data.oneOf || [data]) as Obj[]) {
    const name = /^(.+)Data$/.exec(String(asObj(variant).title ?? ''))?.[1];
    if (name) responses.set(name, sampleOf(variant, resolve));
  }
}

function variableSample(type: TypeNode): unknown {
  if (type.kind === 'NonNullType') return variableSample(type.type);
  if (type.kind === 'ListType') return [variableSample(type.type)];
  const name = type.name.value;
  if (name === 'Int' || name === 'Float') return 0;
  if (name === 'Boolean') return true;
  if (name === 'String' || name === 'ID') return 'string';
  return {};
}

/** The fields the query selects, with no types to go by. */
function selected(set: SelectionSetNode): Obj {
  const out: Obj = {};
  for (const node of set.selections) {
    if (node.kind === 'Field') out[node.alias?.value ?? node.name.value] = node.selectionSet ? selected(node.selectionSet) : null;
    else if (node.kind === 'InlineFragment') Object.assign(out, selected(node.selectionSet));
  }
  return out;
}

/** Sample request and response of one GraphQL query document. */
export function querySamples(name: string, query: string, host: string): string {
  let operation: OperationDefinitionNode | undefined;
  try {
    operation = parse(query).definitions.find((d): d is OperationDefinitionNode => d.kind === 'OperationDefinition');
  } catch { /* unparseable: no samples */ }
  const real = recordedBlocks([`${host} gql ${name}`]);
  if (!operation) return real;
  const variables = Object.fromEntries((operation.variableDefinitions ?? []).map((v) => [v.variable.name.value, variableSample(v.type)]));
  const request = { ...(operation.name ? { operationName: operation.name.value } : {}), query, variables };
  return sampleBlock('Sample request', request)
    + sampleBlock('Sample response', { data: responses.get(name) ?? selected(operation.selectionSet) })
    + real;
}
