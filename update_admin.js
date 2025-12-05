const bcrypt = require('bcrypt');
const mysql = require('mysql2');

// Database connection
const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Bujji@319',
  database: 'online_banking'
});

connection.connect((err) => {
  if (err) {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  }

  console.log('✅ Database connected successfully');

  // Hash the new password
  bcrypt.hash('123@123', 12, (err, hash) => {
    if (err) {
      console.error('Error hashing password:', err);
      connection.end();
      return;
    }

    console.log('New password hash:', hash);

    // Update the admin user
    const query = "UPDATE users SET username = 'prasanna', password = ? WHERE username = 'admin' AND is_admin = 1";
    connection.query(query, [hash], (err, results) => {
      if (err) {
        console.error('Error updating admin:', err);
      } else {
        console.log('Admin updated successfully. Rows affected:', results.affectedRows);
      }
      connection.end();
    });
  });
});
