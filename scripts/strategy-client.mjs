import { randomUUID } from "node:crypto";
import { guard, planSchema, validate } from "../src/lib/strategies/spec.ts";
import { instructions } from "../src/lib/strategies/providers.ts";
export async function request(body, path = "") {
  const url = new URL("/api/strategies" + path, process.env.KQ_URL || "https://kanz-quant.vercel.app");
  if (
    !process.env.KQ_TOKEN ||
    !(url.protocol === "https:" || ["localhost", "127.0.0.1"].includes(url.hostname))
  )
    throw Error("Configure KQ_TOKEN and a secure endpoint");
  const res = await fetch(url, {
    redirect: "error",
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + process.env.KQ_TOKEN, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error("Research API " + res.status);
  return res.json();
}
// Local opt-in only. Never send the provider secret to KanzQuant.
if (process.argv[2] === "--openai" || process.argv[2] === "--openai-next") {
  const { jobs, inbox } = await request();
  const next = process.argv[2] === "--openai-next";
  if (next && !inbox) throw Error("No pending objective");
  const prompt = next ? inbox.prompt : process.argv[3],
    session = next ? inbox.session : process.argv[4] || randomUUID();
  guard(prompt);
  if (!process.env.OPENAI_API_KEY) throw Error("Configure a separately billed local OPENAI_API_KEY");

  const prior = jobs.find((j) => j.session === session);
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(45000),
    headers: { Authorization: "Bearer " + process.env.OPENAI_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({
      store: false,
      model: "gpt-4.1-mini",
      max_output_tokens: 256,
      input: instructions(prompt, prior?.plan),
      text: { format: { type: "json_schema", name: "plan", schema: planSchema, strict: true } },
    }),
  });
  if (!res.ok) throw Error("Provider refused request " + res.status);
  const result = await res.json();
  const plan = validate(
    JSON.parse(
      result.output.find((o) => o.type === "message").content.find((c) => c.type === "output_text").text,
    ),
  );
  console.log(await request({ action: "submit", prompt, plan, id: next ? inbox.id : randomUUID(), session }));
}
