import { defineCommand, type Command } from "../args.ts";
import { type Runtime } from "../context.ts";
import { checkInputFile, checkOutputPath } from "../files.ts";
import { FORMATS, resolveFormat, type Format } from "../validate.ts";
import { runJob } from "./job.ts";

interface Options {
  format?: Format;
  out?: string;
}

export const resumeCommand = (rt: Runtime): Command =>
  defineCommand<[string, string], Options>({
    name: "resume",
    description: "Finish a transcription that `transcribe` left behind when it was interrupted",
    args: [
      { name: "token", description: "the resume token `transcribe` printed" },
      { name: "file", description: "the same recording" },
    ],
    options: [
      {
        name: "format",
        arg: "format",
        description: "output format (default txt)",
        choices: FORMATS,
      },
      { name: "out", arg: "path", description: "write the transcript to a file instead of stdout" },
    ],
    run: async ([token, file], options) => {
      const format = resolveFormat(rt.globals().json, options.format);
      await checkInputFile(file);
      if (options.out !== undefined) await checkOutputPath(options.out);
      await runJob(rt, {
        file,
        passed: { format: options.format, out: options.out },
        format,
        out: options.out,
        resumeToken: token,
        idempotencyKey: null,
        translateTo: undefined,
        start: (api, hooks) =>
          api.resume(token, file, { signal: hooks.signal, onProgress: hooks.onProgress }),
      });
    },
  });
