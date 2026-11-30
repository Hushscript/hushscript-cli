import { defineCommand, type Command } from "../args.ts";
import { storePath, type Runtime } from "../context.ts";
import { removeToken } from "../store.ts";

export const logoutCommand = (rt: Runtime): Command =>
  defineCommand({
    name: "logout",
    description: "Delete the stored token",
    args: [],
    options: [],
    run: async () => {
      const removed = await removeToken(storePath(rt.deps));
      rt.out.document(
        { removed },
        removed ? "Logged out; the stored token was deleted." : "No stored token.",
      );
    },
  });
