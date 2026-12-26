import { resourceMetadata } from "@/lib/strategies/mcp-auth";
export function GET() { return Response.json(resourceMetadata()); }
