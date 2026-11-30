import { defineCommand, type Command } from "../args.ts";
import { openClient, type Runtime } from "../context.ts";
import { usageError } from "../errors.ts";
import { renderTranscript } from "../output.ts";
import { FORMATS, parseId, parseLang, resolveFormat, type Format } from "../validate.ts";

export const transcriptCommand = (rt: Runtime): Command =>
  defineCommand<[string], { format?: Format; lang?: string }>({
    name: "transcript",
    description: "Print one finished transcript",
    args: [{ name: "id", description: "transcript id" }],
    options: [
      {
        name: "format",
        arg: "format",
        description: "output format (default txt)",
        choices: FORMATS,
      },
      {
        name: "lang",
        arg: "code",
        description: 'a translation language code, or "cleaned" for the cleaned body',
      },
    ],
    run: async ([idArgument], options) => {
      const id = parseId(idArgument, "The transcript id");
      const format = resolveFormat(rt.globals().json, options.format);
      const lang = options.lang === undefined ? undefined : parseLang(options.lang);
      if (lang !== undefined && format === "json") {
        throw usageError("--lang does not apply to JSON output, which holds every language.");
      }
      const api = await openClient(rt);
      const transcript = await api.transcripts.get(id);
      if (lang !== undefined && lang !== "original") {
        const known =
          lang === "cleaned" ? transcript.cleaned !== null : transcript.languages.includes(lang);
        if (!known) {
          const available = [
            ...transcript.languages,
            ...(transcript.cleaned === null ? [] : ["cleaned"]),
          ];
          throw usageError(
            `This transcript has no "${lang}" version.`,
            available.length === 0
              ? "It has only the original."
              : `Available: ${available.join(", ")}.`,
          );
        }
      }
      rt.out.content(renderTranscript(transcript, format, lang));
    },
  });
