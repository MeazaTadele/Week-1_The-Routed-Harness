"""Harbor agent for the Routed Harness: Harbor 0.28.0's own Pi agent, plus our plugin.

Why a custom agent: Harbor's built-in Pi agent cannot load a Pi extension of our
own. This class reuses everything from it (install of a pinned Pi version, the
JSON log, the trajectory, the token accounting) and only:
  1. uploads the plugin folder into the task container (/opt/copperline), and
  2. adds `--extension` to Pi's command line:
       config=best -> src/index.ts  (the router; run with -m copperline/route)
       config=A/B  -> src/pacer.ts  (only the pacer, which waits under free-tier
                                     limits; run with -m <A's or B's model>)
Usage (see dev/harbor-run.sh):
  PYTHONPATH=. harbor run -a harbor_agent.copperline_pi:CopperlinePi \
      --ak version=1.8.0 --ak setup=best -m copperline/route ...
"""

from pathlib import Path
from typing import Literal

from pydantic import Field

from harbor.agents.installed.pi import Pi, PiOptions
from harbor.environments.base import BaseEnvironment

REMOTE_PLUGIN_DIR = "/opt/copperline"
ROOT = Path(__file__).resolve().parent.parent
# The files the plugin needs at run time (nothing else from the repo is uploaded).
PLUGIN_FILES = ["src", "engines", "policy.yaml", "models.yaml", "pacing.yaml", "package.json", "node_modules/yaml"]


class CopperlinePiOptions(PiOptions):
    setup: Literal["A", "B", "best", "best-ai"] = Field(default="best", description="Which configuration this run is: A, B, best (the router, engine 1) or best-ai (the router with the AI engine 2). (Named setup because Harbor reserves 'config'.)")


class CopperlinePi(Pi):
    options_model = CopperlinePiOptions
    options: CopperlinePiOptions

    @staticmethod
    def name() -> str:
        return "copperline-pi"

    async def install(self, environment: BaseEnvironment) -> None:
        await super().install(environment)
        await self.exec_as_root(environment, command=f"mkdir -p {REMOTE_PLUGIN_DIR}/node_modules && chmod -R a+rwX {REMOTE_PLUGIN_DIR}")
        for name in PLUGIN_FILES:
            local = ROOT / name
            target = f"{REMOTE_PLUGIN_DIR}/{name}"
            if local.is_dir():
                await environment.upload_dir(local, target)
            else:
                await environment.upload_file(local, target)
        await self.exec_as_root(environment, command=f"chmod -R a+rX {REMOTE_PLUGIN_DIR}")

    def build_cli_flags(self) -> str:
        flags = super().build_cli_flags()
        entry = "index.ts" if self.options.setup in ("best", "best-ai") else "pacer.ts"
        return f"{flags} --extension {REMOTE_PLUGIN_DIR}/src/{entry}".strip()
