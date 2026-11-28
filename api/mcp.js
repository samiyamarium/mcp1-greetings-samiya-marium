import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

function buildServer() {
  const server = new McpServer({
    name: "mcp-engineer-marium",
    version: "1.0.0",
  });

  server.tool(
    "greeting",
    "Returns a friendly greeting. Optionally pass a name.",
    { name: z.string().optional().describe("Name of the person to greet") },
    async ({ name }) => ({
      content: [
        { type: "text", text: `Hello${name ? ", " + name : ""}! Greetings from MCP Engineer Marium.` },
      ],
    })
  );

  server.tool(
    "server_info",
    "Returns information about this MCP server.",
    {},
    async () => ({
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              name: "mcp-engineer-marium",
              version: "1.0.0",
              status: "Active",
              hostedOn: "Vercel",
              time: new Date().toISOString(),
            },
            null,
            2
          ),
        },
      ],
    })
  );

  return server;
}

export default async function handler(req, res) {
  // CORS headers so remote and browser-based checks can reach the endpoint
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version"
  );
  res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method === "GET") {
    // Lets Claude's connection check and browser visits confirm the server is live
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        name: "mcp-engineer-marium",
        version: "1.0.0",
        status: "Active",
        transport: "streamable-http",
        endpoint: "POST /mcp",
      })
    );
    return;
  }

  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Allow", "GET, POST, OPTIONS");
    res.end(
      JSON.stringify({
        jsonrpc: "2.0",
        error: { code: -32000, message: "Method not allowed." },
        id: null,
      })
    );
    return;
  }

  try {
    const server = buildServer();
    // Stateless mode: no session IDs, which suits serverless functions
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      transport.close();
      server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("MCP error:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Internal server error" },
          id: null,
        })
      );
    }
  }
}
