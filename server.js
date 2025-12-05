// server.js - Online Banking System (Enhanced)
const express = require("express");
const bodyParser = require("body-parser");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcrypt");
const mysql = require("mysql2");
const dotenv = require("dotenv");
const cookieParser = require("cookie-parser");
const csrf = require("csurf");
const { body, validationResult } = require("express-validator");
dotenv.config();

const app = express();
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));
app.set("view engine", "ejs");

// Security middleware
app.use(cookieParser());

// Enhanced session security
app.use(session({
  secret: process.env.SESSION_SECRET || "supersecretkey_change_in_production",
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// CSRF protection
const csrfProtection = csrf({ cookie: true });
app.use(csrfProtection);

// Database connection pool with better configuration
const db = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "Bujji@319",
  database: process.env.DB_NAME || "online_banking",
  waitForConnections: true,
  connectionLimit: 20,
  queueLimit: 0,
  acquireTimeout: 60000,
  timeout: 60000,
  reconnect: true
});

// Middleware to check if user is logged in
function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).render("error", { 
      message: "Please login to access this page",
      user: null 
    });
  }
  next();
}

// Middleware to check if user is admin
function requireAdmin(req, res, next) {
  if (!req.session.user || !req.session.user.is_admin) {
    return res.status(403).render("error", { 
      message: "Access denied. Administrator privileges required.",
      user: req.session.user 
    });
  }
  next();
}

// Refresh user session from database
function refreshUserSession(req, callback) {
  const userId = req.session.user.id;
  db.query("SELECT * FROM users WHERE id = ?", [userId], (err, results) => {
    if (err || results.length === 0) {
      return callback(err || new Error("User not found"));
    }
    req.session.user = results[0];
    callback(null);
  });
}

// Enhanced logging function
function logAction(action, username, details = {}) {
  const logEntry = {
    timestamp: new Date().toISOString(),
    action,
    username,
    ...details
  };
  console.log(`[AUDIT] ${JSON.stringify(logEntry)}`);
}

// Home route - Welcome page
app.get("/", (req, res) => {
  if (req.session.user) {
    // If user is logged in, redirect to dashboard
    return res.redirect("/dashboard");
  }
  // Show welcome page for new visitors
  res.render("welcome");
});

// Registration with enhanced validation
app.get("/register", csrfProtection, (req, res) => {
  res.render("register", { 
    csrfToken: req.csrfToken(),
    error: null,
    success: null
  });
});

app.post("/register",
  csrfProtection,
  [
    body("username")
      .isLength({ min: 3 }).withMessage("Username must be at least 3 characters")
      .trim()
      .escape()
      .matches(/^[a-zA-Z0-9_]+$/).withMessage("Username can only contain letters, numbers, and underscores"),
    body("password")
      .isLength({ min: 8 }).withMessage("Password must be at least 8 characters")
      .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage("Password must contain at least one lowercase letter, one uppercase letter, and one number")
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const errorMessages = errors.array().map(error => error.msg).join(", ");
      return res.render("register", { 
        csrfToken: req.csrfToken(),
        error: errorMessages,
        success: null
      });
    }

    const { username, password } = req.body;
    
    try {
      const hashedPassword = await bcrypt.hash(password, 12);
      const sql = "INSERT INTO users (username, password, balance, active) VALUES (?, ?, 1000, 1)";
      
      db.query(sql, [username, hashedPassword], (err, results) => {
        if (err) {
          if (err.code === 'ER_DUP_ENTRY') {
            return res.render("register", { 
              csrfToken: req.csrfToken(),
              error: "Username already exists. Please choose a different username.",
              success: null
            });
          }
          console.error("Registration error:", err);
          return res.render("register", { 
            csrfToken: req.csrfToken(),
            error: "Registration failed. Please try again.",
            success: null
          });
        }
        
        logAction("Registration", username, { userId: results.insertId });
        res.render("register", { 
          csrfToken: req.csrfToken(),
          error: null,
          success: "Registration successful! Please login to continue."
        });
      });
    } catch (error) {
      console.error("Password hashing error:", error);
      res.render("register", { 
        csrfToken: req.csrfToken(),
        error: "Registration failed. Please try again.",
        success: null
      });
    }
  }
);

// Login with enhanced validation
app.get("/login", csrfProtection, (req, res) => {
  res.render("login", {
    csrfToken: req.csrfToken(),
    error: null,
    success: null
  });
});

app.post("/login",
  csrfProtection,
  [
    body("username")
      .isLength({ min: 3 }).withMessage("Username is required")
      .trim()
      .escape(),
    body("password")
      .isLength({ min: 1 }).withMessage("Password is required")
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const errorMessages = errors.array().map(error => error.msg).join(", ");
      return res.render("login", { 
        csrfToken: req.csrfToken(),
        error: errorMessages,
        success: null
      });
    }

    const { username, password, remember } = req.body;
    
    db.query("SELECT * FROM users WHERE username = ?", [username], async (err, results) => {
      if (err) {
        console.error("Login error:", err);
        return res.render("login", { 
          csrfToken: req.csrfToken(),
          error: "Login failed. Please try again.",
          success: null
        });
      }
      
      if (results.length === 0) {
        return res.render("login", { 
          csrfToken: req.csrfToken(),
          error: "Invalid username or password.",
          success: null
        });
      }
      
      const user = results[0];
      
      if (!user.active) {
        return res.render("login", { 
          csrfToken: req.csrfToken(),
          error: "Account is suspended. Please contact administrator.",
          success: null
        });
      }
      
      try {
        const match = await bcrypt.compare(password, user.password);
        if (!match) {
          return res.render("login", { 
            csrfToken: req.csrfToken(),
            error: "Invalid username or password.",
            success: null
          });
        }
        
        req.session.user = user;

        // Implement "Remember me" functionality
        if (remember) {
          // Set session cookie maxAge to 30 days
          req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
        } else {
          // Default session expiration (24 hours)
          req.session.cookie.maxAge = 24 * 60 * 60 * 1000; // 24 hours
        }

        logAction("Login", username, { userId: user.id });
        res.redirect("/dashboard");
      } catch (error) {
        console.error("Password comparison error:", error);
        res.render("login", { 
          csrfToken: req.csrfToken(),
          error: "Login failed. Please try again.",
          success: null
        });
      }
    });
  }
);

// Dashboard with improved error handling
app.get("/dashboard", requireLogin, (req, res) => {
  const user = req.session.user;

  // Use a more robust query that handles missing created_at column
  const transactionsQuery = `
    SELECT *,
           COALESCE(created_at, NOW()) as created_at
    FROM transactions
    WHERE user_id = ?
    ORDER BY COALESCE(created_at, NOW()) DESC
    LIMIT 10
  `;

  db.query(transactionsQuery, [user.id], (err, transactions) => {
    if (err) {
      console.error("Dashboard error:", err);
      return res.render("error", {
        message: "Error loading dashboard. Please try again.",
        user: user
      });
    }

    res.render("dashboard", {
      user,
      transactions,
      csrfToken: req.csrfToken(),
      success: req.query.success,
      error: req.query.error
    });
  });
});

// Transfer Money with enhanced validation and error handling
app.post("/transfer", requireLogin, csrfProtection, [
  body("to_user")
    .isLength({ min: 3 }).withMessage("Recipient username is required")
    .trim()
    .escape(),
  body("amount")
    .isFloat({ gt: 0 }).withMessage("Amount must be a positive number")
    .custom((value, { req }) => {
      if (parseFloat(value) > req.session.user.balance) {
        throw new Error("Insufficient balance");
      }
      return true;
    })
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => error.msg).join(", ");
    return res.redirect(`/dashboard?error=${encodeURIComponent(errorMessages)}`);
  }

  const { to_user, amount } = req.body;
  const fromUser = req.session.user;
  const amt = parseFloat(amount);

  if (to_user.toLowerCase() === fromUser.username.toLowerCase()) {
    return res.redirect(`/dashboard?error=${encodeURIComponent("Cannot transfer to yourself")}`);
  }

  db.getConnection((err, connection) => {
    if (err) {
      console.error("Database connection error:", err);
      return res.redirect(`/dashboard?error=${encodeURIComponent("Transfer failed. Please try again.")}`);
    }
    
    connection.beginTransaction(err => {
      if (err) {
        connection.release();
        console.error("Transaction begin error:", err);
        return res.redirect(`/dashboard?error=${encodeURIComponent("Transfer failed. Please try again.")}`);
      }
      
      connection.query("SELECT * FROM users WHERE username = ?", [to_user], (err, results) => {
        if (err) {
          return connection.rollback(() => {
            connection.release();
            console.error("Recipient query error:", err);
            res.redirect(`/dashboard?error=${encodeURIComponent("Transfer failed. Please try again.")}`);
          });
        }
        
        if (results.length === 0) {
          return connection.rollback(() => {
            connection.release();
            res.redirect(`/dashboard?error=${encodeURIComponent("Recipient not found")}`);
          });
        }
        
        const toUser = results[0];
        
        if (!toUser.active) {
          return connection.rollback(() => {
            connection.release();
            res.redirect(`/dashboard?error=${encodeURIComponent("Recipient account is suspended")}`);
          });
        }

        connection.query("UPDATE users SET balance = balance - ? WHERE id = ?", [amt, fromUser.id], (err) => {
          if (err) {
            return connection.rollback(() => {
              connection.release();
              console.error("Balance update error:", err);
              res.redirect(`/dashboard?error=${encodeURIComponent("Transfer failed. Please try again.")}`);
            });
          }
          
          connection.query("UPDATE users SET balance = balance + ? WHERE id = ?", [amt, toUser.id], (err) => {
            if (err) {
              return connection.rollback(() => {
                connection.release();
                console.error("Recipient balance update error:", err);
                res.redirect(`/dashboard?error=${encodeURIComponent("Transfer failed. Please try again.")}`);
              });
            }
            
            const fromNote = `Transfer to ${to_user}`;
            const toNote = `Transfer from ${fromUser.username}`;
            
            connection.query("INSERT INTO transactions (user_id, type, amount, note) VALUES (?, 'transfer', ?, ?)", 
              [fromUser.id, amt, fromNote], (err) => {
              if (err) {
                return connection.rollback(() => {
                  connection.release();
                  console.error("Transaction record error:", err);
                  res.redirect(`/dashboard?error=${encodeURIComponent("Transfer failed. Please try again.")}`);
                });
              }
              
              connection.query("INSERT INTO transactions (user_id, type, amount, note) VALUES (?, 'transfer', ?, ?)", 
                [toUser.id, amt, toNote], (err) => {
                if (err) {
                  return connection.rollback(() => {
                    connection.release();
                    console.error("Recipient transaction record error:", err);
                    res.redirect(`/dashboard?error=${encodeURIComponent("Transfer failed. Please try again.")}`);
                  });
                }
                
                connection.commit(err => {
                  connection.release();
                  if (err) {
                    console.error("Commit error:", err);
                    return res.redirect(`/dashboard?error=${encodeURIComponent("Transfer failed. Please try again.")}`);
                  }
                  
                  logAction("Transfer", fromUser.username, { 
                    amount: amt, 
                    fromUserId: fromUser.id, 
                    toUserId: toUser.id 
                  });
                  refreshUserSession(req, () => {
                    res.redirect(`/dashboard?success=${encodeURIComponent(`Successfully transferred ₹${amt.toFixed(2)} to ${to_user}`)}`);
                  });
                });
              });
            });
          });
        });
      });
    });
  });
});

// Deposit Money with enhanced validation
app.post("/deposit", requireLogin, csrfProtection, [
  body("amount")
    .isFloat({ gt: 0 }).withMessage("Amount must be a positive number")
    .custom((value) => {
      if (parseFloat(value) > 1000000) {
        throw new Error("Maximum deposit amount is ₹1,000,000");
      }
      return true;
    })
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => error.msg).join(", ");
    return res.redirect(`/dashboard?error=${encodeURIComponent(errorMessages)}`);
  }

  const amt = parseFloat(req.body.amount);
  
  db.query("UPDATE users SET balance = balance + ? WHERE id = ?", [amt, req.session.user.id], (err) => {
    if (err) {
      console.error("Deposit error:", err);
      return res.redirect(`/dashboard?error=${encodeURIComponent("Deposit failed. Please try again.")}`);
    }
    
    db.query("INSERT INTO transactions (user_id, type, amount, note) VALUES (?, 'deposit', ?, ?)", 
      [req.session.user.id, amt, `Deposit`], (err) => {
      if (err) {
        console.error("Deposit transaction record error:", err);
        return res.redirect(`/dashboard?error=${encodeURIComponent("Deposit failed. Please try again.")}`);
      }
      
      logAction("Deposit", req.session.user.username, { amount: amt, userId: req.session.user.id });
      refreshUserSession(req, () => {
        res.redirect(`/dashboard?success=${encodeURIComponent(`Successfully deposited ₹${amt.toFixed(2)}`)}`);
      });
    });
  });
});

// Withdraw Money with enhanced validation
app.post("/withdraw", requireLogin, csrfProtection, [
  body("amount")
    .isFloat({ gt: 0 }).withMessage("Amount must be a positive number")
    .custom((value, { req }) => {
      const amount = parseFloat(value);
      if (amount > req.session.user.balance) {
        throw new Error("Insufficient balance");
      }
      if (amount > 50000) {
        throw new Error("Maximum withdrawal amount is ₹50,000 per transaction");
      }
      return true;
    })
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => error.msg).join(", ");
    return res.redirect(`/dashboard?error=${encodeURIComponent(errorMessages)}`);
  }

  const amt = parseFloat(req.body.amount);
  
  db.query("UPDATE users SET balance = balance - ? WHERE id = ?", [amt, req.session.user.id], (err) => {
    if (err) {
      console.error("Withdraw error:", err);
      return res.redirect(`/dashboard?error=${encodeURIComponent("Withdrawal failed. Please try again.")}`);
    }
    
    db.query("INSERT INTO transactions (user_id, type, amount, note) VALUES (?, 'withdraw', ?, ?)", 
      [req.session.user.id, amt, `Withdrawal`], (err) => {
      if (err) {
        console.error("Withdrawal transaction record error:", err);
        return res.redirect(`/dashboard?error=${encodeURIComponent("Withdrawal failed. Please try again.")}`);
      }
      
      logAction("Withdraw", req.session.user.username, { amount: amt, userId: req.session.user.id });
      refreshUserSession(req, () => {
        res.redirect(`/dashboard?success=${encodeURIComponent(`Successfully withdrew ₹${amt.toFixed(2)}`)}`);
      });
    });
  });
});

// Profile page
app.get("/profile", requireLogin, csrfProtection, (req, res) => {
  res.render("profile", { 
    user: req.session.user, 
    csrfToken: req.csrfToken(),
    error: null,
    success: null
  });
});

// Update password with enhanced validation
app.post("/profile", requireLogin, csrfProtection, [
  body("new_password")
    .isLength({ min: 8 }).withMessage("Password must be at least 8 characters")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage("Password must contain at least one lowercase letter, one uppercase letter, and one number")
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => error.msg).join(", ");
    return res.render("profile", { 
      user: req.session.user,
      csrfToken: req.csrfToken(),
      error: errorMessages,
      success: null
    });
  }

  const { new_password } = req.body;
  
  try {
    const hashed = await bcrypt.hash(new_password, 12);
    db.query("UPDATE users SET password = ? WHERE id = ?", [hashed, req.session.user.id], (err) => {
      if (err) {
        console.error("Password update error:", err);
        return res.render("profile", { 
          user: req.session.user,
          csrfToken: req.csrfToken(),
          error: "Password update failed. Please try again.",
          success: null
        });
      }
      
      logAction("Password Change", req.session.user.username, { userId: req.session.user.id });
      res.render("profile", { 
        user: req.session.user,
        csrfToken: req.csrfToken(),
        error: null,
        success: "Password updated successfully"
      });
    });
  } catch (error) {
    console.error("Password hashing error:", error);
    res.render("profile", { 
      user: req.session.user,
      csrfToken: req.csrfToken(),
      error: "Password update failed. Please try again.",
      success: null
    });
  }
});

// Admin Panel with improved error handling
app.get("/admin", requireLogin, requireAdmin, csrfProtection, (req, res) => {
  // Use a more robust query that handles missing created_at column
  const usersQuery = `
    SELECT *,
           COALESCE(created_at, NOW()) as created_at
    FROM users
    ORDER BY COALESCE(created_at, NOW()) DESC
  `;

  db.query(usersQuery, (err, users) => {
    if (err) {
      console.error("Admin users query error:", err);
      return res.render("error", {
        message: "Error loading admin panel. Please try again.",
        user: req.session.user
      });
    }

    const transactionsQuery = `
      SELECT t.*,
             u.username,
             COALESCE(t.created_at, NOW()) as created_at
      FROM transactions t
      JOIN users u ON t.user_id = u.id
      ORDER BY COALESCE(t.created_at, NOW()) DESC
      LIMIT 50
    `;

    db.query(transactionsQuery, (err2, transactions) => {
      if (err2) {
        console.error("Admin transactions query error:", err2);
        return res.render("error", {
          message: "Error loading admin panel. Please try again.",
          user: req.session.user
        });
      }

      res.render("admin", {
        users,
        transactions,
        csrfToken: req.csrfToken(),
        error: null,
        success: null
      });
    });
  });
});

app.post("/admin/ban", requireLogin, requireAdmin, csrfProtection, (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.redirect("/admin?error=" + encodeURIComponent("User ID is required"));
  }
  
  db.query("UPDATE users SET active = 0 WHERE id = ?", [userId], (err) => {
    if (err) {
      console.error("Ban user error:", err);
      return res.redirect("/admin?error=" + encodeURIComponent("Failed to ban user"));
    }
    
    logAction("Ban User", req.session.user.username, { targetUserId: userId });
    res.redirect("/admin?success=" + encodeURIComponent("User banned successfully"));
  });
});

app.post("/admin/unban", requireLogin, requireAdmin, csrfProtection, (req, res) => {
  const { userId } = req.body;
  
  if (!userId) {
    return res.redirect("/admin?error=" + encodeURIComponent("User ID is required"));
  }
  
  db.query("UPDATE users SET active = 1 WHERE id = ?", [userId], (err) => {
    if (err) {
      console.error("Unban user error:", err);
      return res.redirect("/admin?error=" + encodeURIComponent("Failed to unban user"));
    }
    
    logAction("Unban User", req.session.user.username, { targetUserId: userId });
    res.redirect("/admin?success=" + encodeURIComponent("User unbanned successfully"));
  });
});

// Logout
app.get("/logout", (req, res) => {
  const username = req.session.user ? req.session.user.username : 'unknown';
  req.session.destroy(() => {
    logAction("Logout", username);
    res.redirect("/login");
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).render("error", { 
    message: "An unexpected error occurred. Please try again.",
    user: req.session.user || null
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).render("error", { 
    message: "Page not found",
    user: req.session.user || null
  });
});

// Start server
app.listen(process.env.PORT || 3030, () => {
  console.log("Server running on http://localhost:" + (process.env.PORT || 3030));
  console.log("Environment:", process.env.NODE_ENV || "development");
});
