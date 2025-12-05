-- Create database if it doesn't exist
CREATE DATABASE IF NOT EXISTS online_banking;
USE online_banking;

-- USERS TABLE with all required columns
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  is_admin TINYINT(1) DEFAULT 0,
  balance DECIMAL(10,2) DEFAULT 0,
  active TINYINT(1) DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- TRANSACTIONS TABLE with all required columns
CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT,
  type VARCHAR(20),
  amount DECIMAL(10,2),
  note VARCHAR(255),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Insert a sample admin user (password: admin123)
INSERT INTO users (username, password, is_admin, balance, active) 
VALUES ('admin', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1, 10000, 1);

-- Insert a sample regular user (password: user123)
INSERT INTO users (username, password, balance, active) 
VALUES ('user1', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1000, 1);

-- Show tables to verify creation
SHOW TABLES;

-- Show structure of users table
DESCRIBE users;

-- Show structure of transactions table
DESCRIBE transactions;
