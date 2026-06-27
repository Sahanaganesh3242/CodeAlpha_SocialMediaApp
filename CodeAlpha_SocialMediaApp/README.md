# CodeAlpha Social Media App

A mini social media platform built for **CodeAlpha Full Stack Development Internship — Task 2**.

## Features
- User registration & login (passwords hashed with bcrypt)
- User profiles with editable bio
- Create, view, and delete posts
- Like / unlike posts
- Comment on posts
- Follow / unfollow other users
- Search for users by username

## Tech Stack
- **Frontend:** HTML, CSS, JavaScript (vanilla, no framework)
- **Backend:** Node.js + Express.js
- **Database:** Lightweight JSON file storage (`database.json`) — no native build tools required, runs anywhere Node.js runs
- **Auth:** express-session + bcryptjs for password hashing

## How to Run

1. Install dependencies:
   ```
   npm install
   ```

2. Start the server:
   ```
   npm start
   ```

3. Open your browser at:
   ```
   http://localhost:3000
   ```

4. Register a new account, then start posting, liking, commenting, and following!

## Project Structure
```
CodeAlpha_SocialMediaApp/
├── server.js          # Express server & all API routes
├── db.js              # Simple JSON file database helper
├── package.json
├── public/
│   ├── index.html     # Single-page app shell
│   ├── css/style.css  # Styling
│   └── js/app.js      # Frontend logic (auth, feed, profile, etc.)
└── database.json      # Auto-created on first run (stores all data)
```

## Notes for Submission
- Push this folder to a GitHub repo named **CodeAlpha_SocialMediaApp**
- Record a short video walking through registration, posting, liking, commenting, and following
- Share the GitHub repo link in your LinkedIn post tagging @CodeAlpha
- Submit the repo link via the official Submission Form
