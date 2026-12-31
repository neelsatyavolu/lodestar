import { metadataCorsOptionsRequestHandler } from "mcp-handler";
import { agentOrigin, authServerMetadata, CORS } from "@/lib/oauth/metadata";
import { env } from "@/lib/server/env";

// RFC 8414: where agents find the authorize, token and registration endpoints.
export function GET(req: Request) {
  return Response.json(authServerMetadata(agentOrigin(env().APP_URL, req.headers.get("host"))), { headers: { ...CORS, "cache-control": "public, max-age=3600" } });
}

export const OPTIONS = metadataCorsOptionsRequestHandler();
