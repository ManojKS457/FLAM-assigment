export class WS{
  constructor(latencyEl){
    this.handlers = {};
    this.socket = null;
    this.latencyEl = latencyEl;
    this._cursorStamp = 0;
  }
  on(type, fn){ (this.handlers[type] ||= []).push(fn); }
  emit(msg){ (this.handlers[msg.type]||[]).forEach(f=>f(msg)); }
  connect(roomId, user, onInit){
    if(this.socket){ this.socket.close(); }
    const url = (location.protocol==='https:'?'wss':'ws')+'://'+location.host+'/ws';
    this.socket = new WebSocket(url);
    this.socket.onopen = ()=>{
      this.send({type:'join', roomId, user});
    };
    this.socket.onmessage = (ev)=>{
      const msg = JSON.parse(ev.data);
      if(msg.type==='init'){ onInit && onInit(msg); }
      else if(msg.type==='pong'){ const rtt = performance.now() - msg.t; this.latencyEl.textContent = `RTT ${Math.round(rtt)}ms`; }
      else { this.emit(msg); }
    };
    this._pinger = setInterval(()=>{ this.send({type:'ping', t: performance.now()}); }, 2000);
  }
  send(obj){ this.socket && this.socket.readyState===1 && this.socket.send(JSON.stringify(obj)); }
  throttledCursor(x,y){
    const now = performance.now();
    if(now - this._cursorStamp > 33){ this._cursorStamp = now; this.send({type:'cursor', x,y}); }
  }
}

// Minimal client WebSocket helper.
