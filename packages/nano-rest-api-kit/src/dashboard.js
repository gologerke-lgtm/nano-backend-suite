function renderDashboard() {
  return `<!DOCTYPE html><html><body style="font-family:sans-serif;background:#0f172a;color:#e2e8f0;max-width:680px;margin:40px auto;padding:20px">
<h2 style="color:#38bdf8">Nano REST API v1.2.1 Playground</h2>
<input id="cid" value="demo-client" style="padding:8px 12px;background:#38bdf8;color:#0f172a;border:none;border-radius:6px;font-weight:600;cursor:pointer"> <button onclick="auth()" style="padding:8px 12px;background:#38bdf8;color:#0f172a;border:none;border-radius:6px;font-weight:600;cursor:pointer">1. Get Token</button><br><br>
<input id="nm" value="Webhook" style="padding:8px 12px;background:#38bdf8;color:#0f172a;border:none;border-radius:6px;font-weight:600;cursor:pointer"> <button onclick="add()" style="padding:8px 12px;background:#38bdf8;color:#0f172a;border:none;border-radius:6px;font-weight:600;cursor:pointer">2. Create Item</button> <button onclick="ls()" style="padding:8px 12px;background:#38bdf8;color:#0f172a;border:none;border-radius:6px;font-weight:600;cursor:pointer">3. List</button>
<pre id="out" style="background:#020617;padding:12px;margin-top:16px">Ready...</pre>
<script>
let t='';const show=d=>out.textContent=JSON.stringify(d,null,2);
async function auth(){const r=await fetch('/auth/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clientId:cid.value})});const d=await r.json();t=d.token||'';show(d);}
async function add(){const r=await fetch('/api/items',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+t},body:JSON.stringify({name:nm.value})});show(await r.json());}
async function ls(){const r=await fetch('/api/items',{headers:{'Authorization':'Bearer '+t}});show(await r.json());}
</script></body></html>`;
}
module.exports = { renderDashboard };
