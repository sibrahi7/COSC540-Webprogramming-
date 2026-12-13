
// COSC 436 Assignment 5 — Salma Ibrahim
'use strict';

const $ = id => document.getElementById(id);

const socket = new WebSocket(
    `ws://${window.location.hostname}:3002`
);

let name = '';
let pending = false;
let game = null;
let data = { users: [], games: [] };
let scores = { W: 0, L: 0, D: 0 };

const send = message => {
    if (socket.readyState === WebSocket.OPEN) {
        socket.send(message);
    }
};

const panel = document.createElement('section');
panel.hidden = true;

panel.innerHTML = `
    <h3>Game board</h3>
    <p id="gameInfo"></p>
    <p id="turnInfo" aria-live="polite"></p>
    <div id="board" style="
        display:grid;
        grid-template-columns:repeat(3,minmax(65px,95px));
        gap:8px;
        justify-content:center">
    </div>
    <p id="gameResult" role="status"></p>
    <p id="scores"></p>
`;

$('roomMessage').before(panel);
panel.after($('newGameBtn'), $('symbolChoice'));

function render() {
    if (!game) return;

    panel.hidden = false;

    $('gameInfo').textContent =
        `X: ${game.x} | O: ${game.o}`;

    $('turnInfo').textContent = game.done
        ? 'Game over'
        : `Turn: ${game.turn} — ${
            game.turn === 'X' ? game.x : game.o
        }`;

    $('scores').textContent =
        `Session — Wins: ${scores.W} | ` +
        `Losses: ${scores.L} | Draws: ${scores.D}`;

    $('board').replaceChildren();

    game.b.forEach((symbol, i) => {
        const button = document.createElement('button');

        button.type = 'button';
        button.textContent = symbol || '·';

        button.style.cssText =
            'height:85px;font-size:32px;margin:0';

        button.setAttribute(
            'aria-label',
            `Cell ${i + 1}: ${symbol || 'empty'}`
        );

        button.disabled =
            !!symbol ||
            game.done ||
            game.pending ||
            game.turn !== game.me;

        button.onclick = () => {
            game.pending = true;
            render();
            send(`MOVE ${name} ${i + 1}`);
        };

        $('board').append(button);
    });
}

function updateList(d) {
    data = d;

    const playing =
        d.games.some(g =>
            g['x-player'] &&
            g['o-player'] &&
            [g['x-player'], g['o-player']].includes(name)
        ) || !!(game && !game.done);

    const waitingX = d.games.some(g =>
        g['x-player'] === name && !g['o-player']
    );

    const waitingO = d.games.some(g =>
        g['o-player'] === name && !g['x-player']
    );

    const busy = new Set();

    $('playersList').replaceChildren();
    $('idleList').replaceChildren();

    for (const g of d.games) {
        const tr = document.createElement('tr');

        for (const [col, other, symbol] of [
            ['x-player', 'o-player', 'X'],
            ['o-player', 'x-player', 'O']
        ]) {
            const td = document.createElement('td');

            if (g[col]) {
                td.textContent = g[col];
                busy.add(g[col]);
            } else {
                const button = document.createElement('button');

                button.textContent = 'JOIN';
                button.disabled = playing || g[other] === name;

                button.onclick = () => {
                    send(`JOIN ${name} ${g[other]} ${symbol}`);
                };

                td.append(button);
            }

            tr.append(td);
        }

        $('playersList').append(tr);
    }

    if (!d.games.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');

        td.colSpan = 2;
        td.textContent = 'No games created yet.';

        tr.append(td);
        $('playersList').append(tr);
    }

    for (const user of d.users.filter(
        u => !busy.has(u.screenname)
    )) {
        const li = document.createElement('li');
        li.textContent = user.screenname;
        $('idleList').append(li);
    }

    if (!$('idleList').children.length) {
        const li = document.createElement('li');
        li.textContent = 'No idle players.';
        $('idleList').append(li);
    }

    $('newGameBtn').disabled =
        playing || (waitingX && waitingO);

    $('chooseX').disabled = playing || waitingX;
    $('chooseO').disabled = playing || waitingO;

    if ($('newGameBtn').disabled) {
        $('symbolChoice').hidden = true;
        $('newGameBtn').hidden = false;
    }
}

$('newGameBtn').onclick = () => {
    $('newGameBtn').hidden = true;
    $('symbolChoice').hidden = false;
};

for (const symbol of ['X', 'O']) {
    $('choose' + symbol).onclick = () => {
        $('symbolChoice').hidden = true;
        $('newGameBtn').hidden = false;

        send(`NEW-GAME ${name} ${symbol}`);
    };
}

function login() {
    if (pending ||
        socket.readyState !== WebSocket.OPEN) {
        return;
    }

    const n = $('screenName').value.trim();

    if (!/^[A-Za-z0-9_-]{1,25}$/.test(n)) {
        $('loginError').textContent =
            'Use 1–25 letters, numbers, underscores or hyphens.';
        return;
    }

    name = n;
    pending = true;

    $('loginError').textContent = '';
    $('loginBtn').disabled = true;

    send('LOGIN ' + n);
}

$('loginBtn').disabled = true;
$('loginBtn').onclick = login;

$('screenName').onkeydown = e => {
    if (e.key === 'Enter') login();
};

$('howToPlayBtn').onclick = () => {
    $('instructions').hidden = false;
    $('closeInstructions').focus();
};

$('closeInstructions').onclick = () => {
    $('instructions').hidden = true;
    $('howToPlayBtn').focus();
};

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        $('instructions').hidden = true;
    }
});

socket.addEventListener('open', () => {
    $('loginBtn').disabled = false;
    $('loginError').textContent = '';
});

socket.addEventListener('message', event => {
    const message = event.data;
    const [cmd, ...a] = message.split(' ');
    const payload = a.join(' ');

    if (cmd === 'LOGIN-OK') {
        pending = false;
        game = null;
        scores = { W: 0, L: 0, D: 0 };

        $('loginSection').hidden = true;
        $('gameRoom').hidden = false;
        $('welcomeMessage').textContent = 'Welcome, ' + name;

        updateList(JSON.parse(payload));

    } else if (
        cmd === 'screenname-unavailable' ||
        cmd === 'LOGIN-ERROR'
    ) {
        pending = false;
        $('loginBtn').disabled = false;

        $('loginError').textContent =
            cmd === 'screenname-unavailable'
                ? 'That name is taken.'
                : payload;

    } else if (
        cmd === 'UPDATED-USER-LIST-AND-STATUS'
    ) {
        updateList(JSON.parse(payload));

    } else if (cmd === 'PLAY') {
        game = {
            x: a[0],
            o: a[1],
            me: name === a[0] ? 'X' : 'O',
            b: Array(9).fill(''),
            turn: 'X',
            done: false,
            pending: false
        };

        $('gameResult').textContent = '';
        $('roomMessage').textContent = '';

        render();
        updateList(data);

    } else if (
        (cmd === 'MOVE' || cmd === 'MOVE-OK') &&
        game && !game.done
    ) {
        const i = Number(a[0]) - 1;

        game.b[i] = game.turn;
        game.turn = game.turn === 'X' ? 'O' : 'X';
        game.pending = false;

        render();

    } else if (cmd === 'END-GAME' && game && !game.done) {
        game.done = true;
        game.pending = false;

        const result = a[0];

        if (result === 'D') {
            scores.D++;
        } else if (result === 'X' || result === 'O') {
            scores[result === game.me ? 'W' : 'L']++;
        }

        $('gameResult').textContent =
            result === 'D'
                ? 'Draw! Neither player can win.'
                : result === 'A'
                    ? 'Game ended: opponent disconnected.'
                    : `${a[1]} wins as ${result}!`;

        render();
        updateList(data);

    } else if (cmd === 'ERROR') {
        $('roomMessage').textContent = payload;

        if (pending) {
            pending = false;
            $('loginBtn').disabled = false;
            $('loginError').textContent = payload;
        }

        if (game && !game.done) {
            game.pending = false;
            render();
        }
    }
});

socket.addEventListener('close', () => {
    name = '';
    pending = false;
    game = null;

    panel.hidden = true;

    $('loginSection').hidden = false;
    $('gameRoom').hidden = true;
    $('loginBtn').disabled = true;

    $('loginError').textContent =
        'Disconnected. Refresh the page to reconnect.';
});

socket.addEventListener('error', () => {
    $('loginError').textContent =
        'Cannot connect to PHP WebSocket server.';
});
