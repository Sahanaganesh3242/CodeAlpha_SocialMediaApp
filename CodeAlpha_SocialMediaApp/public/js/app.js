let currentUser = null;

// ---------- INIT ----------
async function init() {
  const res = await fetch('/api/me');
  const data = await res.json();
  if (data.loggedIn) {
    currentUser = data.user;
  }
  renderNav();
  route();
}

function renderNav() {
  const nav = document.getElementById('navActions');
  if (currentUser) {
    nav.innerHTML = `
      <span class="username-pill" onclick="goToProfile(${currentUser.id})">👤 ${currentUser.username}</span>
      <button onclick="logout()">Logout</button>
    `;
  } else {
    nav.innerHTML = `<button onclick="openAuthModal()">Login / Register</button>`;
  }
}

// ---------- ROUTER ----------
function route() {
  const hash = window.location.hash;
  if (hash.startsWith('#/profile/')) {
    const id = hash.split('/')[2];
    renderProfile(id);
  } else {
    renderHome();
  }
}
window.addEventListener('hashchange', route);

function goToProfile(id) {
  window.location.hash = `#/profile/${id}`;
}

// ---------- AUTH MODAL ----------
function openAuthModal() {
  document.getElementById('authModal').classList.remove('hidden');
}
function closeAuthModal() {
  document.getElementById('authModal').classList.add('hidden');
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('loginForm').classList.toggle('hidden', tab !== 'login');
    document.getElementById('registerForm').classList.toggle('hidden', tab !== 'register');
  });
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value;
  const password = document.getElementById('loginPassword').value;
  const res = await fetch('/api/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (data.error) {
    document.getElementById('loginError').textContent = data.error;
  } else {
    currentUser = { id: data.userId, username: data.username };
    closeAuthModal();
    renderNav();
    route();
  }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('regUsername').value;
  const email = document.getElementById('regEmail').value;
  const password = document.getElementById('regPassword').value;
  const res = await fetch('/api/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password })
  });
  const data = await res.json();
  if (data.error) {
    document.getElementById('registerError').textContent = data.error;
  } else {
    currentUser = { id: data.userId, username: data.username };
    closeAuthModal();
    renderNav();
    route();
  }
});

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  currentUser = null;
  renderNav();
  route();
}

// ---------- SEARCH ----------
const searchInput = document.getElementById('searchInput');
const searchResults = document.getElementById('searchResults');
let searchTimeout;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimeout);
  const q = searchInput.value.trim();
  if (!q) { searchResults.classList.remove('show'); return; }
  searchTimeout = setTimeout(async () => {
    const res = await fetch(`/api/users?q=${encodeURIComponent(q)}`);
    const users = await res.json();
    if (users.length === 0) {
      searchResults.innerHTML = `<div class="search-item">No users found</div>`;
    } else {
      searchResults.innerHTML = users.map(u =>
        `<div class="search-item" onclick="goToProfile(${u.id}); searchResults.classList.remove('show'); searchInput.value='';">@${escapeHtml(u.username)}</div>`
      ).join('');
    }
    searchResults.classList.add('show');
  }, 250);
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.nav-search')) searchResults.classList.remove('show');
});

// ---------- HOME FEED ----------
async function renderHome() {
  const app = document.getElementById('app');
  let formHtml = '';
  if (currentUser) {
    formHtml = `
      <div class="card post-form">
        <textarea id="newPostContent" placeholder="What's on your mind, ${escapeHtml(currentUser.username)}?"></textarea>
        <button onclick="submitPost()">Post</button>
      </div>`;
  } else {
    formHtml = `<div class="card"><p>Please <a href="#" onclick="openAuthModal()">login</a> to post, like, comment, and follow.</p></div>`;
  }

  app.innerHTML = formHtml + `<div id="feed"></div>`;
  await loadFeed();
}

async function submitPost() {
  const content = document.getElementById('newPostContent').value;
  if (!content.trim()) return;
  const res = await fetch('/api/posts', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content })
  });
  if (res.ok) {
    document.getElementById('newPostContent').value = '';
    loadFeed();
  }
}

async function loadFeed() {
  const res = await fetch('/api/posts');
  const posts = await res.json();
  const feed = document.getElementById('feed');
  if (posts.length === 0) {
    feed.innerHTML = `<div class="empty-state">No posts yet. Be the first to share something!</div>`;
    return;
  }
  feed.innerHTML = posts.map(postCardHtml).join('');
}

function postCardHtml(post) {
  const initial = post.username.charAt(0).toUpperCase();
  const time = new Date(post.created_at).toLocaleString();
  const canDelete = currentUser && currentUser.id === post.user_id;
  return `
    <div class="card post-card" data-post-id="${post.id}">
      <div class="post-header">
        <div class="avatar">${initial}</div>
        <div>
          <div class="post-author" onclick="goToProfile(${post.user_id})">${escapeHtml(post.username)}</div>
          <div class="post-time">${time}</div>
        </div>
        ${canDelete ? `<button style="margin-left:auto;background:none;border:none;color:#e0245e;cursor:pointer;" onclick="deletePost(${post.id})">🗑</button>` : ''}
      </div>
      <div class="post-content">${escapeHtml(post.content)}</div>
      <div class="post-actions">
        <button class="${post.likedByMe ? 'liked' : ''}" onclick="toggleLike(${post.id})">
          ${post.likedByMe ? '❤️' : '🤍'} Like (${post.likeCount})
        </button>
        <button onclick="toggleComments(${post.id})">💬 Comment (${post.commentCount})</button>
      </div>
      <div class="comments-section" id="comments-${post.id}">
        <div class="comment-list" id="comment-list-${post.id}"></div>
        ${currentUser ? `
        <div class="comment-form">
          <input type="text" id="comment-input-${post.id}" placeholder="Write a comment...">
          <button onclick="submitComment(${post.id})">Send</button>
        </div>` : ''}
      </div>
    </div>
  `;
}

async function toggleLike(postId) {
  if (!currentUser) return openAuthModal();
  await fetch(`/api/posts/${postId}/like`, { method: 'POST' });
  loadFeed();
}

async function deletePost(postId) {
  if (!confirm('Delete this post?')) return;
  await fetch(`/api/posts/${postId}`, { method: 'DELETE' });
  loadFeed();
}

async function toggleComments(postId) {
  const section = document.getElementById(`comments-${postId}`);
  section.classList.toggle('show');
  if (section.classList.contains('show')) {
    const res = await fetch(`/api/posts/${postId}/comments`);
    const comments = await res.json();
    document.getElementById(`comment-list-${postId}`).innerHTML = comments.map(c =>
      `<div class="comment"><span class="comment-author">${escapeHtml(c.username)}</span>${escapeHtml(c.content)}</div>`
    ).join('') || '<div style="color:#888;font-size:13px;">No comments yet.</div>';
  }
}

async function submitComment(postId) {
  const input = document.getElementById(`comment-input-${postId}`);
  const content = input.value;
  if (!content.trim()) return;
  await fetch(`/api/posts/${postId}/comments`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content })
  });
  input.value = '';
  toggleComments(postId); // refresh
  document.getElementById(`comments-${postId}`).classList.add('show');
  loadFeed();
}

// ---------- PROFILE PAGE ----------
async function renderProfile(id) {
  const app = document.getElementById('app');
  app.innerHTML = `<div class="card empty-state">Loading...</div>`;
  const res = await fetch(`/api/users/${id}`);
  if (!res.ok) {
    app.innerHTML = `<div class="card empty-state">User not found</div>`;
    return;
  }
  const user = await res.json();
  const isMe = currentUser && currentUser.id === user.id;
  let followBtn = '';
  if (currentUser && !isMe) {
    const statusRes = await fetch(`/api/follow/${user.id}/status`);
    const status = await statusRes.json();
    followBtn = `<button class="follow-btn ${status.following ? 'following' : ''}" id="followBtn" onclick="toggleFollow(${user.id}, ${status.following})">
      ${status.following ? 'Following' : 'Follow'}
    </button>`;
  }

  const initial = user.username.charAt(0).toUpperCase();

  let bioSection = '';
  if (isMe) {
    bioSection = `
      <div class="bio-edit">
        <textarea id="bioInput" placeholder="Write a short bio...">${escapeHtml(user.bio || '')}</textarea>
        <button onclick="saveBio()">Save Bio</button>
      </div>`;
  } else {
    bioSection = `<p>${escapeHtml(user.bio || 'No bio yet.')}</p>`;
  }

  app.innerHTML = `
    <div class="card profile-header">
      <div class="profile-avatar">${initial}</div>
      <h2>${escapeHtml(user.username)}</h2>
      ${bioSection}
      <div class="profile-stats">
        <div><strong>${user.posts.length}</strong><span>Posts</span></div>
        <div><strong>${user.followers}</strong><span>Followers</span></div>
        <div><strong>${user.following}</strong><span>Following</span></div>
      </div>
      ${followBtn}
    </div>
    <div id="profileFeed"></div>
  `;

  const feed = document.getElementById('profileFeed');
  feed.innerHTML = user.posts.length
    ? user.posts.map(p => postCardHtml({ ...p, likedByMe: 0 })).join('')
    : `<div class="empty-state">No posts yet.</div>`;
}

async function toggleFollow(userId, currentlyFollowing) {
  if (!currentUser) return openAuthModal();
  const method = currentlyFollowing ? 'DELETE' : 'POST';
  await fetch(`/api/follow/${userId}`, { method });
  renderProfile(userId);
}

async function saveBio() {
  const bio = document.getElementById('bioInput').value;
  await fetch('/api/users/me', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bio })
  });
  renderProfile(currentUser.id);
}

// ---------- UTIL ----------
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

init();
