
<?php
// COSC 436 Assignment 5 — Salma Ibrahim

require __DIR__ . '/vendor/autoload.php';

use Ratchet\MessageComponentInterface;
use Ratchet\ConnectionInterface;
use Ratchet\Server\IoServer;
use Ratchet\Http\HttpServer;
use Ratchet\WebSocket\WsServer;

class TicTacToe implements MessageComponentInterface
{
    private PDO $db;
    private array $names = [];
    private array $sockets = [];
    private array $active = [];

    private const LINES = [
        [0,1,2], [3,4,5], [6,7,8],
        [0,3,6], [1,4,7], [2,5,8],
        [0,4,8], [2,4,6]
    ];

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    private function execute($sql, $params = [])
    {
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
        return $stmt;
    }

    private function send($socket, $message)
    {
        if ($socket !== null) {
            $socket->send($message);
        }
    }

    private function lists()
    {
        return [
            'users' => $this->db->query(
                'SELECT screenname FROM users ORDER BY screenname'
            )->fetchAll(PDO::FETCH_ASSOC),

            'games' => $this->db->query(
                'SELECT `x-player`, `o-player` FROM players'
            )->fetchAll(PDO::FETCH_ASSOC)
        ];
    }

    private function broadcast()
    {
        $message = 'UPDATED-USER-LIST-AND-STATUS '
            . json_encode($this->lists());

        foreach ($this->sockets as $socket) {
            $this->send($socket, $message);
        }
    }

    private function remove($name)
    {
        $this->execute(
            'DELETE FROM players
             WHERE `x-player` = ? OR `o-player` = ?',
            [$name, $name]
        );
    }

    // Detect wins and early draws.
    private function result(array $board)
    {
        foreach (self::LINES as [$a, $b, $c]) {
            if ($board[$a] !== '' &&
                $board[$a] === $board[$b] &&
                $board[$a] === $board[$c]) {
                return $board[$a];
            }
        }

        foreach (['X', 'O'] as $symbol) {
            foreach (self::LINES as $line) {
                $possible = true;

                foreach ($line as $i) {
                    if ($board[$i] !== '' &&
                        $board[$i] !== $symbol) {
                        $possible = false;
                        break;
                    }
                }

                if ($possible) {
                    return null;
                }
            }
        }

        return 'D';
    }

    private function finish($game, $result)
    {
        $this->remove($game->x);

        unset(
            $this->active[$game->x],
            $this->active[$game->o]
        );

        $this->broadcast();

        $message = 'END-GAME ' . $result;

        if ($result === 'X') {
            $message .= ' ' . $game->x;
        } elseif ($result === 'O') {
            $message .= ' ' . $game->o;
        }

        foreach ([$game->x, $game->o] as $name) {
            $this->send(
                $this->sockets[$name] ?? null,
                $message
            );
        }
    }

    public function onOpen(ConnectionInterface $conn)
    {
        echo "Client connected: {$conn->resourceId}\n";
    }

    public function onMessage(ConnectionInterface $conn, $msg)
    {
        try {
            $this->handle($conn, (string)$msg);
        } catch (Throwable $e) {
            error_log($e->getMessage());

            $this->send(
                $conn,
                'ERROR Database or server error. Please retry.'
            );
        }
    }

    private function handle($conn, $message)
    {
        $parts = preg_split('/\s+/', trim($message));
        $cmd = array_shift($parts);
        $name = $this->names[$conn->resourceId] ?? null;

        // LOGIN
        if ($cmd === 'LOGIN') {
            $newName = implode(' ', $parts);

            if ($name !== null ||
                !preg_match('/^[A-Za-z0-9_-]{1,25}$/', $newName)) {
                return $this->send(
                    $conn,
                    'LOGIN-ERROR Use 1-25 letters, numbers, underscores or hyphens.'
                );
            }

            try {
                $this->execute(
                    'INSERT INTO users (screenname) VALUES (?)',
                    [$newName]
                );
            } catch (PDOException $e) {
                if (($e->errorInfo[1] ?? null) == 1062) {
                    return $this->send(
                        $conn,
                        'screenname-unavailable'
                    );
                }

                throw $e;
            }

            $this->names[$conn->resourceId] = $newName;
            $this->sockets[$newName] = $conn;

            $this->send(
                $conn,
                'LOGIN-OK ' . json_encode($this->lists())
            );

            $this->broadcast();
            return;
        }

        // Authenticate player commands.
        if (!$name || ($parts[0] ?? null) !== $name) {
            return $this->send(
                $conn,
                'ERROR Invalid player identity.'
            );
        }

        // NEW-GAME
        if ($cmd === 'NEW-GAME') {
            $symbol = $parts[1] ?? '';

            if (isset($this->active[$name]) ||
                !in_array($symbol, ['X', 'O'], true)) {
                return $this->send(
                    $conn,
                    'ERROR Cannot create this game.'
                );
            }

            $col = $symbol === 'X' ? 'x-player' : 'o-player';

            foreach ($this->lists()['games'] as $game) {
                if ($game[$col] === $name) {
                    return $this->send(
                        $conn,
                        'ERROR You already have a game with that symbol.'
                    );
                }
            }

            $this->execute(
                'INSERT INTO players (`x-player`, `o-player`)
                 VALUES (?, ?)',
                $symbol === 'X' ? [$name, ''] : ['', $name]
            );

            $this->broadcast();
            return;
        }

        // JOIN
        if ($cmd === 'JOIN') {
            $opponent = $parts[1] ?? '';
            $choice = $parts[2] ?? '';

            if ($name === $opponent ||
                isset($this->active[$name]) ||
                isset($this->active[$opponent]) ||
                !isset($this->sockets[$opponent])) {
                return $this->send(
                    $conn,
                    'ERROR That game is unavailable.'
                );
            }

            $waiting = null;

            foreach ($this->lists()['games'] as $game) {
                if (
                    ($game['x-player'] === $opponent &&
                     $game['o-player'] === '' &&
                     ($choice === '' || $choice === 'O'))
                    ||
                    ($game['o-player'] === $opponent &&
                     $game['x-player'] === '' &&
                     ($choice === '' || $choice === 'X'))
                ) {
                    $waiting = $game;
                    break;
                }
            }

            if (!$waiting) {
                return $this->send(
                    $conn,
                    'ERROR That game is unavailable.'
                );
            }

            $x = $waiting['x-player'] ?: $name;
            $o = $waiting['o-player'] ?: $name;

            $this->db->beginTransaction();

            try {
                $this->remove($name);
                $this->remove($opponent);

                $this->execute(
                    'INSERT INTO players (`x-player`, `o-player`)
                     VALUES (?, ?)',
                    [$x, $o]
                );

                $this->db->commit();
            } catch (Throwable $e) {
                $this->db->rollBack();
                throw $e;
            }

            $game = (object)[
                'x' => $x,
                'o' => $o,
                'board' => array_fill(0, 9, ''),
                'turn' => 'X',
                'outcome' => null
            ];

            $this->active[$x] = $game;
            $this->active[$o] = $game;

            $this->broadcast();

            foreach ([$x, $o] as $player) {
                $this->send(
                    $this->sockets[$player],
                    "PLAY $x $o"
                );
            }

            return;
        }

        // MOVE
        if ($cmd === 'MOVE') {
            $game = $this->active[$name] ?? null;
            $cell = $parts[1] ?? '';

            if (!preg_match('/^[1-9]$/', $cell)) {
                return $this->send($conn, 'ERROR Invalid move.');
            }

            $i = (int)$cell - 1;

            if (!$game ||
                $game->outcome !== null ||
                $game->board[$i] !== '' ||
                $name !== (
                    $game->turn === 'X' ? $game->x : $game->o
                )) {
                return $this->send($conn, 'ERROR Invalid move.');
            }

            $game->board[$i] = $game->turn;
            $game->outcome = $this->result($game->board);

            $game->turn = $game->turn === 'X' ? 'O' : 'X';

            $opponent = $name === $game->x
                ? $game->o : $game->x;

            $this->send($conn, "MOVE-OK $cell");

            $this->send(
                $this->sockets[$opponent] ?? null,
                "MOVE $cell"
            );

            // Server independently determines the game outcome.
            if ($game->outcome !== null) {
                $this->finish($game, $game->outcome);
            }

            return;
        }

        // Compatibility with the existing client protocol.
        if ($cmd === 'END-GAME') {
            $game = $this->active[$name] ?? null;

            if ($game && $game->outcome !== null) {
                $this->finish($game, $game->outcome);
            }
        }
    }

    public function onClose(ConnectionInterface $conn)
    {
        $name = $this->names[$conn->resourceId] ?? null;

        if ($name === null) {
            return;
        }

        unset(
            $this->names[$conn->resourceId],
            $this->sockets[$name]
        );

        try {
            $game = $this->active[$name] ?? null;

            if ($game) {
                $opponent = $name === $game->x
                    ? $game->o : $game->x;

                unset(
                    $this->active[$game->x],
                    $this->active[$game->o]
                );

                $this->send(
                    $this->sockets[$opponent] ?? null,
                    'END-GAME A Opponent disconnected'
                );
            }

            $this->remove($name);

            $this->execute(
                'DELETE FROM users WHERE screenname = ?',
                [$name]
            );

            $this->broadcast();
        } catch (Throwable $e) {
            error_log($e->getMessage());
        }
    }

    public function onError(
        ConnectionInterface $conn,
        Exception $e
    ) {
        error_log($e->getMessage());
        $conn->close();
    }
}

// Load database configuration.
$config = parse_ini_file(__DIR__ . '/.env', false, INI_SCANNER_RAW);

if ($config === false) {
    exit("Missing .env configuration.\n");
}

$host = $config['DB_HOST'] ?? '127.0.0.1';
$database = $config['DB_NAME'] ?? '436db_lab5';
$user = $config['DB_USER'] ?? '436_mysql_user';
$password = $config['DB_PASSWORD'] ?? '';
$port = (int)($config['WS_PORT'] ?? 3002);

// Prevent accidental access to Assignment 4's database.
if ($database !== '436db_lab5') {
    exit("Assignment 5 requires database 436db_lab5.\n");
}

$db = new PDO(
    "mysql:host=$host;dbname=$database;charset=utf8mb4",
    $user,
    $password,
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false
    ]
);

// Clear old sessions in Assignment 5's dedicated database.
$db->exec('DELETE FROM players');
$db->exec('DELETE FROM users');

$server = IoServer::factory(
    new HttpServer(
        new WsServer(
            new TicTacToe($db)
        )
    ),
    $port,
    '0.0.0.0'
);

echo "Connected to MySQL.\n";
echo "PHP WebSocket server running on port $port\n";

$server->run();
