const mysql = require('mysql2');

// Test database connection
const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Bujji@319', // Default password from setup_database.sql
  database: 'online_banking'
});

connection.connect((err) => {
  if (err) {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  }
  
  console.log('✅ Database connected successfully');
  
  // Check if tables exist
  connection.query('SHOW TABLES', (err, results) => {
    if (err) {
      console.error('Error checking tables:', err.message);
    } else {
      console.log('📊 Tables found:', results.map(row => Object.values(row)[0]));
    }
    
    connection.end();
  });
});
