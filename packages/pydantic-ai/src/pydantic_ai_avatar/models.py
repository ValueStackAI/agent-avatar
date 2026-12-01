from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

AvatarKind = Literal["glass", "liquid", "core", "pod", "mesh", "ghost", "halo", "face", "image"]
AvatarStyle = Literal["live", "sketch", "riso", "hologram", "pixel", "crt", "chrome", "thermal"]
AvatarEyeStyle = Literal["none", "pill", "round", "glint", "arc", "slit", "diamond", "rings"]
AvatarEyeTint = Literal["mono", "color"]
AvatarFaceFill = Literal["open", "globe", "obsidian", "nebula", "mesh", "frost"]
AvatarActivity = Literal[
    "idle",
    "reading",
    "thinking",
    "searching",
    "tools",
    "waiting",
    "done",
    "nudge",
    "error",
    "dormant",
]
AvatarAffect = Literal["happy", "surprised", "confused"]
AvatarPulse = Literal["typing", "token", "tool_hit", "handoff", "hop"]
ToolCategory = Literal["search", "tools", "handoff"]


class AvatarOptions(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    eyes: AvatarEyeStyle = "none"
    eye_tint: AvatarEyeTint = Field(default="mono", alias="eyeTint")
    face_fill: AvatarFaceFill = Field(default="open", alias="faceFill")


class AvatarBehavior(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    nudge_after_ms: int = Field(default=20000, alias="nudgeAfterMs", ge=0)
    dormant_after_ms: int = Field(default=60000, alias="dormantAfterMs", ge=0)
    done_settle_ms: int = Field(default=3000, alias="doneSettleMs", ge=0)
    bubble_interaction: bool = Field(default=True, alias="bubbleInteraction")
    spatial_stage: bool = Field(default=True, alias="spatialStage")


class AvatarImageRegion(BaseModel):
    x: float
    y: float
    w: float
    h: float


class AvatarImageVisor(BaseModel):
    cx: float
    cy: float
    rx: float
    ry: float
    shape: Literal["circle", "ellipse"] = "circle"


class AvatarImagePoint(BaseModel):
    x: float
    y: float


class AvatarImageRig(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    ground_y: float | None = Field(default=None, alias="groundY")
    accent: str | None = None
    visor: AvatarImageVisor | None = None
    holo: AvatarImageRegion | None = None
    tap_point: AvatarImagePoint | None = Field(default=None, alias="tapPoint")


class AvatarDescriptor(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    protocol: Literal["agent-avatar/v1"] = "agent-avatar/v1"
    renderer: Literal["entity-2d"] = "entity-2d"
    kind: AvatarKind = "glass"
    style: AvatarStyle = "live"
    options: AvatarOptions = Field(default_factory=AvatarOptions)
    behavior: AvatarBehavior = Field(default_factory=AvatarBehavior)
    image_url: str | None = Field(default=None, alias="imageUrl")
    image_rig: AvatarImageRig | None = Field(default=None, alias="imageRig")
    fallback_image_url: str | None = Field(default=None, alias="fallbackImageUrl")

    def to_wire(self) -> dict[str, str | dict[str, str | int | float | bool | dict[str, str | float] | None] | None]:
        return self.model_dump(by_alias=True, exclude_none=True)


class AffectPayload(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    mood: AvatarAffect
    intensity: float = Field(default=1.0, ge=0.0, le=1.0)
    ttl_ms: int | None = Field(default=None, alias="ttlMs", ge=100, le=10000)


class ActivityPayload(BaseModel):
    activity: AvatarActivity
    reason: str | None = None


class AttentionPayload(BaseModel):
    target: str | None = None


class PulsePayload(BaseModel):
    kind: AvatarPulse


class ToolHintPayload(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    tool_call_id: str = Field(alias="toolCallId")
    category: ToolCategory


AvatarEventPayload = AffectPayload | ActivityPayload | AttentionPayload | PulsePayload | ToolHintPayload


class AgUiCustomEvent(BaseModel):
    type: Literal["CUSTOM"] = "CUSTOM"
    name: Literal[
        "avatar.affect",
        "avatar.activity",
        "avatar.attention",
        "avatar.pulse",
        "avatar.tool_hint",
    ]
    value: AvatarEventPayload

    def to_wire(self) -> dict[str, str | dict[str, str | int | float | None]]:
        return self.model_dump(by_alias=True, exclude_none=True)
