export function initCanvas(canvas, getToolState, ws, cursorsLayer){
  const ctx = canvas.getContext('2d');
  let W=0,H=0;
  let drawing=false;
  let currentStroke=null;
  let pointQueue=[];
  let lastSent=0;

  const cursors = new Map();
  function upsertCursor(u,x,y){
    let el = cursors.get(u.id);
    if(!el){
      el = document.createElement('div');
      el.className='cursor';
      el.style.border=`1px solid ${u.color}`;
      el.style.color = '#fff';
      el.textContent = u.name;
      cursorsLayer.appendChild(el);
      cursors.set(u.id, el);
    }
    el.style.left = x+'px'; el.style.top = y+'px';
  }
  ws.on('cursor', ({user,x,y})=> upsertCursor(user,x,y));
  ws.on('rebuild', ({ops})=> redrawAll(ops));
  ws.on('stroke_begin', s => drawStrokeBegin(s));
  ws.on('stroke_point', s => drawStrokePoints(s));
  ws.on('stroke_end', s => drawStrokeEnd(s));

  function clear(){ ctx.fillStyle='#111827'; ctx.fillRect(0,0,W,H); }

  function redrawAll(ops){
    clear();
    for(const s of ops){
      drawStrokeBegin(s);
      if(s.points && s.points.length) drawStrokePoints({sid:s.sid,points:s.points});
      drawStrokeEnd({sid:s.sid});
    }
  }

  function drawStrokeBegin(s){
    ctx.lineJoin='round'; ctx.lineCap='round';
    ctx.strokeStyle=s.color; ctx.lineWidth=s.width;
    ctx.beginPath();
    ctx.moveTo(s.points[0].x, s.points[0].y);
  }
  function drawStrokePoints({sid,points}){
    for(const p of points){ ctx.lineTo(p.x,p.y); }
    ctx.stroke();
  }
  function drawStrokeEnd({sid}){ ctx.closePath(); }

  function sendBatchedPoints(){
    const now = performance.now();
    if(now - lastSent < 16) return;
    lastSent = now;
    if(pointQueue.length){
      ws.send({type:'stroke_point', points: pointQueue.splice(0)});
    }
    requestAnimationFrame(sendBatchedPoints);
  }
  requestAnimationFrame(sendBatchedPoints);

  function pointerPos(e){
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (W/r.width);
    const y = (e.clientY - r.top) * (H/r.height);
    return {x,y};
  }

  function start(e){
    drawing=true;
    const {tool,color,width,user} = getToolState();
    const p = pointerPos(e);
    currentStroke = { sid: crypto.randomUUID(), color, width, tool, user, points:[p]};
    if(tool==='eraser'){ ctx.globalCompositeOperation='destination-out'; ctx.lineWidth=width; ctx.beginPath(); ctx.moveTo(p.x,p.y); }
    else { ctx.globalCompositeOperation='source-over'; drawStrokeBegin(currentStroke); }
    ws.send({type:'stroke_begin', ...currentStroke});
  }
  function move(e){
    const p = pointerPos(e);
    ws.throttledCursor(p.x,p.y);
    if(!drawing) return;
    currentStroke.points.push(p);
    pointQueue.push(p);
    if(currentStroke.tool==='eraser'){ ctx.lineTo(p.x,p.y); ctx.stroke(); }
    else { ctx.lineTo(p.x,p.y); ctx.stroke(); }
  }
  function end(e){
    if(!drawing) return;
    drawing=false;
    ws.send({type:'stroke_end', sid: currentStroke.sid});
    currentStroke=null;
  }

  canvas.addEventListener('pointerdown', start);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointerleave', end);

  function resize(){
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    W = Math.floor(rect.width * dpr);
    H = Math.floor(rect.height * dpr);
    canvas.width = W; canvas.height = H;
    canvas.style.width = '100%'; canvas.style.height = '100%';
    clear();
    ws.send({type:'cursor', x:0, y:0}); // nudge for others to resend rebuild if needed
  }

  return { api:{resize}, redrawAll };
}
