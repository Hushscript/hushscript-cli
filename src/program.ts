import pkg from "../package.json" with { type: "json" };
import { parse, type Program } from "./args.ts";
import { balanceCommand } from "./commands/balance.ts";
import { buyCommand } from "./commands/buy.ts";
import { jobsCommand } from "./commands/jobs.ts";
import { loginCommand } from "./commands/login.ts";
import { logoutCommand } from "./commands/logout.ts";
import { packsCommand } from "./commands/packs.ts";
import { resumeCommand } from "./commands/resume.ts";
import { transcribeCommand } from "./commands/transcribe.ts";
import { transcriptCommand } from "./commands/transcript.ts";
import { transcriptsCommand } from "./commands/transcripts.ts";
import { registerSecret, type Deps, type Globals, type Runtime } from "./context.ts";
import { usageError } from "./errors.ts";
import { Output } from "./output.ts";
import { valueOf } from "./store.ts";

/** The values of `--token` and `--token=...`, so error output can hide them. */
function tokensIn(argv: readonly string[]): string[] {
  const found: string[] = [];
  argv.forEach((arg, index) => {
    if (arg === "--token") {
      const next = argv[index + 1];
      if (next !== undefined) found.push(next);
    } else if (arg.startsWith("--token=")) {
      found.push(arg.slice("--token=".length));
    }
  });
  return found;
}

function buildProgram(rt: Runtime): Program {
  return {
    name: "hushscript",
    description: "Command line client for the Hushscript transcription API.",
    version: pkg.version,
    options: [
      { name: "json", description: "print one JSON document on stdout; stderr as JSON Lines" },
      {
        name: "token",
        arg: "token",
        description: "API token (default: HUSHSCRIPT_TOKEN, then the one from `login`)",
      },
    ],
    commands: [
      loginCommand(rt),
      logoutCommand(rt),
      balanceCommand(rt),
      transcribeCommand(rt),
      resumeCommand(rt),
      transcriptsCommand(rt),
      transcriptCommand(rt),
      jobsCommand(rt),
      packsCommand(rt),
      buyCommand(rt),
    ],
  };
}

/** Runs one invocation (arguments after the program name) and returns the exit code. */
export async function run(argv: readonly string[], deps: Deps): Promise<number> {
  const secrets: string[] = [];
  for (const token of tokensIn(argv)) registerSecret(secrets, token);
  registerSecret(secrets, deps.env["HUSHSCRIPT_TOKEN"] ?? "");
  const out = new Output(deps.io, argv.includes("--json"), secrets);
  let globals: Globals = { json: false, token: undefined };
  const rt: Runtime = { deps, out, secrets, globals: () => globals };
  try {
    const program = buildProgram(rt);
    const parsed = parse(argv, program, {
      stdout: deps.io.stdoutColumns,
      stderr: deps.io.stderrColumns,
    });
    if (parsed.kind === "version") {
      // Under --json the help or version text is printed as a JSON document instead.
      if (out.json) out.document({ version: program.version }, "");
      else deps.io.stdout(`${program.version}\n`);
      return 0;
    }
    if (parsed.kind === "help") {
      if (!parsed.failed) {
        if (out.json) out.document({ help: parsed.text }, "");
        else deps.io.stdout(parsed.text);
        return 0;
      }
      // A bare `hushscript` shows the help on stderr; under --json stderr carries only JSON, so it reports the usage error.
      if (!out.json) {
        deps.io.stderr(parsed.text);
        return 2;
      }
      return out.fail(
        usageError("A command is required.", "Run `hushscript --help` to list them."),
      );
    }
    const { json, token } = parsed.globals;
    globals = {
      json: json === true,
      token: typeof token === "string" ? valueOf(token) : undefined,
    };
    await parsed.command.run(parsed.args, parsed.options);
    return 0;
  } catch (error) {
    return out.fail(error);
  }
}
