import { parseArgs } from "node:util";
import { usageError } from "./errors.ts";

type Values = Partial<Record<string, string | boolean>>;

export interface OptionDef {
  name: string;
  short?: string;
  /** The value's placeholder in the help; an option without one is a flag. */
  arg?: string;
  description: string;
  choices?: readonly string[];
}

export interface ArgDef {
  name: string;
  description: string;
}

export interface Command {
  name: string;
  description: string;
  args: readonly ArgDef[];
  options: readonly OptionDef[];
  run(args: string[], options: Values): Promise<void>;
}

export interface Program {
  name: string;
  description: string;
  version: string;
  /** Accepted anywhere on the line, before or after the command. */
  options: readonly OptionDef[];
  commands: readonly Command[];
}

/** The terminal width of each stream, when it is a terminal; help wraps at it and otherwise at 80 columns. */
export interface Columns {
  stdout?: number | undefined;
  stderr?: number | undefined;
}

export type Parsed =
  | { kind: "version" }
  /** `failed` is a help screen shown because the line was no valid request: a bare program name or `help nope`. */
  | { kind: "help"; text: string; failed: boolean }
  | { kind: "run"; command: Command; args: string[]; options: Values; globals: Values };

const VERSION: OptionDef = {
  name: "version",
  short: "V",
  description: "output the version number",
};
const HELP: OptionDef = { name: "help", short: "h", description: "display help for command" };
const DEFAULT_HELP_WIDTH = 80;
const GAP = 2;

/** Builds a command whose handler gets its arguments and options typed; the parser has checked them against the definition. */
export function defineCommand<A extends string[] = [], O extends object = object>(
  command: Omit<Command, "run" | "args" | "options"> & {
    args: { [K in keyof A]: ArgDef };
    options: readonly (OptionDef & { name: keyof O & string })[];
    run(args: A, options: O): Promise<void>;
  },
): Command {
  return {
    ...command,
    run: (args, options) => command.run(args as A, options as O),
  };
}

const flags = (def: OptionDef): string =>
  `${def.short === undefined ? "" : `-${def.short}, `}--${def.name}${def.arg === undefined ? "" : ` <${def.arg}>`}`;

function optionDescription(def: OptionDef): string {
  const choices = def.choices?.map((choice) => JSON.stringify(choice)).join(", ");
  return choices === undefined ? def.description : `${def.description} (choices: ${choices})`;
}

function editDistance(a: string, b: string): number {
  const columns = b.length + 1;
  const d = Array<number>((a.length + 1) * columns).fill(0);
  const at = (i: number, j: number): number => d[i * columns + j] ?? 0;
  for (let i = 0; i <= a.length; i++) d[i * columns] = i;
  for (let j = 0; j <= b.length; j++) d[j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, at(i - 2, j - 2) + 1);
      }
      d[i * columns + j] = best;
    }
  }
  return at(a.length, b.length);
}

/** "(Did you mean ...?)" for the closest names within three edits, or nothing. */
function suggest(word: string, candidates: readonly string[]): string {
  const longs = word.startsWith("--");
  const strip = (text: string): string => (longs ? text.slice(2) : text);
  let best = 3;
  let similar: string[] = [];
  for (const candidate of new Set(candidates.map(strip))) {
    if (candidate.length <= 1) continue;
    const distance = editDistance(strip(word), candidate);
    const length = Math.max(strip(word).length, candidate.length);
    if ((length - distance) / length <= 0.4 || distance > best) continue;
    if (distance < best) similar = [];
    best = distance;
    similar.push(candidate);
  }
  const names = similar
    .sort((a, b) => a.localeCompare(b))
    .map((name) => (longs ? `--${name}` : name));
  if (names.length === 0) return "";
  return `\n(Did you mean ${names.length > 1 ? "one of " : ""}${names.join(", ")}?)`;
}

function wrap(text: string, width: number): string[] {
  if (width < 40) return [text];
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line === "") line = word;
    else if (line.length + 1 + word.length <= width) line += ` ${word}`;
    else {
      lines.push(line);
      line = word;
    }
  }
  return [...lines, line];
}

interface Section {
  title: string;
  rows: readonly (readonly [term: string, description: string])[];
}

function helpText(
  usage: string,
  description: string,
  sections: readonly Section[],
  helpWidth: number,
): string {
  const width = Math.max(...sections.flatMap((s) => s.rows.map(([term]) => term.length)));
  const indent = " ".repeat(2);
  const lines = [`Usage: ${usage}`, "", ...wrap(description, helpWidth), ""];
  for (const { title, rows } of sections) {
    if (rows.length === 0) continue;
    lines.push(title);
    for (const [term, text] of rows) {
      const [first = "", ...more] = wrap(text, helpWidth - width - GAP - indent.length);
      lines.push(`${indent}${term.padEnd(width)}${" ".repeat(GAP)}${first}`);
      for (const line of more) lines.push(`${indent}${" ".repeat(width + GAP)}${line}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

const optionRows = (defs: readonly OptionDef[]): Section["rows"] =>
  defs.map((def) => [flags(def), optionDescription(def)]);

function programHelp(program: Program, helpWidth: number): string {
  const rows = program.commands.map((command): Section["rows"][number] => [
    commandTerm(command),
    command.description,
  ]);
  return helpText(
    `${program.name} [options] [command]`,
    program.description,
    [
      { title: "Options:", rows: optionRows([VERSION, ...program.options, HELP]) },
      { title: "Commands:", rows: [...rows, ["help [command]", HELP.description]] },
    ],
    helpWidth,
  );
}

function commandHelp(program: Program, command: Command, helpWidth: number): string {
  const args = command.args.map((arg) => `<${arg.name}>`).join(" ");
  return helpText(
    `${program.name} ${command.name} [options]${args === "" ? "" : ` ${args}`}`,
    command.description,
    [
      { title: "Arguments:", rows: command.args.map((arg) => [arg.name, arg.description]) },
      { title: "Options:", rows: optionRows([...command.options, HELP]) },
    ],
    helpWidth,
  );
}

function commandTerm(command: Command): string {
  const args = command.args.map((arg) => `<${arg.name}>`).join(" ");
  return [command.name, command.options.length > 0 ? "[options]" : "", args]
    .filter((part) => part !== "")
    .join(" ");
}

const looksLikeOption = (arg: string): boolean => arg.length > 1 && arg.startsWith("-");

/** Arguments before the first option-like one are operands; that one and everything after it are unknown to the level that split. */
function partition(args: readonly string[]): { operands: string[]; unknown: string[] } {
  const operands: string[] = [];
  const unknown: string[] = [];
  let into = operands;
  for (const [index, arg] of args.entries()) {
    if (arg === "--") {
      if (into === unknown) unknown.push(arg);
      into.push(...args.slice(index + 1));
      break;
    }
    if (looksLikeOption(arg)) into = unknown;
    into.push(arg);
  }
  return { operands, unknown };
}

/**
 * Reads the options in `defs` out of `argv`, in order, and hands back everything else untouched.
 * An option takes the next argument as its value even when that starts with a dash.
 * Like commander, `-h` only counts as the last of its short-flag group (`-hx` is an unknown option),
 * and reading stops at `stopAt` once it is set, so what follows it is never checked.
 */
function scan(
  argv: readonly string[],
  defs: readonly OptionDef[],
  stopAt?: string,
): { values: Values; rest: string[] } {
  const { tokens } = parseArgs({
    args: [...argv],
    options: Object.fromEntries(
      defs.map((def) => [
        def.name,
        {
          type: def.arg === undefined ? "boolean" : "string",
          ...(def.short === undefined ? {} : { short: def.short }),
        },
      ]),
    ),
    strict: false,
    allowPositionals: true,
    tokens: true,
  });
  const values: Values = {};
  const rest: string[] = [];
  let unknownAt = -1;
  for (const [position, token] of tokens.entries()) {
    if (token.kind === "positional") {
      rest.push(token.value);
    } else if (token.kind === "option-terminator") {
      rest.push("--");
    } else {
      const def = defs.find((candidate) => candidate.name === token.name);
      if (
        def === undefined ||
        token.index === unknownAt ||
        (def.name === HELP.name && tokens[position + 1]?.index === token.index) ||
        (def.arg === undefined && token.inlineValue === true)
      ) {
        // An unknown option (or a group of short ones that starts with one), or a flag given a value, stays on the line as typed.
        if (token.index !== unknownAt) rest.push(argv[token.index] ?? "");
        unknownAt = token.index;
      } else if (def.arg === undefined) {
        values[def.name] = true;
        if (def.name === stopAt) break;
      } else if (token.value === undefined) {
        throw usageError(`option '${flags(def)}' argument missing`);
      } else if (def.choices !== undefined && !def.choices.includes(token.value)) {
        throw usageError(
          `option '${flags(def)}' argument '${token.value}' is invalid. Allowed choices are ${def.choices.join(", ")}.`,
        );
      } else {
        values[def.name] = token.value;
      }
    }
  }
  return { values, rest };
}

function unknownOption(flag: string, known: readonly OptionDef[]): never {
  const candidates = known.map((def) => `--${def.name}`);
  throw usageError(
    `unknown option '${flag}'${flag.startsWith("--") ? suggest(flag, candidates) : ""}`,
  );
}

const pick = (values: Values, defs: readonly OptionDef[]): Values =>
  Object.fromEntries(
    Object.entries(values).filter(([name]) => defs.some((def) => def.name === name)),
  );

function parseCommand(
  program: Program,
  command: Command,
  argv: readonly string[],
  helpWidth: (failed: boolean) => number,
): Parsed {
  // The whole line again, now that the command and so the options that take a value are known: a value that
  // starts with a dash belongs to its option and is never read as a global option or the -- terminator.
  const line = scan(argv, [VERSION, ...program.options, ...command.options], VERSION.name);
  if (line.values["version"] === true) return { kind: "version" };
  const globals = pick(line.values, program.options);
  const parts = partition(line.rest);
  const [, ...operands] = parts.operands;
  const { values: own, rest } = scan(parts.unknown, [HELP]);
  const values = { ...pick(line.values, command.options), ...own };
  const more = partition(rest);
  const args = [...operands, ...more.operands, ...more.unknown];
  if (values["help"] === true) {
    return { kind: "help", text: commandHelp(program, command, helpWidth(false)), failed: false };
  }
  const [first] = more.unknown;
  if (first !== undefined) {
    unknownOption(first, [...command.options, HELP, VERSION, ...program.options]);
  }
  const missing = command.args.find((_, index) => args[index] === undefined);
  if (missing !== undefined) throw usageError(`missing required argument '${missing.name}'`);
  if (args.length > command.args.length) {
    const noun = command.args.length === 1 ? "argument" : "arguments";
    throw usageError(
      `too many arguments for '${command.name}'. Expected ${String(command.args.length)} ${noun} but got ${String(args.length)}: ${args.join(", ")}.`,
    );
  }
  return { kind: "run", command, args, options: values, globals };
}

/** Reads a command line (the arguments after the program name); a bad one throws a usage error. */
export function parse(argv: readonly string[], program: Program, columns: Columns = {}): Parsed {
  const helpWidth = (failed: boolean): number =>
    (failed ? columns.stderr : columns.stdout) ?? DEFAULT_HELP_WIDTH;
  const { values: globals, rest } = scan(argv, [VERSION, ...program.options], VERSION.name);
  const { operands, unknown } = partition(rest);
  const [name, ...others] = operands;
  const command = program.commands.find((candidate) => candidate.name === name);
  if (command !== undefined) return parseCommand(program, command, argv, helpWidth);
  if (globals["version"] === true) return { kind: "version" };
  if (name === "help") {
    const topic = program.commands.find((candidate) => candidate.name === others[0]);
    if (topic !== undefined)
      return { kind: "help", text: commandHelp(program, topic, helpWidth(false)), failed: false };
    const failed = others.length > 0;
    return { kind: "help", text: programHelp(program, helpWidth(failed)), failed };
  }
  if (operands.length === 0 && unknown.length === 0) {
    return { kind: "help", text: programHelp(program, helpWidth(true)), failed: true };
  }
  if (unknown.includes("--help") || unknown.includes("-h")) {
    return { kind: "help", text: programHelp(program, helpWidth(false)), failed: false };
  }
  if (name === undefined) {
    return unknownOption(unknown[0] ?? "", [HELP, VERSION, ...program.options]);
  }
  const names = [...program.commands.map((candidate) => candidate.name), "help"];
  throw usageError(`unknown command '${name}'${suggest(name, names)}`);
}
