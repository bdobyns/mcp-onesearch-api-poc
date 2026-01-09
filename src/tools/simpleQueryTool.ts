import { z } from "zod";
import { fetchSimpleQuery } from "../api/simplequery.js";
import { ToolDefinition } from "./types.js";

const SimpleQuerySchema = z.object({
  context: z.string().describe("Journal or context to query"),
  query: z.string().describe("Search query string")
});

export const simpleQueryTool: ToolDefinition = {
  name: "simple_query",
  title: "Query Articles",
  description: "Query NEJM Group articles by journal context and keyword query. Supported contexts include New England Journal of Medicine, NEJM Catalyst, NEJM Evidence, NEJM AI, NEJM Journal Watch, and NEJM Clinician. You can also specify 'All' for querying all the journals at once.",
  inputSchema: SimpleQuerySchema,
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true
  },
  handler: async (params: any) => {
    const context = params.context as string;
    const query = params.query as string;
    try {
      const results = await fetchSimpleQuery({ context, query });
      return {
        content: results.map(article => ({
          type: "text",
          text: JSON.stringify(article, null, 2)
        }))
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error querying ${context} with '${query}': ${error.message}` }],
        isError: true
      };
    }
  }
};
