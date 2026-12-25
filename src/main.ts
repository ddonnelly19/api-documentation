// API Documentation — standalone documentation for any APIs.json.
//
// The document comes from the inline <script id="apis-json-data"> (a bundled
// page), or from a file the reader drops on the page. Nothing is fetched.

import './style.css';
import { parse as parseYAML } from 'yaml';
import { normalize, type ApisDoc } from './model';
import { renderDocument, activateDocument } from './render';
import { getPayload } from './properties';
import { esc, escAttr, downloadBlob } from './ui';

let current: ApisDoc | null = null;

const app = document.getElementById('app')!;

function shell(): void {
  app.innerHTML = `
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark">{&hairsp;}</span>
        <strong>API Documentation</strong>
        <span class="tag">offline docs for an APIs.json</span>
      </div>
      <nav>
        <button class="ghost-btn" id="btn-open" title="Load a different APIs.json">Open…</button>
      </nav>
    </header>
    <div id="view"></div>`;

  document.getElementById('btn-open')!.addEventListener('click', () => {
    landing();
  });

  // Toolbar buttons inside rendered artifacts (download / copy inline payloads).
  app.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-payload]');
    if (!btn) return;
    const payload = getPayload(Number(btn.dataset.payload));
    const text = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
    if (btn.dataset.act === 'copy') {
      navigator.clipboard?.writeText(text);
      flash(btn, 'Copied');
    } else {
      downloadBlob(typeof payload === 'string' ? 'schema.graphql' : 'artifact.json', typeof payload === 'string' ? 'text/plain' : 'application/json', text);
    }
  });
}

function flash(btn: HTMLButtonElement, label: string): void {
  const old = btn.textContent;
  btn.textContent = label;
  setTimeout(() => { btn.textContent = old; }, 1200);
}

function view(): HTMLElement {
  return document.getElementById('view')!;
}

function parseDocument(text: string): unknown {
  const t = text.trim();
  if (t.startsWith('{') || t.startsWith('[')) return JSON.parse(t);
  return parseYAML(t);
}

// A bundled page is often handed on by itself, or renamed. The documents its
// embedded APIs.json names beside it (apis.json, index.html) are then not
// there, and the page already is both, so it offers no link to them.
function dropBesideLinks(doc: ApisDoc): void {
  const beside = (url: string): boolean => !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url);
  if (doc.url && beside(doc.url)) doc.url = '';
  doc.common = doc.common.filter((p) => !(p.type === 'Documentation' && p.url && beside(p.url) && /\.html?$/i.test(p.url)));
}

function show(raw: unknown, embedded = false): void {
  try {
    current = normalize(raw);
    if (embedded) dropBesideLinks(current);
  } catch (err) {
    landing(String(err instanceof Error ? err.message : err));
    return;
  }
  document.title = `${current.name} — API Documentation`;
  view().innerHTML = renderDocument(current);
  activateDocument(view());

  document.getElementById('raw-download')?.addEventListener('click', () => {
    downloadBlob('apis.json', 'application/json', JSON.stringify(current!.raw, null, 2));
  });
  document.getElementById('raw-copy')?.addEventListener('click', (e) => {
    navigator.clipboard?.writeText(JSON.stringify(current!.raw, null, 2));
    flash(e.currentTarget as HTMLButtonElement, 'Copied');
  });

  if (location.hash) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
}

function landing(error?: string): void {
  current = null;
  document.title = 'API Documentation — APIs.json';
  view().innerHTML = `
    <div class="landing">
      <div class="hero">
        <h1>Documentation for your <span class="accent">APIs.json</span></h1>
        <p>Every API in the file, with its embedded OpenAPI, AsyncAPI and GraphQL.</p>
      </div>
      ${error ? `<div class="error-note">${esc(error)}</div>` : ''}
      <div class="drop" id="drop">
        <p><strong>Drop an apis.json here</strong> or</p>
        <div class="drop-actions">
          <label class="mini-btn file-btn">Choose a file<input type="file" id="file-input" accept=".json,.yaml,.yml,application/json" hidden></label>
        </div>
        <p class="small muted">JSON or YAML. Nothing leaves your browser.</p>
      </div>
    </div>`;

  const open = async (file: File): Promise<void> => {
    try {
      show(parseDocument(await file.text()));
    } catch (err) {
      landing(`Could not read ${file.name}: ${err instanceof Error ? err.message : err}`);
    }
  };
  const drop = document.getElementById('drop')!;
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    const file = e.dataTransfer?.files?.[0];
    if (file) void open(file);
  });
  document.getElementById('file-input')!.addEventListener('change', (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (file) void open(file);
  });
}

function boot(): void {
  shell();
  const inline = document.getElementById('apis-json-data')?.textContent?.trim();
  if (inline) show(JSON.parse(inline), true);
  else landing();
}

boot();
