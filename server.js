const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = process.env.PORT || 3000;

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-kodbank-key';
const JWT_EXPIRES_IN = '1h';

const DB_PATH = path.join(__dirname, 'kodbank.db');
const db = new sqlite3.Database(DB_PATH);

db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS KodUser (
      uid TEXT PRIMARY KEY,
      uname TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      role TEXT NOT NULL,
      balance INTEGER NOT NULL
    )`
  );

  db.run(
    `CREATE TABLE IF NOT EXISTS UserToken (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      token TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`
  );
});

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.redirect('/register.html');
});

app.post('/register', (req, res) => {
  const { uid, uname, password, email, phone, role } = req.body;

  if (!uid || !uname || !password || !email || !phone || !role) {
    return res.status(400).send('All fields are required.');
  }

  if (role !== 'customer') {
    return res.status(400).send('Invalid role. Only customer is allowed.');
  }

  const initialBalance = 100000;

  const stmt = db.prepare(
    'INSERT INTO KodUser (uid, uname, password, email, phone, role, balance) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  stmt.run(
    uid,
    uname,
    password,
    email,
    phone,
    role,
    initialBalance,
    (err) => {
      if (err) {
        if (err.code === 'SQLITE_CONSTRAINT') {
          return res.status(400).send('User with this UID or username already exists.');
        }
        return res.status(500).send('Failed to register user.');
      }
      res.redirect('/login.html');
    }
  );
});

app.post('/login', (req, res) => {
  const { uname, password } = req.body;

  if (!uname || !password) {
    return res.status(400).send('Username and password are required.');
  }

  db.get('SELECT * FROM KodUser WHERE uname = ? AND password = ?', [uname, password], (err, row) => {
    if (err) {
      return res.status(500).send('Error while validating credentials.');
    }

    if (!row) {
      return res.status(401).send('Invalid username or password.');
    }

    const payload = {
      sub: row.uname,
      role: row.role
    };

    const token = jwt.sign(payload, JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: JWT_EXPIRES_IN
    });

    const stmt = db.prepare('INSERT INTO UserToken (username, token) VALUES (?, ?)');
    stmt.run(row.uname, token, (insertErr) => {
      if (insertErr) {
        return res.status(500).send('Failed to store user token.');
      }

      res.cookie('auth_token', token, {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 60 * 60 * 1000
      });

      res.redirect('/dashboard.html');
    });
  });
});

function authenticateToken(req, res, next) {
  const token = req.cookies.auth_token;

  if (!token) {
    return res.status(401).json({ error: 'Missing authentication token.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(401).json({ error: 'Invalid or expired token.' });
    }

    req.user = decoded;
    next();
  });
}

app.get('/api/balance', authenticateToken, (req, res) => {
  const username = req.user.sub;

  db.get('SELECT balance FROM KodUser WHERE uname = ?', [username], (err, row) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch balance.' });
    }

    if (!row) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json({ balance: row.balance });
  });
});

app.listen(PORT, () => {
  console.log(`KodBank app listening on http://localhost:${PORT}`);
});

