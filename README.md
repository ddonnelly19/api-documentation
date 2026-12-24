# apis.json viewer

A single HTML page that documents an APIs.json (0.11 to 0.26) with its inline OpenAPI, AsyncAPI, GraphQL and Arazzo. It works from disk and calls no host. See NOTICE for where it comes from and what changed.

```
npm install
npm run build                            # dist/apis-json-viewer.html
npm run bundle -- apis.json out.html     # the viewer with a document inside
npm run typecheck
```
