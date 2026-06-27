const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const bodyParser = require('body-parser');
const { loadDB, saveDB, nextId } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'codealpha_secret_key_change_in_production',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 }
}));

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Not logged in' });
  next();
}

function publicUser(u) {
  return { id: u.id, username: u.username, email: u.email, bio: u.bio || '' };
}

// ---------- AUTH ----------
app.post('/api/register', (req, res) => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) return res.status(400).json({ error: 'All fields are required' });
  const db = loadDB();
  if (db.users.find(u => u.username === username)) return res.status(400).json({ error: 'Username already exists' });
  if (db.users.find(u => u.email === email)) return res.status(400).json({ error: 'Email already exists' });

  const user = {
    id: nextId(db, 'users'),
    username, email,
    password: bcrypt.hashSync(password, 10),
    bio: '',
    created_at: new Date().toISOString()
  };
  db.users.push(user);
  saveDB(db);
  req.session.userId = user.id;
  res.json({ success: true, userId: user.id, username });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const db = loadDB();
  const user = db.users.find(u => u.username === username);
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  req.session.userId = user.id;
  res.json({ success: true, userId: user.id, username: user.username });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ success: true }));
});

app.get('/api/me', (req, res) => {
  if (!req.session.userId) return res.json({ loggedIn: false });
  const db = loadDB();
  const user = db.users.find(u => u.id === req.session.userId);
  if (!user) return res.json({ loggedIn: false });
  res.json({ loggedIn: true, user: publicUser(user) });
});

// ---------- USERS / PROFILE ----------
app.get('/api/users', (req, res) => {
  const q = (req.query.q || '').toLowerCase();
  const db = loadDB();
  const results = db.users
    .filter(u => u.username.toLowerCase().includes(q))
    .slice(0, 20)
    .map(u => ({ id: u.id, username: u.username, bio: u.bio || '' }));
  res.json(results);
});

app.get('/api/users/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const db = loadDB();
  const user = db.users.find(u => u.id === id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const followers = db.follows.filter(f => f.following_id === id).length;
  const following = db.follows.filter(f => f.follower_id === id).length;

  const posts = db.posts
    .filter(p => p.user_id === id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map(p => ({
      ...p,
      username: user.username,
      likeCount: db.likes.filter(l => l.post_id === p.id).length,
      commentCount: db.comments.filter(c => c.post_id === p.id).length
    }));

  res.json({ id: user.id, username: user.username, bio: user.bio || '', created_at: user.created_at, followers, following, posts });
});

app.put('/api/users/me', requireAuth, (req, res) => {
  const { bio } = req.body;
  const db = loadDB();
  const user = db.users.find(u => u.id === req.session.userId);
  user.bio = bio || '';
  saveDB(db);
  res.json({ success: true });
});

// ---------- FOLLOW ----------
app.post('/api/follow/:id', requireAuth, (req, res) => {
  const followingId = parseInt(req.params.id);
  if (followingId === req.session.userId) return res.status(400).json({ error: "Can't follow yourself" });
  const db = loadDB();
  const exists = db.follows.find(f => f.follower_id === req.session.userId && f.following_id === followingId);
  if (exists) return res.status(400).json({ error: 'Already following' });
  db.follows.push({ id: nextId(db, 'follows'), follower_id: req.session.userId, following_id: followingId });
  saveDB(db);
  res.json({ success: true, following: true });
});

app.delete('/api/follow/:id', requireAuth, (req, res) => {
  const followingId = parseInt(req.params.id);
  const db = loadDB();
  db.follows = db.follows.filter(f => !(f.follower_id === req.session.userId && f.following_id === followingId));
  saveDB(db);
  res.json({ success: true, following: false });
});

app.get('/api/follow/:id/status', requireAuth, (req, res) => {
  const followingId = parseInt(req.params.id);
  const db = loadDB();
  const exists = !!db.follows.find(f => f.follower_id === req.session.userId && f.following_id === followingId);
  res.json({ following: exists });
});

// ---------- POSTS ----------
app.get('/api/posts', (req, res) => {
  const db = loadDB();
  const userId = req.session.userId || 0;
  const posts = db.posts
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map(p => {
      const author = db.users.find(u => u.id === p.user_id);
      return {
        ...p,
        username: author ? author.username : 'Unknown',
        likeCount: db.likes.filter(l => l.post_id === p.id).length,
        commentCount: db.comments.filter(c => c.post_id === p.id).length,
        likedByMe: db.likes.some(l => l.post_id === p.id && l.user_id === userId) ? 1 : 0
      };
    });
  res.json(posts);
});

app.post('/api/posts', requireAuth, (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'Content cannot be empty' });
  const db = loadDB();
  const post = { id: nextId(db, 'posts'), user_id: req.session.userId, content: content.trim(), created_at: new Date().toISOString() };
  db.posts.push(post);
  saveDB(db);
  res.json({ success: true, postId: post.id });
});

app.delete('/api/posts/:id', requireAuth, (req, res) => {
  const id = parseInt(req.params.id);
  const db = loadDB();
  const post = db.posts.find(p => p.id === id);
  if (!post || post.user_id !== req.session.userId) return res.status(403).json({ error: 'Not allowed' });
  db.posts = db.posts.filter(p => p.id !== id);
  db.comments = db.comments.filter(c => c.post_id !== id);
  db.likes = db.likes.filter(l => l.post_id !== id);
  saveDB(db);
  res.json({ success: true });
});

// ---------- LIKES ----------
app.post('/api/posts/:id/like', requireAuth, (req, res) => {
  const postId = parseInt(req.params.id);
  const db = loadDB();
  const existing = db.likes.find(l => l.post_id === postId && l.user_id === req.session.userId);
  if (existing) {
    db.likes = db.likes.filter(l => l !== existing);
    saveDB(db);
    return res.json({ success: true, liked: false });
  }
  db.likes.push({ id: nextId(db, 'likes'), post_id: postId, user_id: req.session.userId });
  saveDB(db);
  res.json({ success: true, liked: true });
});

// ---------- COMMENTS ----------
app.get('/api/posts/:id/comments', (req, res) => {
  const postId = parseInt(req.params.id);
  const db = loadDB();
  const comments = db.comments
    .filter(c => c.post_id === postId)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
    .map(c => {
      const author = db.users.find(u => u.id === c.user_id);
      return { ...c, username: author ? author.username : 'Unknown' };
    });
  res.json(comments);
});

app.post('/api/posts/:id/comments', requireAuth, (req, res) => {
  const postId = parseInt(req.params.id);
  const { content } = req.body;
  if (!content || !content.trim()) return res.status(400).json({ error: 'Comment cannot be empty' });
  const db = loadDB();
  const comment = { id: nextId(db, 'comments'), post_id: postId, user_id: req.session.userId, content: content.trim(), created_at: new Date().toISOString() };
  db.comments.push(comment);
  saveDB(db);
  res.json({ success: true, commentId: comment.id });
});

app.listen(PORT, () => {
  console.log(`CodeAlpha Social Media App running at http://localhost:${PORT}`);
});
