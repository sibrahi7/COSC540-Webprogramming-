// COSC 436 Assignment 4 — Salma Ibrahim
'use strict';
require('dotenv').config();
const express = require('express');
const http = require('http');
const {Server} = require('socket.io');
const mysql = require('mysql2/promise');
const db = mysql.createPool({host:process.env.DB_HOST || '127.0.0.1',user:process.env.DB_USER || '436_mysql_user',password:process.env.DB_PASSWORD,database:process.env.DB_NAME || '436db'});
const app=express(), server=http.createServer(app), io=new Server(server);
for(const file of ['index.html','style.css','client.js']) app.get(file==='index.html'?'/':'/'+file,(_,res)=>res.sendFile(__dirname+'/'+file));
const sockets=new Map(), active=new Map();
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function result(b){for(const [a,c,d] of lines) if(b[a]&&b[a]===b[c]&&b[a]===b[d]) return b[a]; return ['X','O'].some(s=>lines.some(l=>l.every(i=>!b[i]||b[i]===s)))?null:'D';}
const send=(s,m)=>s?.emit('message',m);
async function lists(){const [users]=await db.query('SELECT screenname FROM users ORDER BY screenname');const [games]=await db.query('SELECT `x-player`, `o-player` FROM players');return {users,games};}
async function broadcast(){const m='UPDATED-USER-LIST-AND-STATUS '+JSON.stringify(await lists());for(const s of sockets.values()) send(s,m);}
async function remove(n,conn=db){await conn.execute('DELETE FROM players WHERE `x-player`=? OR `o-player`=?',[n,n]);}
async function finish(g,r){await remove(g.x);active.delete(g.x);active.delete(g.o);await broadcast();for(const n of [g.x,g.o]) send(sockets.get(n),'END-GAME '+r+(r==='X'?' '+g.x:r==='O'?' '+g.o:''));}
// Serialize all state changes, including joins from different browsers.
let queue=Promise.resolve();function enqueue(fn,s){queue=queue.then(fn).catch(e=>{console.error(e);send(s,'ERROR Database or server error. Please retry.');});}
async function handle(s,m){if(typeof m!=='string')return;const [cmd,...args]=m.trim().split(/\s+/);const n=s.data.name;const error=t=>send(s,'ERROR '+t);
if(cmd==='LOGIN') {const name=args.join(' ');if(n||! /^[A-Za-z0-9_-]{1,25}$/.test(name))return send(s,'LOGIN-ERROR Use 1–25 letters, numbers, underscores or hyphens.');try{await db.execute('INSERT INTO users (screenname) VALUES (?)',[name]);}catch(e){if(e.code==='ER_DUP_ENTRY')return send(s,'screenname-unavailable');throw e;}s.data.name=name;sockets.set(name,s);send(s,'LOGIN-OK '+JSON.stringify(await lists()));await broadcast();return;}
if(!n||args[0]!==n)return error('Invalid player identity.');
if(cmd==='NEW-GAME'){const symbol=args[1];if(active.has(n)||!['X','O'].includes(symbol))return error('Cannot create this game.');const {games}=await lists();const col=symbol==='X'?'x-player':'o-player';if(games.some(g=>g[col]===n))return error('You already have a game with that symbol.');await db.execute('INSERT INTO players (`x-player`,`o-player`) VALUES (?,?)',symbol==='X'?[n,'']:['',n]);await broadcast();}
else if(cmd==='JOIN'){const opponent=args[1], choice=args[2];if(n===opponent||active.has(n)||active.has(opponent)||!sockets.has(opponent))return error('That game is unavailable.');const {games}=await lists();const waiting=games.find(g=>(g['x-player']===opponent&&!g['o-player']&&(!choice||choice==='O'))||(g['o-player']===opponent&&!g['x-player']&&(!choice||choice==='X')));if(!waiting)return error('That game is unavailable.');const x=waiting['x-player']||n,o=waiting['o-player']||n;const c=await db.getConnection();try{await c.beginTransaction();await remove(n,c);await remove(opponent,c);await c.execute('INSERT INTO players (`x-player`,`o-player`) VALUES (?,?)',[x,o]);await c.commit();}catch(e){await c.rollback();throw e;}finally{c.release();}const g={x,o,b:Array(9).fill(''),turn:'X',outcome:null};active.set(x,g);active.set(o,g);await broadcast();for(const p of [x,o])send(sockets.get(p),`PLAY ${x} ${o}`);}
else if(cmd==='MOVE'){const g=active.get(n),i=Number(args[1])-1;if(!g||g.outcome||!Number.isInteger(i)||i<0||i>8||g.b[i]||n!==(g.turn==='X'?g.x:g.o))return error('Invalid move.');const symbol=g.turn;g.b[i]=symbol;g.outcome=result(g.b);g.turn=symbol==='X'?'O':'X';send(s,`MOVE-OK ${i+1}`);send(sockets.get(n===g.x?g.o:g.x),`MOVE ${i+1}`);}
else if(cmd==='END-GAME'){const g=active.get(n);if(g&&g.outcome)await finish(g,g.outcome);}
}
io.on('connection',s=>{s.on('message',m=>enqueue(()=>handle(s,m),s));s.on('disconnect',()=>enqueue(async()=>{const n=s.data.name;if(!n)return;const g=active.get(n);sockets.delete(n);if(g){active.delete(g.x);active.delete(g.o);await remove(n);send(sockets.get(n===g.x?g.o:g.x),'END-GAME A Opponent disconnected');}else await remove(n);await db.execute('DELETE FROM users WHERE screenname=?',[n]);await broadcast();}));});
(async()=>{await db.query('SELECT 1'); // This database is dedicated to a single game server; sessions do not survive restart.
await db.query('DELETE FROM players');await db.query('DELETE FROM users');server.listen(process.env.PORT||3000,()=>console.log('Connected to MySQL. Server running on port '+(process.env.PORT||3000)));})().catch(e=>{console.error(e);process.exit(1);});
