const db = require("./db");
const config = require("./config");
const { logToolCall } = require("./logger");
const { tableSchema, columnSchema } = require("./validator");

/* ---------- Utility ---------- */

async function tableExists(table) {
  const result = await db.execute(
    `
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = ANY($1)
      AND table_name = $2
    `,
    [config.allowedSchemas, table]
  );

  return result.rowCount > 0;
}

/* ---------- Core Tools ---------- */

async function getTables() {
  logToolCall("get_tables", {});

  const result = await db.execute(
    `
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = ANY($1)
    `,
    [config.allowedSchemas]
  );

  return { tables: result.rows };
}

async function getColumns(input) {
  tableSchema.parse(input);
  logToolCall("get_columns", input);

  if (!(await tableExists(input.table))) {
    throw new Error("Table does not exist.");
  }

  const result = await db.execute(
    `
    SELECT column_name, data_type
    FROM information_schema.columns
    WHERE table_schema = ANY($1)
      AND table_name = $2
    `,
    [config.allowedSchemas, input.table]
  );

  return { columns: result.rows };
}

async function getRelationships() {
  logToolCall("get_relationships", {});

  const result = await db.execute(
    `
    SELECT
      tc.table_name AS from_table,
      kcu.column_name AS from_column,
      ccu.table_name AS to_table,
      ccu.column_name AS to_column
    FROM information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
      AND tc.table_schema = ANY($1)
    `,
    [config.allowedSchemas]
  );

  return { relationships: result.rows };
}

async function getColumnStats(input) {
  columnSchema.parse(input);
  logToolCall("get_column_stats", input);

  if (!(await tableExists(input.table))) {
    throw new Error("Table does not exist.");
  }

  // Safe identifier enforcement (validated via regex)
  const safeTable = `"${input.table}"`;
  const safeColumn = `"${input.column}"`;

  const result = await db.execute(`
    SELECT
      COUNT(*)::bigint AS total_count,
      COUNT(${safeColumn})::bigint AS non_null_count,
      (COUNT(*) - COUNT(${safeColumn}))::bigint AS null_count
    FROM ${safeTable}
  `);

  return {
    table: input.table,
    column: input.column,
    stats: result.rows[0],
  };
}

/* ---------- Derived Tool ---------- */

async function getSchemaSnapshot() {
  logToolCall("get_schema_snapshot", {});

  const tablesRes = await getTables();
  const relationshipsRes = await getRelationships();

  const snapshot = await Promise.all(
    tablesRes.tables.map(async (t) => {
      const columnsRes = await getColumns({ table: t.table_name });

      return {
        name: t.table_name,
        columns: columnsRes.columns,
      };
    })
  );

  return {
    tables: snapshot,
    relationships: relationshipsRes.relationships,
    generated_at: new Date().toISOString(),
  };
}

/* ---------- Export ---------- */

module.exports = {
  getTables,
  getColumns,
  getRelationships,
  getColumnStats,
  getSchemaSnapshot,
};
