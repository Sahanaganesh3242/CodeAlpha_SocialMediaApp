// Simple file-based JSON "database" — no native dependencies required.
const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'database.json');

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    const initial = { users: [], posts: [], comments: [], likes: [], follows: [], nextId: { users: 1, posts: 1, comments: 1, likes: 1, follows: 1 } };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function nextId(db, table) {
  const id = db.nextId[table]++;
  return id;
}

module.exports = { loadDB, saveDB, nextId };
