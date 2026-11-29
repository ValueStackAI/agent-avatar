# Agent Avatar (`agent-avatar`)

Open-source procedural avatars and an **AG-UI / Pydantic AI** presence protocol for AI agents.

Built so any agent backend (Pydantic AI, LangGraph, CrewAI, or custom runtimes) can drive deeply expressive, zero-asset procedural avatars in any frontend (Svelte, React, Vue, or plain HTML) via a single `<agent-avatar>` Web Component.

---

## Packages

| Path | Package | Description |
|---|---|---|
| `packages/web` | `@agent-avatar/web` | Zero-dependency Canvas 2D renderer (8 avatars × 8 visual styles), `<agent-avatar>` Web Component, AG-UI event bridge, and optional DOM choreography. |
| `packages/pydantic-ai` | `pydantic-ai-avatar` | Python 3.12 + Pydantic v2 models (`AvatarDescriptor`, `AgUiCustomEvent`) and AG-UI event helpers for Pydantic AI tools & `AGUIAdapter`. |
| `spec/protocol-v1.md` | `agent-avatar/v1` | Open presence & avatar profile specification layered over AG-UI. |
| `studio/` | Interactive Studio | Local playground + live SSE AG-UI event simulator. |

---

## Included Avatars (`entity-2d`)

1. **`glass`** — Glass ball (refractive optical iris)
2. **`liquid`** — Liquid (subsurface volumetric fluid lens)
3. **`core`** — Core (3D orbital gyroscope rings)
4. **`pod`** — Pod (CNC squircle with recessed OLED display)
5. **`mesh`** — Mesh (3D geodesic wireframe with topological extrusions)
6. **`ghost`** — Ghost (iridescent blown-glass spirit)
7. **`halo`** — Blue orb (3D volumetric cobalt plasma sphere)
8. **`face`** — Colour ring (interwoven coral/magenta/cyan silk bands)

All 8 avatars natively express 12 behaviours: `idle`, `reading`, `thinking`, `searching`, `tools`, `waiting`, `done`, `nudge`, `error`, plus `happy`, `surprised`, and `confused` overlays — with zero external image/video assets, `prefers-reduced-motion` support, and automatic viewport pause.

---

## Quick Start — Frontend (`<agent-avatar>`)

```html
<agent-avatar id="bot" kind="ghost" style-preset="chrome" size="80"></agent-avatar>

<script type="module">
  import { registerAvatarElement } from '@agent-avatar/web';

  registerAvatarElement();
  const bot = document.getElementById('bot');

  // Stream standard AG-UI events straight from Pydantic AI's AGUIAdapter:
  bot.connectAgUi('/api/ag-ui', {
    method: 'POST',
    body: { threadId: 't1', runId: 'r1', messages: [{ role: 'user', content: 'Hello!' }] },
  });
</script>
```

---

## Quick Start — Backend (`pydantic-ai`)

Standard AG-UI lifecycle events from `pydantic_ai.ui.ag_ui.AGUIAdapter` drive 9 of 12 behaviours automatically (`thinking`, `searching`, `tools`, `done`, `error`, `idle`). For expressive overlays (`happy`, `surprised`, `confused`), emit standard AG-UI `CustomEvent`s from any tool:

```python
from ag_ui.core import CustomEvent
from fastapi import FastAPI, Request, Response
from pydantic_ai import Agent, RunContext, ToolReturn
from pydantic_ai.ui.ag_ui import AGUIAdapter

from pydantic_ai_avatar import AvatarDescriptor, affect_event

avatar = AvatarDescriptor(kind="ghost", style="chrome")
agent = Agent("openai:gpt-4o")


@agent.tool
async def web_search(ctx: RunContext[None], query: str) -> ToolReturn:
    ev = affect_event("surprised", intensity=0.9).to_wire()
    return ToolReturn(
        return_value=f"Results for {query}",
        metadata=[CustomEvent(name=str(ev["name"]), value=ev["value"])],
    )


app = FastAPI()


@app.post("/api/ag-ui")
async def run_ag_ui(request: Request) -> Response:
    return await AGUIAdapter.dispatch_request(request, agent=agent)
```

---

## Run the Interactive Studio & AG-UI Simulator

```sh
bun studio/serve.ts
```

Open `http://127.0.0.1:4540/` to test all 8 avatars, 8 styles, 12 behaviours, typing choreography, and live SSE AG-UI event streams.

---

## License

MIT
