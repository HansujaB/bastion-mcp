const { Pool } = require("pg");
const config = require("./config");

const pool = new Pool(config.db);

async function execute(text, params = []) {
  try {
    return await pool.query(text, params);
  } catch (err) {
    console.error("Database error:", err.message);
    throw new Error("Database query failed.");
  }
}
module.exports = { execute };
