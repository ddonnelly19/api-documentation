// Inline AsyncAPI 3.x: servers, then each channel with its messages and the
// operations that send or receive them.

import { esc, rich } from './ui';
import { renderSchema, makeResolver, type RefResolver } from './schema';

type Obj = Record<string, unknown>;

function asObj(v: unknown): Obj {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {};
}

function deref(v: unknown, resolve: RefResolver): Obj {
  let o = asObj(v);
  for (let hops = 0; typeof o.$ref === 'string' && hops < 10; hops++) o = asObj(resolve(o.$ref));
  return o;
}

export function renderAsyncAPI(data: unknown): string {
  const doc = asObj(data);
  const resolve = makeResolver(doc);
  const info = asObj(doc.info);
  const servers = Object.values(asObj(doc.servers)).map((s) => deref(s, resolve));
  const operations = Object.entries(asObj(doc.operations)).map(([id, o]) => ({ id, op: asObj(o) }));

  const channels = Object.entries(asObj(doc.channels)).map(([id, raw]) => {
    const channel = deref(raw, resolve);
    const actions = operations
      .filter(({ op }) => String(asObj(op.channel).$ref || '').endsWith(`/${id.replace(/~/g, '~0').replace(/\//g, '~1')}`))
      .map(({ id: opId, op }) => `<div class="small"><span class="method">${esc(String(op.action || '').toUpperCase())}</span> <code>${esc(opId)}</code> ${esc(op.summary || '')}</div>`)
      .join('');
    const messages = Object.entries(asObj(channel.messages)).map(([name, m]) => {
      const message = deref(m, resolve);
      return `<div class="content-type"><code>${esc(name)}</code></div>${message.payload ? renderSchema(message.payload, resolve) : ''}`;
    }).join('');
    return `
      <details class="op">
        <summary><code class="op-path">${esc(channel.address || id)}</code> <span class="op-summary">${esc(channel.title || channel.summary || '')}</span></summary>
        <div class="op-body">${actions}${messages}</div>
      </details>`;
  });

  return `
    <div class="openapi">
      <div class="oas-info">
        ${info.title ? `<h4>${esc(info.title)}</h4>` : ''}
        <div class="chips">${doc.asyncapi ? `<span class="chip"><span class="chip-k">AsyncAPI</span>${esc(doc.asyncapi)}</span>` : ''}</div>
        ${info.description ? `<div class="oas-desc">${rich(info.description)}</div>` : ''}
      </div>
      ${servers.length ? `<div class="oas-block"><h5>Servers</h5>${servers.map((s) => `<div class="server"><code>${esc(`${s.protocol ?? ''}://${s.host ?? ''}${s.pathname ?? ''}`)}</code></div>`).join('')}</div>` : ''}
      <div class="oas-block">
        <h5>Channels <span class="count">${channels.length}</span></h5>
        ${channels.join('') || '<div class="muted small">No channels documented.</div>'}
      </div>
    </div>`;
}
