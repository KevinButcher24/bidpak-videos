// Tiny stand-in web app for testing the recorder without BidPak access. Not BidPak.
import http from "node:http";
const PORT = +(process.env.PORT || 4777);
let projects = [{ id: 1, name: "Existing Demo Job" }];
const page = (title, body) => `<!DOCTYPE html><html><head><title>${title}</title><style>
 body{font-family:Inter,Arial,sans-serif;margin:0;background:#f3f5f9;color:#1d2433}
 header{background:#0b1a45;color:#fff;padding:18px 30px;font-weight:700;font-size:22px}
 main{padding:30px 60px} button{font:inherit;padding:10px 20px;border-radius:8px;border:0;background:#0b1a45;color:#fff;cursor:pointer}
 .card{background:#fff;border-radius:10px;padding:24px;box-shadow:0 2px 8px rgba(0,0,0,.07);margin-bottom:18px}
 label{display:block;margin:14px 0 6px;font-weight:600} input,select{font:inherit;padding:10px;border:1px solid #ccd;border-radius:6px;width:420px}
 .tabs a{margin-right:22px;font-weight:600;color:#0b1a45;cursor:pointer} li{padding:8px 0}
 #totals{position:fixed;right:40px;bottom:40px;width:640px;background:#fff;border:3px solid #fe4f4b;border-radius:10px;padding:24px;font-size:26px}
</style></head><body><header>Mock Estimating App (test only)</header><main>${body}</main></body></html>`;
const send = (res, html, code = 200) => { res.writeHead(code, { "content-type": "text/html" }); res.end(html); };
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x"); const authed = /session=ok/.test(req.headers.cookie || "");
  if (u.pathname === "/login" && req.method === "POST") { res.writeHead(302, { "set-cookie": "session=ok; Path=/", location: "/projects" }); return res.end(); }
  if (u.pathname === "/login" || !authed) return send(res, page("Sign in", `<form class="card" method="post" action="/login"><h1>Sign in</h1>
    <label for="e">Email</label><input id="e" type="email" name="email"><label for="p">Password</label><input id="p" type="password" name="password"><br><br><button>Log in</button></form>`));
  if (u.pathname === "/" || u.pathname === "/projects") {
    if (u.searchParams.get("create")) { projects.push({ id: projects.length + 1, name: u.searchParams.get("name") }); res.writeHead(302, { location: `/project/${projects.length}` }); return res.end(); }
    return send(res, page("Projects", `<h1>Projects</h1><div class="card"><ul>${projects.map(p => `<li>${p.name}</li>`).join("")}</ul></div>
     <button onclick="document.getElementById('dlg').style.display='block'">New Project</button>
     <form id="dlg" class="card" style="display:none;margin-top:20px" action="/projects"><input type="hidden" name="create" value="1">
      <h2>New Project</h2><label for="n">Project Name</label><input id="n" name="name"><label for="t">Project Type</label>
      <select id="t" name="type"><option>Residential</option><option>Service</option><option>Commercial</option></select><br><br><button>Create</button></form>`));
  }
  const m = u.pathname.match(/^\/project\/(\d+)/);
  if (m) {
    const p = projects[+m[1] - 1] || { name: "?" };
    return send(res, page(p.name, `<h1>${p.name}</h1><div class="tabs"><a>Overview</a><a onclick="document.getElementById('asm').style.display='block'">Assemblies</a></div>
     <div id="asm" class="card" style="display:none;margin-top:20px;width:900px"><input placeholder="Search assemblies" oninput="document.getElementById('res').style.display=this.value?'block':'none'">
      <ul id="res" style="display:none"><li><a onclick="document.getElementById('added').innerHTML+='<li>200A Overhead Service Upgrade</li>';document.getElementById('tot').textContent='$4,850'" style="cursor:pointer;color:#0b1a45;font-weight:600">200A Overhead Service Upgrade</a></li><li>200A Underground Service Upgrade</li></ul>
      <h3>Added</h3><ul id="added"></ul></div>
     <div id="totals"><b>Totals</b><br>Material and labor: <b id="tot">$0</b></div>`));
  }
  send(res, page("Not found", "Not found"), 404);
}).listen(PORT, () => console.log(`mock app on http://localhost:${PORT}`));
