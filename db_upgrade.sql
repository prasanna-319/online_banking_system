-- Add 'is_admin' to users, 'details' and 'created_at' to transactions
ALTER TABLE users ADD COLUMN is_admin TINYINT(1) DEFAULT 0;
ALTER TABLE transactions ADD COLUMN details VARCHAR(255);
ALTER TABLE transactions ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP;
-- Create transactions table if not exists
CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  type VARCHAR(20),
  amount DECIMAL(10,2),
  details VARCHAR(255),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
-- Make sure users table has password as VARCHAR(255)
ALTER TABLE users MODIFY password VARCHAR(255);
