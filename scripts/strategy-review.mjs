// Trusted operator: reference must attest to verified job-specific research and rights clearance.
import { uuid } from "../src/lib/strategies/store.ts";
import { publishQualified } from "../src/lib/strategies/publication-store.ts";
const [id, flag, record] = process.argv.slice(2);
if (!uuid(id) || flag !== "--rights-and-research-reviewed" || !record?.trim())
  throw Error("Require job ID, explicit review and external rights record reference.");
if (!(await publishQualified(id, record))) throw Error("Does not qualify, duplicate or missing consent.");
console.log("Anonymous historical validation summary released", id);
