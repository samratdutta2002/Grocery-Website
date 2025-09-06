/*
const express = require('express');
const session = require('express-session');
const FileStore = require('session-file-store')(session);
const bcrypt = require('bcrypt');
const path = require('path');
const fs = require('fs');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

const dataDir = process.env.DATA_DIR || __dirname;
const sessionsDir = path.join(dataDir, 'sessions');
if (!fs.existsSync(sessionsDir)) {
    fs.mkdirSync(sessionsDir, { recursive: true });
}

app.use(express.static('public'));
app.use(express.json());
app.use(session({
    store: new FileStore({ path: sessionsDir, ttl: 86400 }),
    secret: 'a secret key to sign the cookie',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 86400000 }
}));

const checkAuth = (req, res, next) => {
    if (req.session.userId) {
        next();
    } else {
        res.status(401).json({ message: 'Not authenticated.' });
    }
};

// --- AUTH API ROUTES (No changes here) ---
app.get('/api/session', (req, res) => {
    if (req.session.userId) {
        res.json({ authenticated: true, username: req.session.username });
    } else {
        res.json({ authenticated: false });
    }
});

app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    const hashedPassword = bcrypt.hashSync(password, 10);
    db.run('INSERT INTO users (username, password) VALUES (?, ?)', [username, hashedPassword], function(err) {
        if (err) {
            return res.status(409).json({ message: 'Username already exists.' });
        }
        req.session.userId = this.lastID;
        req.session.username = username;
        res.status(201).json({ message: 'User registered successfully.' });
    });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
        if (err || !user || !bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }
        req.session.userId = user.id;
        req.session.username = username;
        res.json({ message: 'Logged in successfully.' });
    });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy(err => {
        res.clearCookie('connect.sid');
        res.json({ message: 'Logged out successfully.' });
    });
});


// --- GROCERY ITEM API ROUTES (ALL UPDATED FOR PRIVACY) ---

// GET all items for the LOGGED-IN user
app.get('/api/grocery-items', checkAuth, (req, res) => {
    const userId = req.session.userId;
    db.all('SELECT * FROM grocery_items WHERE user_id = ? ORDER BY category, name', [userId], (err, rows) => {
        if (err) return res.status(500).json({ message: 'Database error.' });
        const items = rows.map(item => ({ ...item, units: JSON.parse(item.units_json || '[]') }));
        res.json(items);
    });
});

// ADD a new item for the LOGGED-IN user
app.post('/api/grocery-items', checkAuth, (req, res) => {
    const userId = req.session.userId;
    const { name, units, default_quantity, default_unit, category } = req.body;
    const units_json = JSON.stringify(units);

    // Case-insensitive category check against the user's OWN categories
    db.get('SELECT DISTINCT category FROM grocery_items WHERE user_id = ? AND LOWER(category) = LOWER(?)', [userId, category], (err, row) => {
        if (err) return res.status(500).json({ message: 'Database error.' });
        const finalCategory = row ? row.category : category; // Use existing cased name or the new one

        db.run(
            'INSERT INTO grocery_items (user_id, name, units_json, default_quantity, default_unit, category) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, name, units_json, default_quantity, default_unit, finalCategory],
            function(err) {
                if (err) return res.status(500).json({ message: 'Failed to add item.' });
                res.status(201).json({ id: this.lastID });
            }
        );
    });
});

// UPDATE an item, ensuring it belongs to the LOGGED-IN user
app.put('/api/grocery-items/:id', checkAuth, (req, res) => {
    const userId = req.session.userId;
    const { id } = req.params;
    const { name, units, default_quantity, default_unit, category } = req.body;
    const units_json = JSON.stringify(units);

    db.get('SELECT DISTINCT category FROM grocery_items WHERE user_id = ? AND LOWER(category) = LOWER(?)', [userId, category], (err, row) => {
        if (err) return res.status(500).json({ message: 'Database error.' });
        const finalCategory = row ? row.category : category;

        // The WHERE clause now checks for BOTH id AND user_id for security
        db.run(
            'UPDATE grocery_items SET name = ?, units_json = ?, default_quantity = ?, default_unit = ?, category = ? WHERE id = ? AND user_id = ?',
            [name, units_json, default_quantity, default_unit, finalCategory, id, userId],
            function(err) {
                if (err) return res.status(500).json({ message: 'Failed to update item.' });
                if (this.changes === 0) return res.status(404).json({ message: 'Item not found or you do not have permission.' });
                res.json({ message: 'Item updated successfully.' });
            }
        );
    });
});

// DELETE an item, ensuring it belongs to the LOGGED-IN user
app.delete('/api/grocery-items/:id', checkAuth, (req, res) => {
    const userId = req.session.userId;
    const { id } = req.params;
    // The WHERE clause checks for BOTH id AND user_id
    db.run('DELETE FROM grocery_items WHERE id = ? AND user_id = ?', [id, userId], function(err) {
        if (err) return res.status(500).json({ message: 'Failed to delete item.' });
        if (this.changes === 0) return res.status(404).json({ message: 'Item not found or you do not have permission.' });
        res.json({ message: 'Item deleted successfully.' });
    });
});

// --- SAVED LISTS API ROUTES (No changes needed, already user-specific) ---
app.post('/api/save-list', checkAuth, (req, res) => {
    const { listName, items } = req.body;
    const items_json = JSON.stringify(items);
    db.run('INSERT INTO saved_lists (user_id, list_name, items_json) VALUES (?, ?, ?)', [req.session.userId, listName, items_json], function(err) {
        if (err) return res.status(500).json({ message: 'Failed to save list.' });
        res.status(201).json({ id: this.lastID });
    });
});

app.get('/api/past-lists', checkAuth, (req, res) => {
    db.all('SELECT id, list_name, created_at FROM saved_lists WHERE user_id = ? ORDER BY created_at DESC', [req.session.userId], (err, rows) => {
        if (err) return res.status(500).json({ message: 'Could not retrieve lists.' });
        res.json(rows);
    });
});

app.get('/api/past-lists/:id', checkAuth, (req, res) => {
    db.get('SELECT * FROM saved_lists WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId], (err, row) => {
        if (err) return res.status(500).json({ message: 'Database error.' });
        if (!row) return res.status(404).json({ message: 'List not found.' });
        res.json({ ...row, items: JSON.parse(row.items_json) });
    });
});

app.delete('/api/past-lists/:id', checkAuth, (req, res) => {
    db.run('DELETE FROM saved_lists WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId], function(err) {
        if (err) return res.status(500).json({ message: 'Failed to delete list.' });
        if (this.changes === 0) return res.status(404).json({ message: 'List not found.' });
        res.json({ message: 'List deleted successfully.' });
    });
});

app.listen(PORT, () => {
    console.log(`✅ Server is running on http://localhost:${PORT}`);
});

*/


const express = require('express');
const session = require('express-session');
const FileStore = require('session-file-store')(session);
const bcrypt = require('bcrypt');
const path = require('path');
const fs = require('fs');
const db = require('./database');

const app = express();
// --- MODIFICATION 1: Dynamic Port ---
const PORT = process.env.PORT || 3000;

// --- MODIFICATION 2: Dynamic Directory for Sessions & Database ---
const dataDir = process.env.DATA_DIR || __dirname;
const sessionsDir = path.join(dataDir, 'sessions');

if (!fs.existsSync(sessionsDir)) {
    fs.mkdirSync(sessionsDir, { recursive: true });
}

app.use(express.static('public'));
app.use(express.json());

app.use(session({
    // --- MODIFICATION 3: Use the dynamic path for the session store ---
    store: new FileStore({ path: sessionsDir, ttl: 86400 }),
    secret: 'a secret key to sign the cookie',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 86400000 }
}));

const checkAuth = (req, res, next) => {
    if (req.session.userId) {
        next();
    } else {
        res.status(401).json({ message: 'Not authenticated.' });
    }
};

// --- AUTH API ROUTES ---
app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
        if (user) return res.status(409).json({ message: 'Username already exists.' });
        
        const hashedPassword = bcrypt.hashSync(password, 10);
        db.run('INSERT INTO users (username, password) VALUES (?, ?)', [username, hashedPassword], function(err) {
            if (err) return res.status(500).json({ message: 'Registration failed.' });
            req.session.userId = this.lastID;
            req.session.username = username;
            res.status(201).json({ message: 'User registered successfully.' });
        });
    });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
        if (err || !user || !bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }
        req.session.userId = user.id;
        req.session.username = user.username;
        res.json({ message: 'Logged in successfully.' });
    });
});

app.get('/api/session', (req, res) => {
    if (req.session.userId) {
        res.json({ authenticated: true, username: req.session.username });
    } else {
        res.json({ authenticated: false });
    }
});

app.post('/api/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) return res.status(500).json({ message: 'Could not log out.' });
        res.clearCookie('connect.sid');
        res.json({ message: 'Logged out successfully.' });
    });
});

// --- GROCERY ITEMS API (USER-SPECIFIC) ---
app.get('/api/grocery-items', checkAuth, (req, res) => {
    const userId = req.session.userId;
    db.all('SELECT * FROM grocery_items WHERE user_id = ? ORDER BY category, name', [userId], (err, rows) => {
        if (err) return res.status(500).json({ message: 'Database error.' });
        try {
            const items = rows.map(item => ({
                ...item,
                units: JSON.parse(item.units_json || '[]')
            }));
            res.json(items);
        } catch (parseError) {
            res.status(500).json({ message: 'Error parsing item data.' });
        }
    });
});

app.post('/api/grocery-items', checkAuth, (req, res) => {
    const userId = req.session.userId;
    const { name, units, default_quantity, default_unit, category } = req.body;
    const units_json = JSON.stringify(units);

    db.get('SELECT DISTINCT category FROM grocery_items WHERE user_id = ? AND LOWER(category) = LOWER(?)', [userId, category], (err, row) => {
        if (err) return res.status(500).json({ message: 'Database error checking category.' });
        const finalCategory = row ? row.category : category;

        db.run(
            'INSERT INTO grocery_items (user_id, name, units_json, default_quantity, default_unit, category) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, name, units_json, default_quantity, default_unit, finalCategory],
            function(err) {
                if (err) return res.status(500).json({ message: 'Failed to add item.' });
                res.status(201).json({ id: this.lastID });
            }
        );
    });
});

app.put('/api/grocery-items/:id', checkAuth, (req, res) => {
    const userId = req.session.userId;
    const { id } = req.params;
    const { name, units, default_quantity, default_unit, category } = req.body;
    const units_json = JSON.stringify(units);

     db.get('SELECT DISTINCT category FROM grocery_items WHERE user_id = ? AND LOWER(category) = LOWER(?)', [userId, category], (err, row) => {
        if (err) return res.status(500).json({ message: 'Database error checking category.' });
        const finalCategory = row ? row.category : category;

        db.run(
            'UPDATE grocery_items SET name = ?, units_json = ?, default_quantity = ?, default_unit = ?, category = ? WHERE id = ? AND user_id = ?',
            [name, units_json, default_quantity, default_unit, finalCategory, id, userId],
            function(err) {
                if (err) return res.status(500).json({ message: 'Failed to update item.' });
                if (this.changes === 0) return res.status(404).json({ message: 'Item not found or you do not have permission.' });
                res.json({ message: 'Item updated successfully.' });
            }
        );
    });
});

app.delete('/api/grocery-items/:id', checkAuth, (req, res) => {
    const userId = req.session.userId;
    const { id } = req.params;
    db.run('DELETE FROM grocery_items WHERE id = ? AND user_id = ?', [id, userId], function(err) {
        if (err) return res.status(500).json({ message: 'Failed to delete item.' });
        if (this.changes === 0) return res.status(404).json({ message: 'Item not found or you do not have permission.' });
        res.json({ message: 'Item deleted successfully.' });
    });
});

// --- SAVED LISTS API (USER-SPECIFIC) ---
app.post('/api/save-list', checkAuth, (req, res) => {
    const { listName, items } = req.body;
    const items_json = JSON.stringify(items);
    db.run('INSERT INTO saved_lists (user_id, list_name, items_json) VALUES (?, ?, ?)', [req.session.userId, listName, items_json], function(err) {
        if (err) return res.status(500).json({ message: 'Failed to save list.' });
        res.status(201).json({ id: this.lastID, message: 'List saved successfully!' });
    });
});

app.get('/api/past-lists', checkAuth, (req, res) => {
    db.all('SELECT id, list_name, created_at FROM saved_lists WHERE user_id = ? ORDER BY created_at DESC', [req.session.userId], (err, rows) => {
        if (err) return res.status(500).json({ message: 'Could not retrieve lists.' });
        res.json(rows);
    });
});

app.get('/api/past-lists/:id', checkAuth, (req, res) => {
    db.get('SELECT * FROM saved_lists WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId], (err, row) => {
        if (err) return res.status(500).json({ message: 'Database error.' });
        if (!row) return res.status(404).json({ message: 'List not found.' });
        res.json({ ...row, items: JSON.parse(row.items_json) });
    });
});

app.delete('/api/past-lists/:id', checkAuth, (req, res) => {
    db.run('DELETE FROM saved_lists WHERE id = ? AND user_id = ?', [req.params.id, req.session.userId], function(err) {
        if (err) return res.status(500).json({ message: 'Failed to delete list.' });
        if (this.changes === 0) return res.status(404).json({ message: 'List not found.' });
        res.json({ message: 'List deleted successfully.' });
    });
});

app.listen(PORT, () => {
    console.log(`✅ Server is running on http://localhost:${PORT}`);
});

