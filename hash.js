const bcrypt = require('bcrypt');

// Generate hash for 123@123
bcrypt.hash('123@123', 12, (err, newAdminHash) => {
  if (err) console.error('Error hashing 123@123:', err);
  else console.log('New admin hash (123@123):', newAdminHash);
});
