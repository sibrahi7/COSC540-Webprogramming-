=# COSC 436 — Assignment 5
## Web-Based Multiplayer Tic-Tac-Toe

**Developer:** Salma Ibrahim  
**University:** Eastern Michigan University  
**Course:** COSC 436 — Web Programming  
**Assignment:** 5

## Hosted Application

http://3.93.180.4:3001

WebSocket endpoint: ws://3.93.180.4:3002

## Project Overview

This application is a real-time, web-based multiplayer Tic-Tac-Toe game developed using PHP, MySQL, and PHP WebSockets. It is a redesigned implementation of Assignment 4, replacing Node.js and Socket.IO with PHP and Ratchet WebSockets while preserving the original game functionality.

## Technologies Used

- PHP
- MySQL
- Ratchet PHP WebSockets
- PDO MySQL
- HTML5
- CSS3
- JavaScript Native WebSocket API
- Composer
- AWS EC2
- Linux systemd

## Implemented Features

- Unique screen-name registration.
- Duplicate screen-name prevention.
- Real-time multiplayer communication.
- Waiting and active player management.
- Idle player tracking.
- Multiple waiting games with different symbols.
- Prevention of self-joining and duplicate waiting games.
- Automatic removal of redundant waiting games.
- X always takes the first turn.
- Server-side move validation.
- Win and loss detection.
- Early draw detection before all nine cells are occupied.
- Session-based wins, losses, and draws scoreboard.
- Finished game board remains visible.
- Disconnected player cleanup.
- Responsive user interface.

## Project Files

| File | Description |
|---|---|
| server.php | PHP WebSocket server and game logic |
| router.php | HTTP router for frontend resources |
| client.js | Native WebSocket client and interface logic |
| index.html | Application interface |
| style.css | Application styling |
| database.sql | MySQL database schema |
| composer.json | PHP dependency configuration |
| composer.lock | Locked dependency versions |
| .env.example | Database configuration template |
| README.md | Project documentation |

## Database

Assignment 5 uses a dedicated MySQL database named `436db_lab5`.

The `users` table stores screen names and registration timestamps. The `players` table stores waiting and active player pairings.

The database is separate from Assignment 4 to prevent interference between the two applications.

## Installation and Execution

1. Install PHP, Composer, MySQL, and the PDO MySQL extension.
2. Run `composer install --no-dev`.
3. Import the database schema using `mysql -u root -p < database.sql`.
4. Grant the application database user SELECT, INSERT, UPDATE, and DELETE permissions on `436db_lab5`.
5. Copy `.env.example` to `.env` and configure valid MySQL credentials.
6. Start the WebSocket server using `php server.php`.
7. In a separate terminal, start the HTTP server using `php -S 127.0.0.1:3001 router.php`.
8. Open http://127.0.0.1:3001 in two browser windows.

## Early Draw Detection

The PHP server evaluates all eight possible winning lines after every valid move. A draw is declared immediately when neither X nor O has any remaining potential winning line, even if empty cells remain.

This functionality was successfully tested locally with eight moves and one empty cell.

## Testing

The following functionality was successfully demonstrated during local testing:

- Multiplayer gameplay
- MySQL connectivity
- PHP WebSocket communication
- Win and loss detection
- Standard draw detection
- Early draw detection with an empty cell
- Session scoreboard
- Finished board retention
- Return of players to the idle list

Additional validation rules are implemented in the server.

Composer security auditing reported no security vulnerability advisories during installation.

## AWS Deployment

The application is deployed on an Ubuntu AWS EC2 instance.

- HTTP website port: 3001
- PHP WebSocket port: 3002
- Database: 436db_lab5
- Website service: lab5-web.service
- WebSocket service: lab5-websocket.service

Both services are configured through systemd for automatic startup. Assignment 4 operates independently on port 3000.

The deployment uses HTTP and unencrypted WebSockets for coursework demonstration purposes. It is not intended as a production-grade deployment.

## AI Assistance Disclosure

ChatGPT was used to assist with converting the Node.js implementation into PHP, implementing native WebSocket communication, debugging, database configuration, deployment commands, and documentation. I configured the development environment, integrated the code, performed local functional testing, and deployed the application to AWS.

## Author

Salma Ibrahim  
Eastern Michigan University  
Fall 2026