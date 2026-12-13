# COSC 436 - Assignment 4
## Multiplayer Tic-Tac-Toe

Developer: Salma Ibrahim
Eastern Michigan University
Fall 2026

## Technologies
Node.js, Express.js, Socket.IO, MySQL,
HTML, CSS and JavaScript.

## Features
- Real-time multiplayer gameplay
- Unique username validation
- Waiting and idle player management
- Multiple waiting games as X and O
- Self-joining prevention
- Automatic turn management
- Win and loss detection
- Efficient early draw detection
- Session scoreboard

## Early Draw Detection
The algorithm examines all eight possible winning
lines and declares a draw as soon as neither
player can complete a winning line, even if
empty cells remain.

## Installation
1. Install Node.js and MySQL.
2. Import database.sql using an authorized MySQL account.
3. Run npm ci.
4. Copy .env.example to .env.
5. Configure database credentials.
6. Run npm start.
7. Open http://localhost:3000.

## Local Testing
All major gameplay tests passed, including
duplicate usernames, win detection, early draw
detection and multiple waiting games.

## Deployment
AWS EC2 public URL: http://3.93.180.4:3000
