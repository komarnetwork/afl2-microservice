const { Pool } = require("pg");

// Pool membaca alamat & akun database dari environment variable
// PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD (diisi di docker-compose.yml).
const pool = new Pool({ max: 10 });

pool.on("error", (err) => {
  console.error("Koneksi database yang sedang idle error:", err);
});

module.exports = { pool };
