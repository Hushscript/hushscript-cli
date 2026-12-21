import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { defineCommand, parse, type Program } from "../src/args.ts";
import { CliError } from "../src/errors.ts";

const noop = (): Promise<void> => Promise.resolve();

const program: Program = {
  name: "tool",
  description: "A tool.",
  version: "1.2.3",
  options: [
    { name: "json", description: "print JSON" },
    { name: "token", arg: "token", description: "API token" },
  ],
  commands: [
    defineCommand({
      name: "send",
      description: "Send a file.",
      args: [
        { name: "file", description: "the file" },
        { name: "to", description: "the target" },
      ],
      options: [
        { name: "format", arg: "format", description: "output format", choices: ["txt", "srt"] },
        { name: "out", arg: "path", description: "output path" },
        { name: "yes", description: "confirm" },
      ],
      run: noop,
    }),
    defineCommand({ name: "ping", description: "Ping.", args: [], options: [], run: noop }),
  ],
};

// Anything a shell could pass: plain words, dashes, `=`, empty strings and non-ASCII.
const word = fc.oneof(
  fc.string({ maxLength: 12 }),
  fc.constantFrom(
    "--",
    "-",
    "--json",
    "--token",
    "--format",
    "--out=x",
    "-h",
    "-V",
    "send",
    "ping",
    "help",
  ),
);

// A word that cannot be read as an option or as a command name.
const operand = fc
  .string({ minLength: 1, maxLength: 12 })
  .filter((text) => !text.startsWith("-") && !["send", "ping", "help"].includes(text));

describe("parse", () => {
  it("never throws anything but a usage error, whatever the line", async () => {
    await fc.assert(
      fc.property(fc.array(word, { maxLength: 8 }), (argv) => {
        try {
          const parsed = parse(argv, program);
          expect(["version", "help", "run"]).toContain(parsed.kind);
        } catch (error) {
          expect(error).toBeInstanceOf(CliError);
          expect(error).toMatchObject({ code: "usage_error", exitCode: 2 });
        }
      }),
    );
  });

  it("hands every operand and option value back unchanged, wherever the options sit", async () => {
    const line = fc.record({
      file: operand,
      to: operand,
      out: fc.option(fc.string({ maxLength: 12 }), { nil: undefined }),
      format: fc.option(fc.constantFrom("txt", "srt"), { nil: undefined }),
      yes: fc.boolean(),
      json: fc.boolean(),
      token: fc.option(fc.string({ maxLength: 12 }), { nil: undefined }),
      inline: fc.boolean(),
      front: fc.boolean(),
    });
    await fc.assert(
      fc.property(line, (given) => {
        const value = (name: string, text: string): string[] =>
          given.inline ? [`--${name}=${text}`] : [`--${name}`, text];
        const own = [
          ...(given.out === undefined ? [] : value("out", given.out)),
          ...(given.format === undefined ? [] : value("format", given.format)),
          ...(given.yes ? ["--yes"] : []),
        ];
        const shared = [
          ...(given.json ? ["--json"] : []),
          ...(given.token === undefined ? [] : value("token", given.token)),
        ];
        const argv = given.front
          ? [...shared, "send", given.file, given.to, ...own]
          : ["send", ...own, given.file, ...shared, given.to];
        const parsed = parse(argv, program);
        if (parsed.kind !== "run") throw new Error(`not a run: ${parsed.kind}`);
        expect(parsed.command.name).toBe("send");
        expect(parsed.args).toEqual([given.file, given.to]);
        expect(parsed.options).toEqual({
          ...(given.out === undefined ? {} : { out: given.out }),
          ...(given.format === undefined ? {} : { format: given.format }),
          ...(given.yes ? { yes: true } : {}),
        });
        expect(parsed.globals).toEqual({
          ...(given.json ? { json: true } : {}),
          ...(given.token === undefined ? {} : { token: given.token }),
        });
      }),
    );
  });

  it.each([
    [["send", "--out", "-V", "a", "b"], { out: "-V" }, {}],
    [["send", "--out", "--", "a", "--token", "t", "b"], { out: "--" }, { token: "t" }],
    [["send", "--out", "--token", "a", "--json", "b"], { out: "--token" }, { json: true }],
    [["--token", "-x", "send", "--out", "-h", "a", "b"], { out: "-h" }, { token: "-x" }],
  ])("reads a dash-led value as its option's value: %j", (argv, options, globals) => {
    const parsed = parse(argv, program);
    if (parsed.kind !== "run") throw new Error(`not a run: ${parsed.kind}`);
    expect(parsed.args).toEqual(["a", "b"]);
    expect(parsed.options).toEqual(options);
    expect(parsed.globals).toEqual(globals);
  });

  it("treats everything after -- as operands", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.string({ maxLength: 12 }), { minLength: 2, maxLength: 2 }),
        (rest) => {
          const parsed = parse(["send", "--", ...rest], program);
          if (parsed.kind !== "run") throw new Error(`not a run: ${parsed.kind}`);
          expect(parsed.args).toEqual(rest);
          expect(parsed.options).toEqual({});
        },
      ),
    );
  });

  it("rejects a format outside the choices and a missing or extra operand", async () => {
    await fc.assert(
      fc.property(
        operand.filter((text) => text !== "txt" && text !== "srt"),
        (format) => {
          expect(() => parse(["send", "a", "b", "--format", format], program)).toThrow(
            `option '--format <format>' argument '${format}' is invalid. Allowed choices are txt, srt.`,
          );
        },
      ),
    );
    await fc.assert(
      fc.property(fc.array(operand, { maxLength: 1 }), (few) => {
        expect(() => parse(["send", ...few], program)).toThrow(
          /^missing required argument '(file|to)'$/,
        );
      }),
    );
    await fc.assert(
      fc.property(fc.array(operand, { minLength: 1, maxLength: 4 }), (extra) => {
        expect(() => parse(["ping", ...extra], program)).toThrow(
          `too many arguments for 'ping'. Expected 0 arguments but got ${String(extra.length)}: ${extra.join(", ")}.`,
        );
      }),
    );
  });
});

describe("commander parity", () => {
  const long = "word ".repeat(40).trim();
  const wide: Program = {
    ...program,
    description: long,
    commands: [
      defineCommand({ name: "slow", description: long, args: [], options: [], run: noop }),
    ],
  };
  const helpOf = (argv: string[], columns?: { stdout?: number; stderr?: number }): string => {
    const parsed = parse(argv, wide, columns);
    if (parsed.kind !== "help") throw new Error(`not help: ${parsed.kind}`);
    return parsed.text;
  };
  const widest = (text: string): number => Math.max(...text.split("\n").map((line) => line.length));

  it("wraps help at 80 columns unless the stream reports a width", () => {
    expect(widest(helpOf(["--help"]))).toBeLessThanOrEqual(80);
    expect(widest(helpOf(["--help"]))).toBeGreaterThan(70);
    expect(helpOf(["--help"], {})).toBe(helpOf(["--help"]));
    const narrow = helpOf(["--help"], { stdout: 60 });
    expect(widest(narrow)).toBeLessThanOrEqual(60);
    expect(widest(narrow)).toBeGreaterThan(50);
    expect(widest(helpOf(["--help"], { stdout: 120 }))).toBeGreaterThan(100);
    expect(widest(helpOf(["slow", "--help"], { stdout: 60 }))).toBeLessThanOrEqual(60);
    expect(widest(helpOf(["help", "slow"], { stdout: 60 }))).toBeLessThanOrEqual(60);
  });

  it("wraps the help shown for a bad line at the stderr width", () => {
    expect(widest(helpOf([], { stdout: 120, stderr: 60 }))).toBeLessThanOrEqual(60);
    expect(widest(helpOf(["help", "nope"], { stdout: 120, stderr: 60 }))).toBeLessThanOrEqual(60);
  });

  it.each([
    ["send", "-hx"],
    ["ping", "-hV"],
    ["ping", "-hh"],
    ["ping", "-h=x"],
  ])("rejects %s %s: -h only counts alone", (command, flag) => {
    expect(() => parse([command, flag], program)).toThrow(`unknown option '${flag}'`);
  });

  it.each([["send"], ["ping"]])("still shows the help of %s for -h and --help", (command) => {
    for (const flag of ["-h", "--help"]) {
      expect(parse([command, flag], program)).toMatchObject({ kind: "help", failed: false });
    }
  });

  it("prints the version as soon as --version is read, before later arguments are checked", () => {
    expect(parse(["--version", "--token"], program)).toEqual({ kind: "version" });
    expect(parse(["-V", "--token"], program)).toEqual({ kind: "version" });
    expect(parse(["send", "--version", "--token"], program)).toEqual({ kind: "version" });
    expect(() => parse(["--token", "--version"], program)).not.toThrow();
    expect(() => parse(["--token"], program)).toThrow("option '--token <token>' argument missing");
    expect(() => parse(["-xV"], program)).toThrow("unknown option '-xV'");
  });
});
