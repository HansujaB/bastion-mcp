const { z } = require("zod");

const tableSchema = z.object({
  table: z.string().min(1).regex(/^[a-zA-Z0-9_]+$/),
});

const columnSchema = z.object({
  table: z.string().min(1).regex(/^[a-zA-Z0-9_]+$/),
  column: z.string().min(1).regex(/^[a-zA-Z0-9_]+$/),
});

module.exports = {
  tableSchema,
  columnSchema,
};
