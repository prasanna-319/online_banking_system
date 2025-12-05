const mysql = require("mysql2");
const dotenv = require("dotenv");
dotenv.config();

const conn = mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "Bujji@319",
  database: process.env.DB_NAME || "online_banking"
});

conn.connect(err => {
  if (err) throw err;
  console.log("MySQL connected.");
});

module.exports = conn;
