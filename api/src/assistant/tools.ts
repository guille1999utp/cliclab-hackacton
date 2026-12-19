import { dynamicTool, type ToolSet } from "ai";
import { HttpError } from "../lib/http-error.js";
import { errorTag } from "../lib/text.js";
import { type AssistantTool, type ToolContext, ToolError } from "./define.js";
import { PeriodError } from "./period.js";
import { readTools } from "./read-tools.js";
import { writeTools } from "./write-tools.js";

const ALL: AssistantTool[] = [...readTools, ...writeTools];

/** Lo que se le puede contar a la persona; el resto se queda en el log. */
function explain(err: unknown, name: string): string {
  if (err instanceof ToolError || err instanceof PeriodError || err instanceof HttpError) return err.message;
  console.error(`[asistente] ${name}: ${errorTag(err)}`);
  return "No se pudo completar. Intenta otra vez.";
}

const failure = (error: string) => ({ error });

/** Las herramientas de este negocio. El negocio sale de la sesión: el modelo no puede pedir otro. */
export function buildTools(ctx: ToolContext) {
  const tools: ToolSet = {};
  for (const def of ALL) {
    tools[def.name] = dynamicTool({
      description: def.write ? `${def.description} (Cambia datos: la persona confirma en una tarjeta.)` : def.description,
      inputSchema: def.input,
      execute: async (raw) => {
        const parsed = def.input.safeParse(raw ?? {});
        if (!parsed.success) return failure(`Datos incompletos: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
        try {
          return JSON.parse(JSON.stringify(await def.run(parsed.data, ctx)));
        } catch (err) {
          return failure(explain(err, def.name));
        }
      },
      toModelOutput: ({ output }) => {
        const out = output as Record<string, unknown>;
        return { type: "json", value: (def.forModel && !("error" in out) && !("nota" in out) ? def.forModel(out) : out) as never };
      },
    });
  }
  // La tarjeta lleva lo que va a pasar de verdad. Si ya se sabe que no se puede, ni se pregunta.
  const approval = Object.fromEntries(
    ALL.filter((t) => t.write).map((t) => [
      t.name,
      async (raw: unknown) => {
        const parsed = t.input.safeParse(raw ?? {});
        if (!parsed.success) return { type: "denied" as const, reason: "Faltan datos para hacerlo." };
        try {
          return { type: "user-approval" as const, reason: (await t.preview!(parsed.data, ctx)).join("\n") };
        } catch (err) {
          return { type: "denied" as const, reason: explain(err, t.name) };
        }
      },
    ]),
  );
  return { tools, approval };
}
