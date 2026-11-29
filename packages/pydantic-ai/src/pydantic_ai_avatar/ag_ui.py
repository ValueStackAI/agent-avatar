from pydantic_ai_avatar.models import (
    ActivityPayload,
    AffectPayload,
    AgUiCustomEvent,
    AttentionPayload,
    AvatarActivity,
    AvatarAffect,
    AvatarPulse,
    PulsePayload,
    ToolCategory,
    ToolHintPayload,
)


def affect_event(
    mood: AvatarAffect,
    intensity: float = 1.0,
    ttl_ms: int | None = None,
) -> AgUiCustomEvent:
    return AgUiCustomEvent(
        name="avatar.affect",
        value=AffectPayload(mood=mood, intensity=intensity, ttl_ms=ttl_ms),
    )


def activity_event(activity: AvatarActivity, reason: str | None = None) -> AgUiCustomEvent:
    return AgUiCustomEvent(
        name="avatar.activity",
        value=ActivityPayload(activity=activity, reason=reason),
    )


def attention_event(target: str | None) -> AgUiCustomEvent:
    return AgUiCustomEvent(
        name="avatar.attention",
        value=AttentionPayload(target=target),
    )


def pulse_event(kind: AvatarPulse) -> AgUiCustomEvent:
    return AgUiCustomEvent(
        name="avatar.pulse",
        value=PulsePayload(kind=kind),
    )


def tool_hint_event(tool_call_id: str, category: ToolCategory) -> AgUiCustomEvent:
    return AgUiCustomEvent(
        name="avatar.tool_hint",
        value=ToolHintPayload(tool_call_id=tool_call_id, category=category),
    )
