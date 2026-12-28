# AGENTS.md

- No backward compatibility: delete obsolete paths; no compatibility layers, fallbacks or migrations.
- The simplest implementation that fully meets the current requirement; no speculative abstraction, configuration or indirection.
- Grow in layers on a product that already works end to end.
- Use the dependencies already in the project before writing your own or adding packages; read their docs and types first.
- Decide for the long term; no stopgaps. Never hand-edit generated files; regenerate them.

`bun run check` is the gate. It runs every step from an empty cache and writes `.logs/<step>.log`. A rule that matters is a check in it, not a sentence here. [RFC 0008](docs/rfc/0008-product-led-look.md) sets the look, the plan and how a change is accepted. Component conventions are in `docs/rfc/0002-design-system-v2.md` section 8; design rules prose lives in <https://github.com/qntx/handbook>.
