const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const { nanoid } = require('nanoid');
const cron = require('node-cron');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken'); // NEW: For sessions

const app = express();
const PORT = 3000;
const SECRET_KEY = "super_secret_resume_key"; // In production, use .env

app.use(cors());
app.use(express.json());

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

// Multer Setup
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, `${nanoid()}-${file.originalname}`)
});
const upload = multer({ 
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB Limit
    fileFilter: (req, file, cb) => {
        // List of dangerous file extensions
        const blockedExtensions = ['.exe', '.sh', '.bat', '.js', '.php', '.pl', '.py', '.jar', '.vbs', '.msi', '.bin', '.cmd'];
        
        // Check extension
        const ext = path.extname(file.originalname).toLowerCase();
        
        if (blockedExtensions.includes(ext)) {
            return cb(new Error(`Security Alert: ${ext} files are not allowed.`));
        }
        
        cb(null, true);
    }
});

// Database Setup
const db = new sqlite3.Database('./database.sqlite', (err) => {
    if (err) console.error('DB Error:', err.message);
    else console.log('Connected to Secure Database.');
});

db.serialize(() => {
    // Files Table
    db.run(`CREATE TABLE IF NOT EXISTS links (
        id TEXT PRIMARY KEY,
        deleteToken TEXT,
        userId INTEGER, -- NEW: Links files to users
        type TEXT,
        content TEXT,
        filePath TEXT,
        originalName TEXT,
        password TEXT,
        views INTEGER DEFAULT 0,
        maxViews INTEGER,
        createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
        expiresAt DATETIME
    )`);

    // Users Table (NEW)
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        password TEXT
    )`);
});

// --- MIDDLEWARE: Verify User Token ---
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
    
    if (!token) return next(); // Guest user

    jwt.verify(token, SECRET_KEY, (err, user) => {
        if (!err) req.user = user;
        next();
    });
};

// --- AUTH ROUTES ---
app.post('/api/auth/register', async (req, res) => {
    const { email, password } = req.body;
    const hashedPassword = await bcrypt.hash(password, 10);
    
    db.run('INSERT INTO users (email, password) VALUES (?, ?)', [email, hashedPassword], function(err) {
        if (err) return res.status(400).json({ error: 'User already exists' });
        res.json({ success: true });
    });
});

app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        const token = jwt.sign({ id: user.id, email: user.email }, SECRET_KEY);
        res.json({ token, email: user.email });
    });
});

app.get('/api/user/uploads', authenticateToken, (req, res) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    
    db.all('SELECT * FROM links WHERE userId = ? ORDER BY createdAt DESC', [req.user.id], (err, rows) => {
        res.json(rows);
    });
});

// --- CORE ROUTES ---

app.post('/api/upload', authenticateToken, upload.single('file'), async (req, res) => {
    try {
        const { type, text, expiryMinutes, password, maxViews } = req.body;
        const id = nanoid(10); 
        const deleteToken = nanoid(20);
        const userId = req.user ? req.user.id : null; // Attach User ID if logged in
        
        let hashedPassword = null;
        if (password) hashedPassword = await bcrypt.hash(password, 10);

        const expirationDate = new Date();
        expirationDate.setMinutes(expirationDate.getMinutes() + parseFloat(expiryMinutes));

        const stmt = db.prepare(`INSERT INTO links 
            (id, deleteToken, userId, type, content, filePath, originalName, password, maxViews, expiresAt) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

        const filePath = req.file ? req.file.path : null;
        const originalName = req.file ? req.file.originalname : null;

        stmt.run(id, deleteToken, userId, type, text, filePath, originalName, hashedPassword, maxViews || null, expirationDate.toISOString(), function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ 
                url: `http://localhost:5173/view/${id}`,
                deleteUrl: `http://localhost:3000/api/delete/${id}/${deleteToken}`, 
                id 
            });
        });
    } catch (err) {
        res.status(500).json({ error: 'Server Error' });
    }
});

app.post('/api/view/:id', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { id } = req.params;
    const { password } = req.body;
    
    db.get('SELECT * FROM links WHERE id = ?', [id], async (err, row) => {
        if (err || !row) return res.status(404).json({ error: 'Link not found' });
        if (new Date(row.expiresAt) < new Date()) return res.status(410).json({ error: 'Expired' });
        
        if (row.maxViews && row.views >= row.maxViews) {
             deleteFile(row);
             return res.status(410).json({ error: 'View limit reached' });
        }

        if (row.password) {
            if (!password) return res.status(401).json({ error: 'Password required' });
            if (!(await bcrypt.compare(password, row.password))) return res.status(403).json({ error: 'Incorrect password' });
        }

        db.run('UPDATE links SET views = views + 1 WHERE id = ?', [id]);
        row.views += 1;
        res.json(row);
    });
});

app.get('/api/download/:id', (req, res) => {
    db.get('SELECT * FROM links WHERE id = ?', [req.params.id], (err, row) => {
        if (err || !row) return res.status(404).send('File not found');
        res.download(row.filePath, row.originalName);
    });
});

app.get('/api/delete/:id/:token', (req, res) => {
    db.get('SELECT * FROM links WHERE id = ? AND deleteToken = ?', [req.params.id, req.params.token], (err, row) => {
        if (!row) return res.status(403).send('Invalid Token');
        deleteFile(row);
        res.send(`<h1>Deleted</h1><a href="http://localhost:5173">Back</a>`);
    });
});

const deleteFile = (row) => {
    if (row.type === 'file' && row.filePath && fs.existsSync(row.filePath)) fs.unlinkSync(row.filePath);
    db.run('DELETE FROM links WHERE id = ?', [row.id]);
};

cron.schedule('* * * * *', () => {
    const now = new Date().toISOString();
    db.all('SELECT * FROM links WHERE expiresAt < ?', [now], (err, rows) => rows?.forEach(deleteFile));
});

app.listen(PORT, () => console.log(`LinkVault Pro running on ${PORT}`));