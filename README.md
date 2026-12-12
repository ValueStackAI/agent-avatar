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

Open [Avatar Studio](https://valuestackai.github.io/agent-avatar/studio/) or use `http://127.0.0.1:4540/` with the server above.

Gen and eight live designs share 13 behaviours. Choose **Tools** to try cards, steps, window, tray or wrench. Change the face, iris or eyes where available, select a finish and adjust the framing. The chat preview adapts as a reply grows. The Agent events panel accepts an AG-UI stream over GET or runs example turns.

**Upload image** accepts PNG, JPEG, WebP, AVIF and GIF up to 20 MB. The Studio uses a single frame and stores a resized copy and its part map in this browser. The local estimate works best on one character with a transparent background. Drag the selected box, resize its corner or move the pivot. The regions deform one surface. They cannot uncover hidden artwork, and uploads have one Tools motion.

Uploads stay out of the public collection. Other users of the same browser profile and pages on the same origin can access browser storage. Only the optional **Send to Gemini** action sends an image to Google. It uses a key for that request. Keep exported images and project files private if they contain private artwork.

### Use an exported project

Save the JSON from **Export** and supply it to the web package. The project contains the selected motion, framing, appearance and image data or Gen asset URLs. Use a square canvas. Set the frame shape on the chat slot. The player leaves the full animation canvas transparent.

```js
import { createStudioPlayer, studioDuration, studioPose } from '@agent-avatar/web';

const player = await createStudioPlayer(canvas, project);
const start = performance.now();
const duration = studioDuration(project.activity);
let frame;
const draw = now => {
  player.render(((now - start) / 1000) % duration);
  frame = requestAnimationFrame(draw);
};
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  player.render(studioPose(project.activity));
} else {
  draw(start);
}
const dispose = () => {
  cancelAnimationFrame(frame);
  player.destroy();
};
```

Use `fitMotion({ slot, clip, avoid, allowOverflow: true })` with rectangles from `getBoundingClientRect()`. Measure the slot, clipping boundary, message text and controls in the same coordinate system. Recalculate when the layout changes. Leave overflow disabled for a fixed frame. A null result means the slot is obstructed. Otherwise place a pointer-transparent overlay at the returned x and y with the given size. The rise is the available upward travel in pixels. Only animate the most recent agent message.

---

## License

MIT
