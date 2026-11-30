import fc from "fast-check";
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
  it("never throws anything but a usage error, whatever the line", () => {
    fc.assert(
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

  it("hands every operand and option value back unchanged, wherever the options sit", () => {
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
    fc.assert(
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

  it("treats everything after -- as operands", () => {
    fc.assert(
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

  it("rejects a format outside the choices and a missing or extra operand", () => {
    fc.assert(
      fc.property(
        operand.filter((text) => text !== "txt" && text !== "srt"),
        (format) => {
          expect(() => parse(["send", "a", "b", "--format", format], program)).toThrow(
            `option '--format <format>' argument '${format}' is invalid. Allowed choices are txt, srt.`,
          );
        },
      ),
    );
    fc.assert(
      fc.property(fc.array(operand, { maxLength: 1 }), (few) => {
        expect(() => parse(["send", ...few], program)).toThrow(
          /^missing required argument '(file|to)'$/,
        );
      }),
    );
    fc.assert(
      fc.property(fc.array(operand, { minLength: 1, maxLength: 4 }), (extra) => {
        expect(() => parse(["ping", ...extra], program)).toThrow(
          `too many arguments for 'ping'. Expected 0 arguments but got ${String(extra.length)}: ${extra.join(", ")}.`,
        );
      }),
    );
  });
});
