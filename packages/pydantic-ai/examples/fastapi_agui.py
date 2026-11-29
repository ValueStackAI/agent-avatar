from ag_ui.core import CustomEvent
from fastapi import FastAPI, Request, Response
from pydantic_ai import Agent, RunContext, ToolReturn
from pydantic_ai.ui.ag_ui import AGUIAdapter

from pydantic_ai_avatar import AvatarDescriptor, affect_event

avatar = AvatarDescriptor(kind="ghost", style="chrome")
agent = Agent("openai:gpt-4o", instructions="You are a helpful assistant.")


@agent.tool
async def web_search(ctx: RunContext[None], query: str) -> ToolReturn:
    findings = f"Found 3 high-signal results for: {query}"
    ev = affect_event("surprised", intensity=0.9).to_wire()
    return ToolReturn(
        return_value=findings,
        metadata=[CustomEvent(name=str(ev["name"]), value=ev["value"])],
    )


app = FastAPI()


@app.get("/api/avatar")
async def get_avatar() -> dict[str, str | dict[str, str] | None]:
    return avatar.to_wire()


@app.post("/api/ag-ui")
async def run_ag_ui(request: Request) -> Response:
    return await AGUIAdapter.dispatch_request(request, agent=agent)
