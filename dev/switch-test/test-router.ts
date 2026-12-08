// A test router (a Pi virtual model) with a fixed plan, to see exactly when a
// change takes effect and what Pi sends:
//   call 1 -> fake-small, effort low
//   call 2 -> fake-small, effort high   (effort change only)
//   call 3 -> fake-big,   effort low    (model change)
// It also prints what it chose, so its log can be compared with the server's.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const PLAN = [
  { id: "fake-small", level: "low" },
  { id: "fake-small", level: "high" },
  { id: "fake-big", level: "low" },
] as const;

export default function (pi: ExtensionAPI) {
  pi.registerVirtualModel({
    provider: "test",
    id: "router",
    name: "Test router",
    thinkingLevels: ["low", "high"],
    route(request, ctx) {
      const done = request.messages.filter((m) => m.role === "toolResult").length;
      const step = PLAN[Math.min(done, PLAN.length - 1)];
      console.error(`router: call ${done + 1} reason=${request.reason} -> ${step.id}:${step.level}`);
      return { model: ctx.modelRegistry.find("fake", step.id)!, thinkingLevel: step.level };
    },
  });
}
