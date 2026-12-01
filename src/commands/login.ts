import { Hushscript } from "@hushscript/sdk";
import { defineCommand, type Command } from "../args.ts";
import { registerSecret, storePath, type Runtime } from "../context.ts";
import { usageError } from "../errors.ts";
import { saveToken } from "../store.ts";

export const loginCommand = (rt: Runtime): Command =>
  defineCommand({
    name: "login",
    description: "Store a token for later commands (prompts without echo; reads stdin when piped)",
    args: [],
    options: [],
    run: async () => {
      const { deps, out } = rt;
      const supplied = rt.globals().token;
      // A prompt needs a terminal on both ends; a terminal stdin with a piped stderr has no pipe to read either.
      if (supplied === undefined && deps.io.stdinIsTTY && !deps.io.stderrIsTTY) {
        throw usageError(
          "There is no terminal to ask for the token on. Nothing was stored.",
          "Pipe the token on stdin, or run login in a terminal.",
        );
      }
      const typed = supplied ?? (await deps.io.readSecret("Hushscript token: "));
      registerSecret(rt.secrets, typed);
      const token = typed.trim();
      if (token === "") throw usageError("No token was entered.");
      if (supplied !== undefined) {
        out.warning(
          "token_on_command_line",
          "a token on the command line can leak through shell history and the process list. Run `hushscript login` without --token to type it, or pipe it on stdin.",
        );
      }
      // The SDK checks the format without sending anything; its error never carries the token.
      new Hushscript({ token });
      const path = storePath(deps);
      await saveToken(path, token, deps.platform);
      out.document({ stored: true, path }, `Token saved to ${path}`);
    },
  });
