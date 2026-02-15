const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { SSEServerTransport } = require("@modelcontextprotocol/sdk/server/sse.js");
const { z } = require("zod");
const http = require("http");
const tools = require("./tools");

// Define schemas
const ListToolsRequestSchema = z.object({
  method: z.literal("tools/list"),
});

const CallToolRequestSchema = z.object({
  method: z.literal("tools/call"),
  params: z.object({
    name: z.string(),
    arguments: z.record(z.any()).optional(),
  }),
});

// Function to create and configure a new server instance
function createServer() {
  const server = new Server(
    {
      name: "bastion-mcp",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    console.error("Handling tools/list request");
    return {
      tools: [
        {
          name: "get_tables",
          description: "Get list of database tables",
          inputSchema: {
            type: "object",
            properties: {},
          },
        },
        {
          name: "get_columns",
          description: "Get columns for a specific table",
          inputSchema: {
            type: "object",
            properties: {
              table: { type: "string", description: "Table name" },
            },
            required: ["table"],
          },
        },
        {
          name: "get_relationships",
          description: "Get table relationships",
          inputSchema: {
            type: "object",
            properties: {},
          },
        },
        {
          name: "get_column_stats",
          description: "Get statistics for a specific column",
          inputSchema: {
            type: "object",
            properties: {
              table: { type: "string", description: "Table name" },
              column: { type: "string", description: "Column name" },
            },
            required: ["table", "column"],
          },
        },
        {
          name: "get_schema_snapshot",
          description: "Get complete schema snapshot",
          inputSchema: {
            type: "object",
            properties: {},
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    console.error(`Handling tools/call request for: ${request.params.name}`);
    const { name, arguments: args } = request.params;
    
    let result;
    switch (name) {
      case "get_tables":
        result = await tools.getTables();
        break;
      case "get_columns":
        result = await tools.getColumns(args);
        break;
      case "get_relationships":
        result = await tools.getRelationships();
        break;
      case "get_column_stats":
        result = await tools.getColumnStats(args);
        break;
      case "get_schema_snapshot":
        result = await tools.getSchemaSnapshot();
        break;
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
    
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  });

  return server;
}

// Handle direct HTTP JSON-RPC style requests (for compatibility)
async function handleDirectRequest(req, res) {
  let body = '';
  req.on('data', chunk => {
    body += chunk.toString();
  });
  
  req.on('end', async () => {
    console.error('Received direct request:', body);
    
    try {
      const request = JSON.parse(body);
      console.error('Parsed request:', request);
      
      // Handle initialize
      if (request.method === 'initialize') {
        const response = {
          jsonrpc: "2.0",
          id: request.id,
          result: {
            protocolVersion: "2025-11-25",
            capabilities: {
              tools: {},
            },
            serverInfo: {
              name: "bastion-mcp",
              version: "1.0.0",
            },
          },
        };
        
        console.error('Sending initialize response:', response);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(response));
        return;
      }
      
      // Handle tools/list
      if (request.method === 'tools/list') {
        const response = {
          jsonrpc: "2.0",
          id: request.id,
          result: {
            tools: [
              {
                name: "get_tables",
                description: "Get list of database tables",
                inputSchema: {
                  type: "object",
                  properties: {},
                },
              },
              {
                name: "get_columns",
                description: "Get columns for a specific table",
                inputSchema: {
                  type: "object",
                  properties: {
                    table: { type: "string", description: "Table name" },
                  },
                  required: ["table"],
                },
              },
              {
                name: "get_relationships",
                description: "Get table relationships",
                inputSchema: {
                  type: "object",
                  properties: {},
                },
              },
              {
                name: "get_column_stats",
                description: "Get statistics for a specific column",
                inputSchema: {
                  type: "object",
                  properties: {
                    table: { type: "string", description: "Table name" },
                    column: { type: "string", description: "Column name" },
                  },
                  required: ["table", "column"],
                },
              },
              {
                name: "get_schema_snapshot",
                description: "Get complete schema snapshot",
                inputSchema: {
                  type: "object",
                  properties: {},
                },
              },
            ],
          },
        };
        
        console.error('Sending tools/list response');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(response));
        return;
      }
      
      // Handle tools/call
      if (request.method === 'tools/call') {
        const { name, arguments: args } = request.params;
        console.error(`Calling tool: ${name} with args:`, args);
        
        let result;
        switch (name) {
          case "get_tables":
            result = await tools.getTables();
            break;
          case "get_columns":
            result = await tools.getColumns(args);
            break;
          case "get_relationships":
            result = await tools.getRelationships();
            break;
          case "get_column_stats":
            result = await tools.getColumnStats(args);
            break;
          case "get_schema_snapshot":
            result = await tools.getSchemaSnapshot();
            break;
          default:
            throw new Error(`Unknown tool: ${name}`);
        }
        
        const response = {
          jsonrpc: "2.0",
          id: request.id,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify(result, null, 2),
              },
            ],
          },
        };
        
        console.error('Sending tools/call response');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(response));
        return;
      }
      
      // Unknown method
      const errorResponse = {
        jsonrpc: "2.0",
        id: request.id,
        error: {
          code: -32601,
          message: `Method not found: ${request.method}`,
        },
      };
      
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(errorResponse));
      
    } catch (error) {
      console.error('Error handling request:', error);
      const errorResponse = {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32603,
          message: error.message,
        },
      };
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(errorResponse));
    }
  });
}

// Track active connections
let connectionCount = 0;

// Create HTTP server
const httpServer = http.createServer(async (req, res) => {
  const connectionId = ++connectionCount;
  console.error(`[${new Date().toISOString()}] [Conn ${connectionId}] ${req.method} ${req.url}`);
  
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }
  
  // Handle direct POST requests to root or /sse (for Archestra compatibility)
  if ((req.url === '/' || req.url === '/sse') && req.method === 'POST') {
    console.error(`[Conn ${connectionId}] Handling direct POST request`);
    await handleDirectRequest(req, res);
    return;
  }
  
  // SSE endpoint for GET requests
  if ((req.url === '/' || req.url === '/sse') && req.method === 'GET') {
    console.error(`[Conn ${connectionId}] SSE connection initiated (GET)`);
    try {
      const server = createServer();
      const transport = new SSEServerTransport("/messages", res);
      
      req.on('close', () => {
        console.error(`[Conn ${connectionId}] Client disconnected`);
      });
      
      await server.connect(transport);
      console.error(`[Conn ${connectionId}] SSE transport connected successfully`);
    } catch (error) {
      console.error(`[Conn ${connectionId}] SSE connection error:`, error);
      if (!res.headersSent) {
        res.writeHead(500);
        res.end("Internal Server Error");
      }
    }
    return;
  }
  
  // Health check
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('OK');
    return;
  }
  
  // Log unhandled routes
  console.error(`[Conn ${connectionId}] Unhandled route: ${req.method} ${req.url}`);
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, "0.0.0.0", () => {
  console.error(`Bastion MCP server listening on http://0.0.0.0:${PORT}`);
  console.error(`Supports both SSE (GET /sse) and direct HTTP (POST /sse)`);
});