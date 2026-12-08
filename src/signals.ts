// The clue collector. It watches what Pi does during a task and keeps count of
// the clues the engine and the policy need. It decides nothing itself.
//
// Pi tells us about tools in two events: "started" (has the tool's arguments,
// e.g. the command or file path) and "finished" (has the result and whether it
// was an error). They share a call id, so we pair them up here.

export type Activity = "read" | "edit" | "test" | "command" | "other";

// What the engine and policy can see at one moment. Plain numbers and lists.
export type ClueSnapshot = {
  // Clues that DECIDE a step up (Meaza's table, 8 Dec):
  sameErrorCount: number; // how many times the most repeated error has been seen
  failedFixAttempts: number; // failing test runs that came after an edit, since the tests last passed
  maxEditsToOneFile: number; // edits to the most edited file
  mostEditedFile: string | null;
  // Clues for the step-down rule:
  lastTestRunPassed: boolean | null; // null = no test run yet
  calmCalls: number; // model calls in a row whose tool results had no error
  // Clue for the switch cost (cache reset):
  compactedSinceLastCall: boolean;
  // Clue for the floors:
  touchedPaths: string[]; // files read or edited so far in the task (never shrinks)
  // RECORDED only (do not decide):
  failedCommands: number;
  callsWithoutEdit: number; // "turns without progress"
  modelCalls: number;
  activity: Record<Activity, number>;
  usage: { inputTokens: number; cacheReadTokens: number; cacheWriteTokens: number; outputTokens: number; costUsd: number };
};

// Commands we recognise as test runs. A heuristic: an unusual test runner is missed.
const TEST_COMMAND =
  /\b(pytest|py\.test|tox|nox|nosetests|unittest|jest|vitest|mocha|phpunit|rspec|ctest|(npm|yarn|pnpm)\s+(run\s+)?test|go\s+test|cargo\s+test|mvn\s+test|gradlew?\s+test|make\s+test|dotnet\s+test)\b/;

export function isTestCommand(command: string): boolean {
  return TEST_COMMAND.test(command);
}

// Turn an error message into a short "signature", so the same error with a
// different line number or id still counts as the same error.
// Pi ends a failed command's text with "Command exited with code N"; we take
// the last line before that, plus the exit code.
export function errorSignature(toolName: string, resultText: string): string {
  const lines = resultText.split("\n").map((l) => l.trim()).filter((l) => l !== "");
  let exitCode = "";
  const last = lines[lines.length - 1] ?? "";
  const m = last.match(/^Command exited with code (\d+)$/);
  if (m) {
    exitCode = m[1];
    lines.pop();
  }
  const message = (lines[lines.length - 1] ?? "")
    .toLowerCase()
    .replace(/0x[0-9a-f]+/g, "#")
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .slice(0, 200);
  return `${toolName}|${exitCode}|${message}`;
}

// Words in a shell command that look like file paths ("src/payments/x.py").
function pathsInCommand(command: string): string[] {
  return command.split(/[\s"'`;|&<>()=]+/).filter((w) => w.includes("/"));
}

function normalisePath(p: string): string {
  return p.replaceAll("\\", "/").replace(/^\.\//, "");
}

export class ClueCollector {
  private started = new Map<string, { toolName: string; args: Record<string, unknown> }>();
  private errorCounts = new Map<string, number>();
  private editCounts = new Map<string, number>();
  private touched = new Set<string>();
  private failedFixAttempts = 0;
  private lastTestRunPassed: boolean | null = null;
  private editedSinceLastTest = false;
  private errorInThisCall = false;
  private editInThisCall = false;
  private calmCalls = 0;
  private compactedSinceLastCall = false;
  private failedCommands = 0;
  private callsWithoutEdit = 0;
  private modelCalls = 0;
  private activity: Record<Activity, number> = { read: 0, edit: 0, test: 0, command: 0, other: 0 };
  private usage = { inputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, outputTokens: 0, costUsd: 0 };

  toolStarted(callId: string, toolName: string, args: Record<string, unknown>): void {
    this.started.set(callId, { toolName, args });
  }

  toolFinished(callId: string, toolName: string, resultText: string, isError: boolean): void {
    const args = this.started.get(callId)?.args ?? {};
    this.started.delete(callId);
    const path = typeof args.path === "string" ? normalisePath(args.path) : null;
    const command = typeof args.command === "string" ? args.command : "";

    // Which kind of work was this? (recorded only)
    let kind: Activity = "other";
    if (toolName === "read" || toolName === "grep" || toolName === "find" || toolName === "ls") kind = "read";
    else if (toolName === "edit" || toolName === "write") kind = "edit";
    else if (toolName === "bash") kind = isTestCommand(command) ? "test" : "command";
    this.activity[kind] += 1;

    // Files touched, for the floors. read/edit/write name a file; grep/find/ls
    // name a folder, so we mark it as a folder; a shell command may mention paths.
    if (path && (toolName === "read" || toolName === "edit" || toolName === "write")) this.touched.add(path);
    if (path && (toolName === "grep" || toolName === "find" || toolName === "ls")) this.touched.add(`${path.replace(/\/$/, "")}/`);
    if (toolName === "bash") for (const p of pathsInCommand(command)) this.touched.add(normalisePath(p));

    // Edits: count per file.
    if (kind === "edit" && !isError && path) {
      this.editCounts.set(path, (this.editCounts.get(path) ?? 0) + 1);
      this.editedSinceLastTest = true;
      this.editInThisCall = true;
    }

    // Test runs: a failing run after an edit is one failed fix attempt.
    if (kind === "test") {
      if (isError) {
        if (this.lastTestRunPassed === false && this.editedSinceLastTest) this.failedFixAttempts += 1;
        this.lastTestRunPassed = false;
      } else {
        this.lastTestRunPassed = true;
        this.failedFixAttempts = 0;
      }
      this.editedSinceLastTest = false;
    }

    // Errors: count each kind of error; any error makes this call "not calm".
    if (isError) {
      this.errorInThisCall = true;
      if (toolName === "bash") this.failedCommands += 1;
      const sig = errorSignature(toolName, resultText);
      this.errorCounts.set(sig, (this.errorCounts.get(sig) ?? 0) + 1);
    }
  }

  // Called once after each model call and its tool results.
  modelCallFinished(usage?: Partial<ClueSnapshot["usage"]>): void {
    this.modelCalls += 1;
    this.calmCalls = this.errorInThisCall ? 0 : this.calmCalls + 1;
    this.callsWithoutEdit = this.editInThisCall ? 0 : this.callsWithoutEdit + 1;
    this.errorInThisCall = false;
    this.editInThisCall = false;
    this.compactedSinceLastCall = false;
    if (usage) {
      for (const k of Object.keys(this.usage) as (keyof ClueSnapshot["usage"])[]) this.usage[k] += usage[k] ?? 0;
    }
  }

  // Pi compacted the conversation: the cache is cold for the next call.
  compacted(): void {
    this.compactedSinceLastCall = true;
  }

  // After the tier changes, the step-up clues start again from zero, so the new
  // model gets its own chance (proposed, see DECISIONS.md). Without this, one
  // clue would push cheap -> middle -> strong on two calls in a row.
  tierChanged(): void {
    this.errorCounts.clear();
    this.editCounts.clear();
    this.failedFixAttempts = 0;
    this.calmCalls = 0;
  }

  snapshot(): ClueSnapshot {
    let sameErrorCount = 0;
    for (const n of this.errorCounts.values()) sameErrorCount = Math.max(sameErrorCount, n);
    let maxEditsToOneFile = 0;
    let mostEditedFile: string | null = null;
    for (const [file, n] of this.editCounts) {
      if (n > maxEditsToOneFile) {
        maxEditsToOneFile = n;
        mostEditedFile = file;
      }
    }
    return {
      sameErrorCount,
      failedFixAttempts: this.failedFixAttempts,
      maxEditsToOneFile,
      mostEditedFile,
      lastTestRunPassed: this.lastTestRunPassed,
      calmCalls: this.calmCalls,
      compactedSinceLastCall: this.compactedSinceLastCall,
      touchedPaths: [...this.touched],
      failedCommands: this.failedCommands,
      callsWithoutEdit: this.callsWithoutEdit,
      modelCalls: this.modelCalls,
      activity: { ...this.activity },
      usage: { ...this.usage },
    };
  }
}
