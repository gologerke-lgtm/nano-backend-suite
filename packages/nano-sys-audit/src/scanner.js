const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

function probePort(port, host = '127.0.0.1') {
  return new Promise(resolve => {
    const sock = net.createConnection({ port, host, timeout: 150 });
    sock.on('connect', () => { sock.destroy(); resolve(true); });
    sock.on('error', () => resolve(false));
    sock.on('timeout', () => { sock.destroy(); resolve(false); });
  });
}

async function runAudit(targetDir = process.cwd(), ports = [3000, 4000, 5432, 6379]) {
  const checks = [];
  const freeMemMb = Math.round(os.freemem() / 1024 / 1024);
  const totalMemMb = Math.round(os.totalmem() / 1024 / 1024);
  checks.push({ id: 'MEMORY', status: freeMemMb > 256 ? 'PASS' : 'WARN', detail: `${freeMemMb}MB free of ${totalMemMb}MB` });

  const stat = fs.statfsSync(targetDir);
  const freeDiskGb = ((stat.bavail * stat.bsize) / 1024 ** 3).toFixed(1);
  checks.push({ id: 'DISK_SPACE', status: Number(freeDiskGb) > 2 ? 'PASS' : 'WARN', detail: `${freeDiskGb}GB free on target volume` });

  const envPath = path.join(targetDir, '.env');
  if (fs.existsSync(envPath)) {
    const mode = (fs.statSync(envPath).mode & 0o777).toString(8);
    checks.push({ id: 'ENV_PERMS', status: mode === '600' ? 'PASS' : 'WARN', detail: `.env mode is ${mode} (recommend 600)` });
  }

  for (const p of ports) {
    const open = await probePort(p);
    checks.push({ id: `PORT_${p}`, status: open ? 'ACTIVE' : 'CLOSED', detail: `127.0.0.1:${p} is ${open ? 'listening' : 'closed'}` });
  }

  return { timestamp: new Date().toISOString(), host: os.hostname(), platform: `${os.platform()}-${os.arch()}`, checks };
}
module.exports = { runAudit };
