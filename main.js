import { initCanvas } from './canvas.js';
import { WS } from './websocket.js';

const qs = s=>document.querySelector(s);
const board = qs('#board');
const colorEl = qs('#color');
const sizeEl = qs('#size');
const brushBtn = qs('#tool-brush');
const eraserBtn = qs('#tool-eraser');
const undoBtn = qs('#undo');
const redoBtn = qs('#redo');
const roomEl = qs('#room');
const joinBtn = qs('#switch-room');
const latencyEl = qs('#latency');
const userInfo = qs('#userInfo');
const cursorsLayer = qs('#cursors');

const user = {
  id: crypto.randomUUID(),
  name: 'User-' + Math.floor(Math.random()*1000),
  color: '#'+Math.floor(Math.random()*0xFFFFFF).toString(16).padStart(6,'0')
};

userInfo.textContent = `You are ${user.name}`;

let tool = 'brush';
brushBtn.onclick = ()=>{tool='brush';brushBtn.classList.add('active');eraserBtn.classList.remove('active')};
eraserBtn.onclick = ()=>{tool='eraser';eraserBtn.classList.add('active');brushBtn.classList.remove('active')};

const ws = new WS(latencyEl);
let roomId = roomEl.value;

const { api, redrawAll } = initCanvas(board, () => ({
  color: tool==='eraser' ? '#111827' : colorEl.value,
  width: parseInt(sizeEl.value,10),
  tool,
  user
}), ws, cursorsLayer);

function joinRoom() {
  ws.connect(roomId, user, (init) => {
    redrawAll(init.ops || []);
  });
}
joinBtn.onclick = ()=>{
  roomId = roomEl.value.trim() || 'default';
  joinRoom();
};

undoBtn.onclick = ()=> ws.send({type:'undo'});
redoBtn.onclick = ()=> ws.send({type:'redo'});

window.addEventListener('resize', ()=> api.resize());
api.resize();
joinRoom();
