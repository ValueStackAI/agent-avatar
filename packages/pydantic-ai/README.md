# pydantic-ai-avatar

Pydantic v2 models and AG-UI custom event helpers for driving living `<agent-avatar>` components from Pydantic AI agents.

```python
from pydantic_ai_avatar import AvatarDescriptor, affect_event

descriptor = AvatarDescriptor(kind="ghost", style="chrome")
event = affect_event("surprised", intensity=0.9)
```
