# Agent Avatar Protocol (`agent-avatar/v1`)

An open, runtime-agnostic presence and expression profile layered on top of the **AG-UI (Agent-User Interaction)** event protocol.

It separates **semantic agent state** (emitted by any agent runtime such as Pydantic AI, LangGraph, CrewAI, or custom backends) from **visual rendering** (procedural 2D Canvas entities, WebGL, Rive, or 3D avatars).

---

## 1. Avatar Descriptor

A portable JSON object describing an agent's visual identity. It can be stored on an agent configuration record, returned from an API, or embedded as an extension inside an A2A Agent Card.

```json
{
  "protocol": "agent-avatar/v1",
  "renderer": "entity-2d",
  "kind": "ghost",
  "style": "chrome",
  "options": {
    "eyes": "none",
    "eyeTint": "mono",
    "faceFill": "open"
  },
  "fallbackImageUrl": "https://example.com/ghost.png"
}
```

### Standard `kind` values (`entity-2d`)
`glass` | `liquid` | `core` | `pod` | `mesh` | `ghost` | `halo` | `face`

### Standard `style` values (`entity-2d`)
`live` | `sketch` | `riso` | `hologram` | `pixel` | `crt` | `chrome` | `thermal`

---

## 2. Presence Channels

Presence is decomposed into three orthogonal channels so states compose naturally without backend animation timers:

### A. Activity (durable, mutually exclusive)
| Activity | Meaning |
|---|---|
| `idle` | Calm resting state |
| `reading` | Observing user input or reading a message |
| `thinking` | Model reasoning / planning before output |
| `searching` | Querying web, knowledge base, or retrieval tools |
| `tools` | Executing non-search tools / actions |
| `waiting` | Waiting for user reply or approval |
| `done` | Turn completed cleanly (client auto-settles to `idle`) |
| `nudge` | Gentle attention cue after user inactivity |
| `error` | Tool failure or run error |
| `dormant` | Extended inactivity / low-power rest |

### B. Affect (ephemeral overlay, auto-decays)
| Affect | Meaning |
|---|---|
| `happy` | Positive confirmation, celebration, user praise |
| `surprised` | Unexpected finding, sudden breakthrough, jolt |
| `confused` | Ambiguous request, conflicting evidence, clarification needed |

### C. Attention & Pulses (ephemeral micro-interactions)
- **Attention target:** `user` | `composer` | `message` | `tool` | `peer:<agentId>`
- **Pulses:** `typing` | `token` | `tool_hit` | `handoff` | `hop`

---

## 3. AG-UI Event Mapping

Any AG-UI-compliant backend (such as Pydantic AI's `AGUIAdapter`) drives **9 of 12 behaviours with zero backend changes**:

| Standard AG-UI Event | Derived Avatar Action |
|---|---|
| `RUN_STARTED` | `activity = "thinking"` |
| `REASONING_START` / `THINKING_START` | `activity = "thinking"` |
| `TOOL_CALL_START` (tool name matches search/web/rag/query/lookup or hinted `search`) | `activity = "searching"` |
| `TOOL_CALL_START` (all other tools) | `activity = "tools"` |
| `TOOL_CALL_RESULT` / `TOOL_CALL_END` | `pulse("tool_hit")` |
| `TEXT_MESSAGE_CONTENT` | `pulse("token")` |
| `ACTIVITY_SNAPSHOT` / `ACTIVITY_DELTA` | Optional structured progress / subagent `pulse("handoff")` |
| `RUN_FINISHED` | `activity = "done"` → settles to `"idle"` (or `"waiting"` if awaiting user input) |
| `RUN_ERROR` | `activity = "error"` |

### AG-UI `CUSTOM` Extension Events

For expressive cues that runtime lifecycle alone cannot infer, backends emit standard AG-UI `CUSTOM` events:

```json
{
  "type": "CUSTOM",
  "name": "avatar.affect",
  "value": { "mood": "surprised", "intensity": 0.9, "ttlMs": 1400 }
}
```

```json
{
  "type": "CUSTOM",
  "name": "avatar.attention",
  "value": { "target": "composer" }
}
```

```json
{
  "type": "CUSTOM",
  "name": "avatar.activity",
  "value": { "activity": "waiting", "reason": "approval_required" }
}
```

```json
{
  "type": "CUSTOM",
  "name": "avatar.tool_hint",
  "value": { "toolCallId": "call_1", "category": "search" }
}
```

---

## 4. Client Timing & Accessibility Guarantees

1. **Client owns timers:** Backends never send `sleep()` or reset timers. The client handles `done → idle` (~2.2s), `waiting → nudge` (configurable, default 12s), and `nudge → dormant` (default 30s).
2. **Reduced motion:** Renderers MUST honor `prefers-reduced-motion: reduce` by rendering clear static poses without continuous motion.
3. **Off-screen pause:** Renderers MUST pause animation frames when outside the viewport (`IntersectionObserver`).
4. **Graceful choreography degradation:** If the host provides DOM anchors (`composer`, `message`, `tool`), the avatar may lean or nudge toward them; otherwise it renders cleanly in-canvas.
