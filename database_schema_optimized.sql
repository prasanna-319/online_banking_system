-- Online Banking System - Optimized Database Schema
-- This file contains the complete, optimized database structure

-- Create database if it doesn't exist
CREATE DATABASE IF NOT EXISTS online_banking;
USE online_banking;

-- USERS TABLE - Optimized with proper constraints and indexing
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  is_admin TINYINT(1) DEFAULT 0,
  balance DECIMAL(15,2) DEFAULT 0.00,
  active TINYINT(1) DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_login DATETIME NULL,
  email VARCHAR(100) NULL,
  phone VARCHAR(20) NULL,
  
  -- Indexes for better performance
  INDEX idx_username (username),
  INDEX idx_active (active),
  INDEX idx_created_at (created_at)
);

-- TRANSACTIONS TABLE - Optimized with proper constraints and indexing
CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  type ENUM('deposit', 'withdraw', 'transfer', 'fee') NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  note VARCHAR(255) NOT NULL,
  related_user_id INT NULL,
  status ENUM('completed', 'pending', 'failed') DEFAULT 'completed',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  -- Foreign key constraints
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (related_user_id) REFERENCES users(id) ON DELETE SET NULL,
  
  -- Indexes for better performance
  INDEX idx_user_id (user_id),
  INDEX idx_type (type),
  INDEX idx_created_at (created_at),
  INDEX idx_user_type (user_id, type),
  INDEX idx_status (status)
);

-- AUDIT LOG TABLE - For security and compliance
CREATE TABLE IF NOT EXISTS audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(100) NOT NULL,
  description TEXT,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  
  INDEX idx_user_id (user_id),
  INDEX idx_action (action),
  INDEX idx_created_at (created_at)
);

-- Insert sample admin user (password: admin123)
INSERT INTO users (username, password, is_admin, balance, active, email) 
VALUES ('admin', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1, 10000.00, 1, 'admin@bank.com')
ON DUPLICATE KEY UPDATE balance=10000.00, active=1;

-- Insert sample regular user (password: user123)
INSERT INTO users (username, password, balance, active, email) 
VALUES ('user1', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 1000.00, 1, 'user1@example.com')
ON DUPLICATE KEY UPDATE balance=1000.00, active=1;

-- Insert another sample user (password: user123)
INSERT INTO users (username, password, balance, active, email) 
VALUES ('user2', '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 500.00, 1, 'user2@example.com')
ON DUPLICATE KEY UPDATE balance=500.00, active=1;

-- Sample transactions
INSERT INTO transactions (user_id, type, amount, note, status) VALUES
(2, 'deposit', 1000.00, 'Initial deposit', 'completed'),
(3, 'deposit', 500.00, 'Initial deposit', 'completed'),
(2, 'transfer', 100.00, 'To user2', 'completed'),
(3, 'transfer', 100.00, 'From user1', 'completed');

-- Show tables to verify creation
SHOW TABLES;

-- Show structure of all tables
DESCRIBE users;
DESCRIBE transactions;
DESCRIBE audit_logs;

-- CHAT SYSTEM TABLES
CREATE TABLE IF NOT EXISTS chat_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sender_id INT NOT NULL,
  receiver_id INT NULL,
  message_type ENUM('user_to_user', 'user_to_admin', 'admin_broadcast') DEFAULT 'user_to_user',
  message TEXT NOT NULL,
  is_read TINYINT(1) DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE,

  INDEX idx_sender (sender_id),
  INDEX idx_receiver (receiver_id),
  INDEX idx_message_type (message_type),
  INDEX idx_created_at (created_at),
  INDEX idx_is_read (is_read)
);

-- CHAT SUPPORT SESSIONS
CREATE TABLE IF NOT EXISTS chat_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  admin_id INT NULL,
  status ENUM('active', 'closed', 'waiting') DEFAULT 'waiting',
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  closed_at DATETIME NULL,

  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE SET NULL,

  INDEX idx_user (user_id),
  INDEX idx_admin (admin_id),
  INDEX idx_status (status)
);

-- Show sample data
SELECT 'Users:' AS '';
SELECT * FROM users;
SELECT 'Transactions:' AS '';
SELECT * FROM transactions;
SELECT 'Chat Messages:' AS '';
SELECT * FROM chat_messages;
