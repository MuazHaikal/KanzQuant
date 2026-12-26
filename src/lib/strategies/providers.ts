import { limits, planSchema, validate, type Plan } from "./spec.ts";
export function instructions(prompt: string, prior?: Plan) {
  return [
    "Produce just one strategy parameter object. Never claim performance. Signal momentum ranks positive trailing returns, reversal ranks losses, trend ranks positive distance above the moving average. Weekly = 5, monthly = 21, quarterly = 63 sessions. Default 63-day momentum, 3 positions, monthly. Preserve unchanged parameters on refinement. " +
      limits,
    "Previous rules " + JSON.stringify(prior ?? null),
    "Objective " + prompt,
  ].join("\n");
}
type Session = { prompt: (prompt: string, options: object) => Promise<string>; destroy: () => void };
type LocalAI = { availability: () => Promise<string>; create: (options: object) => Promise<Session> };
function localAI() {
  return (globalThis as typeof globalThis & { LanguageModel?: LocalAI }).LanguageModel;
}
export async function available() {
  return (await localAI()?.availability()) === "available";
}
export async function propose(prompt: string, prior?: Plan) {
  const signal = AbortSignal.timeout(30000);
  const session = await localAI()?.create({ signal });
  if (!session) throw Error("On-device model unavailable.");
  try {
    return validate(
      JSON.parse(
        await session.prompt(instructions(prompt, prior), { responseConstraint: planSchema, signal }),
      ),
    );
  } finally {
    session.destroy();
  }
}
