import express from 'express';
import { WebSocketServer } from 'ws';
import { nanoid } from 'nanoid';

const app = express();
app.use(express.static('client'));
const server = app.listen(3000, ()=> console.log('http://localhost:3000'));

const wss = new WebSocketServer({ noServer: true });
const rooms = new Map(); // roomId -> {clients:Set, history:[], undone:[]}

function getRoom(id){
  if(!rooms.has(id)) rooms.set(id, {clients:new Set(), history:[], undone:[]});
  return rooms.get(id);
}

server.on('upgrade', (req, sock, head)=>{
  if(req.url !== '/ws'){ sock.destroy(); return; }
  wss.handleUpgrade(req, sock, head, ws=> wss.emit('connection', ws, req));
});

wss.on('connection', (ws)=>{
  ws.id = nanoid();
  ws.roomId = 'default';
  ws.user = {id:ws.id, name:'Anon', color:'#888888'};

  ws.on('message', raw => {
    let msg; try{ msg = JSON.parse(raw); }catch{ return; }
    const type = msg.type;

    if(type==='join'){
      const room = getRoom(msg.roomId || 'default');
      // move user between rooms
      if(ws.roomId && rooms.has(ws.roomId)) rooms.get(ws.roomId).clients.delete(ws);
      ws.roomId = msg.roomId || 'default';
      ws.user = msg.user || ws.user;
      room.clients.add(ws);
      ws.send(JSON.stringify({type:'init', users:[...room.clients].map(c=>c.user), ops: room.history}));
      return;
    }

    if(type==='ping'){ ws.send(JSON.stringify({type:'pong', t: msg.t})); return; }

    const room = getRoom(ws.roomId);

    if(type==='cursor'){
      broadcast(room, {type:'cursor', user: ws.user, x: msg.x, y: msg.y}, ws);
      return;
    }

    if(type==='stroke_begin'){
      // buffer a new stroke in history
      room.history.push({ sid: msg.sid, color: msg.color, width: msg.width, user: ws.user, points: msg.points || [] });
      room.undone.length = 0;
      broadcast(room, {...msg, user: ws.user});
      return;
    }
    if(type==='stroke_point'){
      const s = room.history.at(-1);
      if(s){ (s.points ||= []).push(...(msg.points||[])); }
      broadcast(room, {...msg});
      return;
    }
    if(type==='stroke_end'){
      broadcast(room, {...msg});
      return;
    }
    if(type==='undo'){
      if(room.history.length){
        room.undone.push(room.history.pop());
        rebuild(room);
      }
      return;
    }
    if(type==='redo'){
      if(room.undone.length){
        room.history.push(room.undone.pop());
        rebuild(room);
      }
      return;
    }
  });

  ws.on('close', ()=>{
    const room = rooms.get(ws.roomId);
    if(room){ room.clients.delete(ws); }
  });
});

function broadcast(room, msg, except){
  const data = JSON.stringify(msg);
  for(const c of room.clients){
    if(c!==except && c.readyState===1) c.send(data);
  }
}
function rebuild(room){
  const data = JSON.stringify({type:'rebuild', ops: room.history});
  for(const c of room.clients){
    if(c.readyState===1) c.send(data);
  }
}
