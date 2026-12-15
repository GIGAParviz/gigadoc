# Interactive architecture

Use this path when asked for a graphical, interactive, or live architecture diagram. Pick the scope the user wants to understand, such as system context, one subsystem, or the path from an entry point to storage. A system overview and a separate zoomed-in diagram can be clearer than a single crowded graph.

1. Inspect applicable repository instructions, the current checkout, architecture docs, manifests, entry points and source around the key boundaries. Trace meaningful calls, dependencies, data movement and asynchronous work. Verify each confirmed component and each confirmed arrow in source or configuration. Capture paths relative to the project root, with line numbers when useful. Show the recorded checkout or note when evidence includes a working tree. Keep secrets, local absolute paths and source excerpts out of shareable diagrams.
2. Author a version 1 model using the contract below. Order groups in the reader's main flow and order components within their groups. Give relationships directional labels that explain what moves or who calls whom. Distinguish confirmed, inferred and proposed architecture. Label speculative behavior where the reader encounters it.
3. Run the renderer and give the user the interactive HTML from their requested output location. Click a representative component and connection, check the evidence, and check overview legibility in a browser when available. In live mode, start the local viewer when the user asks to view it live and can access it in that environment. Share its URL and the portable HTML, and state when the live session is unavailable.
4. When revising a live view, update the same validated JSON model. Reinspect any changed repository evidence before editing the graph. The open page loads changes to that model. Source parsing and semantic updates happen in the authoring step.

## Stable renderer interface

Use Node.js and the copy of the [renderer](../scripts/architecture.mjs) next to this skill. Its input is plain JSON, with separate offline and local-live commands. A future plugin can call these commands using the same model.

```text
node "<skill-path>/scripts/architecture.mjs" render "<model.json>" "<diagram.html>"
node "<skill-path>/scripts/architecture.mjs" serve "<model.json>"
```

The HTML embeds its model and can open offline. Choose a fresh output path for each HTML revision. The local server prints a loopback URL, exposes the diagram and its model, and rereads the model for as long as it runs. Stop it when the live review ends. Use the standalone HTML if localhost preview is unavailable.

## Model version 1

```json
{
  "schemaVersion": 1,
  "title": "Document service",
  "summary": "Read path from client to storage.",
  "revision": "working tree",
  "groups": [
    {"id": "client", "title": "Client"},
    {"id": "service", "title": "Service"}
  ],
  "components": [
    {"id": "ui", "group": "client", "title": "Browser", "summary": "Shows a document.", "status": "confirmed", "evidence": [{"path": "web/document.js", "line": 14}]},
    {"id": "api", "group": "service", "title": "Document API", "status": "confirmed", "evidence": [{"path": "app/routes.py", "line": 20}]}
  ],
  "connections": [
    {"from": "ui", "to": "api", "label": "Requests document", "status": "confirmed", "evidence": [{"path": "web/document.js", "line": 14, "note": "Calls the read endpoint."}]}
  ]
}
```

Use lower-case IDs with digits or hyphens, declared group/component IDs, and `confirmed`, `inferred`, or `proposed` status. Confirmed items require at least one evidence path. Use `summary`, `revision`, and evidence `line` and `note` only where useful. Provide a short explanation for uncertainty. Keep the graph within one readable scope. The renderer's validation checks shape, evidence references and endpoints. The author verifies factual claims against the repository.

The approach takes inspiration from [Archify](https://github.com/tt-a1i/archify). For requests specifically asking for Archify's advanced layouts or walkthroughs, load the separate Archify skill if available and follow its delivery path.
