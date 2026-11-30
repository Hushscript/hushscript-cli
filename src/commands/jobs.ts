import { defineCommand, type Command } from "../args.ts";
import { openClient, type Runtime } from "../context.ts";
import { formatDate } from "../output.ts";

export const jobsCommand = (rt: Runtime): Command =>
  defineCommand<[], { active?: boolean }>({
    name: "jobs",
    description: "List jobs, newest first",
    args: [],
    options: [{ name: "active", description: "only jobs that have not finished" }],
    run: async (_args, options) => {
      const api = await openClient(rt);
      const jobs = [];
      for await (const job of api.jobs.list({ active: options.active === true })) jobs.push(job);
      const lines = jobs.map((job) => {
        const detail = job.error === null ? "" : `  ${job.error}`;
        return `${job.id}  ${job.state}  ${formatDate(job.createdAt)}  ${job.transcriptId ?? "-"}${detail}`;
      });
      rt.out.document({ jobs }, lines.length === 0 ? "No jobs." : lines.join("\n"));
    },
  });
