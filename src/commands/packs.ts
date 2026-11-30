import { defineCommand, type Command } from "../args.ts";
import { openClient, type Runtime } from "../context.ts";

export const packsCommand = (rt: Runtime): Command =>
  defineCommand({
    name: "packs",
    description: "List the minute packs you can buy",
    args: [],
    options: [],
    run: async () => {
      const api = await openClient(rt);
      const packs = await api.billing.packs();
      const lines = packs.map((pack) => {
        const bonus = pack.bonusMinutes > 0 ? `, +${String(pack.bonusMinutes)} min bonus` : "";
        const locked = pack.available ? "" : " (not available to this account)";
        return `${pack.id}  ${String(pack.minutes)} min  ${pack.price.formatted}${bonus}${locked}`;
      });
      rt.out.document({ packs }, lines.length === 0 ? "No packs." : lines.join("\n"));
    },
  });
