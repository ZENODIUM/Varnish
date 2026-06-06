import { createFileRoute } from "@tanstack/react-router";

const HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Demo preview</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<style id="injected-vars">:root{
  --primary:#3b82f6;--secondary:#64748b;--accent:#f59e0b;
  --background:#ffffff;--surface:#f8fafc;--border:#e2e8f0;
  --text-primary:#0f172a;--text-secondary:#475569;
  --success:#10b981;--warning:#f59e0b;--danger:#ef4444;
  --font-heading:'Inter',system-ui,sans-serif;
  --font-body:'Inter',system-ui,sans-serif;
  --font-mono:'JetBrains Mono',ui-monospace,monospace;
  --fs-h1:48px;--fs-h2:32px;--fs-h3:22px;--fs-body:16px;--fs-small:13px;
  --fw-regular:400;--fw-medium:500;--fw-bold:700;
  --radius:8px;--base-unit:8px;
  --btn-primary-bg:#3b82f6;--btn-primary-text:#ffffff;--btn-primary-radius:8px;
  --btn-secondary-bg:transparent;--btn-secondary-text:#3b82f6;--btn-secondary-radius:8px;
  --shadow-sm:0 1px 2px rgba(15,23,42,.08);
  --shadow-md:0 4px 12px rgba(15,23,42,.10);
  --shadow-lg:0 8px 28px rgba(15,23,42,.12);
  --line-height:1.55;--letter-spacing:-0.010em;
  --link:#3b82f6;--gradient-angle:135deg;
  --gradient-hero:linear-gradient(135deg,#3b82f6,#f59e0b);
}</style>
<link id="gf" rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap" />
<style>
  *{box-sizing:border-box}
  body{margin:0;background:var(--background);color:var(--text-primary);
    font-family:var(--font-body);font-size:var(--fs-body);font-weight:var(--fw-regular);line-height:var(--line-height);letter-spacing:var(--letter-spacing)}
  a{color:var(--link);text-decoration:none}
  a:hover{text-decoration:underline}
  h1,h2,h3{font-family:var(--font-heading);font-weight:var(--fw-bold);margin:0 0 calc(var(--base-unit)*1.5);letter-spacing:calc(var(--letter-spacing)*1.5);line-height:1.15}
  h1{font-size:var(--fs-h1);letter-spacing:-0.025em;line-height:1.05}
  h2{font-size:var(--fs-h2);line-height:1.15}
  h3{font-size:var(--fs-h3);line-height:1.25}
  small,.small{font-size:var(--fs-small)}
  code{font-family:var(--font-mono);font-size:.9em;background:var(--surface);padding:2px 6px;border-radius:calc(var(--radius)/2);border:1px solid var(--border)}
  .wrap{max-width:960px;margin:0 auto;padding:calc(var(--base-unit)*5) calc(var(--base-unit)*3)}
  .hero{padding:calc(var(--base-unit)*6) calc(var(--base-unit)*4);
    border-radius:calc(var(--radius)*1.5);
    background:var(--gradient-hero);
    color:#fff;margin-bottom:calc(var(--base-unit)*4);box-shadow:var(--shadow-lg)}
  .hero h1{color:#fff}
  .hero p{color:rgba(255,255,255,.9);font-size:1.125rem;max-width:600px;margin:0 0 calc(var(--base-unit)*3)}
  .btn{display:inline-flex;align-items:center;gap:8px;padding:calc(var(--base-unit)*1.5) calc(var(--base-unit)*3);
    border:0;cursor:pointer;font-weight:var(--fw-medium);font-family:var(--font-body);
    font-size:.95rem;transition:transform .12s,box-shadow .15s}
  .btn:hover{transform:translateY(-1px)}
  .btn-primary{background:var(--btn-primary-bg);color:var(--btn-primary-text);border-radius:var(--btn-primary-radius)}
  .btn-secondary{background:var(--btn-secondary-bg);color:var(--btn-secondary-text);border:2px solid currentColor;border-radius:var(--btn-secondary-radius)}
  .hero .btn-primary{background:#fff;color:var(--primary)}
  .hero .btn-secondary{background:transparent;color:#fff;border-color:rgba(255,255,255,.55)}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:calc(var(--base-unit)*3)}
  .card{background:var(--surface);border:1px solid var(--border);
    border-radius:var(--radius);padding:calc(var(--base-unit)*3);transition:transform .15s,box-shadow .15s;box-shadow:var(--shadow-sm)}
  .card:hover{transform:translateY(-2px);box-shadow:var(--shadow-md)}
  .card h3{font-family:var(--font-heading);font-size:var(--fs-h3);margin:0 0 calc(var(--base-unit))}
  .card p{color:var(--text-secondary);margin:0;font-size:var(--fs-body)}
  .badge{display:inline-block;padding:4px 10px;border-radius:calc(var(--radius)/2);
    background:color-mix(in oklab,var(--accent) 20%,transparent);color:var(--accent);
    font-size:var(--fs-small);font-weight:var(--fw-bold);margin-bottom:calc(var(--base-unit));text-transform:uppercase;letter-spacing:.06em}
  .input{width:100%;padding:calc(var(--base-unit)*1.25) calc(var(--base-unit)*2);
    border:1px solid var(--border);
    border-radius:var(--radius);font-family:var(--font-body);font-size:var(--fs-body);
    background:var(--background);color:var(--text-primary);margin-bottom:calc(var(--base-unit)*2)}
  .input:focus{outline:none;border-color:var(--primary);box-shadow:0 0 0 3px color-mix(in oklab,var(--primary) 25%,transparent)}
  .row{display:flex;gap:calc(var(--base-unit)*1.5);flex-wrap:wrap;margin-top:calc(var(--base-unit)*2)}
  .swatch-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:calc(var(--base-unit));margin-bottom:calc(var(--base-unit)*4)}
  .swatch{border-radius:var(--radius);overflow:hidden;border:1px solid var(--border);font-size:var(--fs-small)}
  .swatch .chip{height:60px}
  .swatch .meta{padding:8px 10px;background:var(--background)}
  .swatch .name{font-weight:var(--fw-medium);color:var(--text-primary)}
  .swatch .hex{font-family:var(--font-mono);color:var(--text-secondary);font-size:11px}
  .alert{padding:calc(var(--base-unit)*1.5) calc(var(--base-unit)*2);border-radius:var(--radius);margin-bottom:calc(var(--base-unit));border:1px solid;font-size:var(--fs-small)}
  .alert-success{background:color-mix(in oklab,var(--success) 12%,transparent);border-color:var(--success);color:var(--success)}
  .alert-warning{background:color-mix(in oklab,var(--warning) 12%,transparent);border-color:var(--warning);color:var(--warning)}
  .alert-danger{background:color-mix(in oklab,var(--danger) 12%,transparent);border-color:var(--danger);color:var(--danger)}
  .type-row{display:flex;align-items:baseline;gap:14px;padding:8px 0;border-bottom:1px solid var(--border)}
  .type-row:last-child{border-bottom:0}
  .type-row .label{font-family:var(--font-mono);font-size:11px;color:var(--text-secondary);width:60px;flex-shrink:0}
</style>
</head>
<body>
<div id="custom-root" style="display:none"></div>
<div id="demo-root">
<div class="wrap">
  <div class="hero">
    <span class="badge" style="background:rgba(255,255,255,.2);color:#fff">New</span>
    <h1>Beautifully themed.</h1>
    <p>This entire preview re-skins live as you tweak tokens on the left.</p>
    <div class="row">
      <button class="btn btn-primary">Get started</button>
      <button class="btn btn-secondary">Learn more</button>
    </div>
  </div>

  <h2>Color palette</h2>
  <div class="swatch-grid">
    ${["primary","secondary","accent","surface","border","success","warning","danger"]
      .map((n) => `<div class="swatch"><div class="chip" style="background:var(--${n})"></div><div class="meta"><div class="name">${n}</div><div class="hex">var(--${n})</div></div></div>`)
      .join("")}
  </div>

  <h2>Typography scale</h2>
  <div style="margin-bottom:calc(var(--base-unit)*4)">
    <div class="type-row"><span class="label">H1</span><h1 style="margin:0">The quick brown fox</h1></div>
    <div class="type-row"><span class="label">H2</span><h2 style="margin:0">The quick brown fox</h2></div>
    <div class="type-row"><span class="label">H3</span><h3 style="margin:0">The quick brown fox</h3></div>
    <div class="type-row"><span class="label">Body</span><p style="margin:0">The quick brown fox jumps over the lazy dog.</p></div>
    <div class="type-row"><span class="label">Small</span><small>The quick brown fox jumps over the lazy dog.</small></div>
    <div class="type-row"><span class="label">Mono</span><code>const theme = extract(url);</code></div>
  </div>

  <h2>Buttons</h2>
  <div class="row" style="margin-bottom:calc(var(--base-unit)*4)">
    <button class="btn btn-primary">Primary action</button>
    <button class="btn btn-secondary">Secondary action</button>
  </div>

  <h2>Alerts</h2>
  <div style="margin-bottom:calc(var(--base-unit)*4)">
    <div class="alert alert-success"><strong>Success.</strong> Your theme has been extracted.</div>
    <div class="alert alert-warning"><strong>Heads up.</strong> Contrast may be low on muted text.</div>
    <div class="alert alert-danger"><strong>Error.</strong> Couldn't reach the source URL.</div>
  </div>

  <h2>Feature cards</h2>
  <div class="grid" style="margin-bottom:calc(var(--base-unit)*4)">
    <div class="card"><h3>Lightning fast</h3><p>Optimized for speed across every device and connection.</p></div>
    <div class="card"><h3>Pixel perfect</h3><p>Designed with obsessive attention to typography and spacing.</p></div>
    <div class="card"><h3>Endlessly themeable</h3><p>Swap tokens to match any brand in seconds.</p></div>
  </div>

  <h2>Subscribe</h2>
  <input class="input" placeholder="you@example.com" />
  <div class="row">
    <button class="btn btn-primary">Subscribe</button>
    <button class="btn btn-secondary">Maybe later</button>
  </div>
</div>
</div>
<script>
  function loadFont(family,id){
    if(!family) return;
    var href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(family).replace(/%20/g,'+') + ':wght@400;500;600;700&display=swap';
    var link = document.getElementById(id);
    if(!link){ link = document.createElement('link'); link.id = id; link.rel = 'stylesheet'; document.head.appendChild(link); }
    if(link.href !== href) link.href = href;
  }
  function setReskinCss(css){
    var el = document.getElementById('ai-reskin');
    if(!el){ el = document.createElement('style'); el.id = 'ai-reskin'; document.head.appendChild(el); }
    el.textContent = css || '';
  }
  function setSourceStyles(stylesheets, inlineCss, bodyClass){
    document.querySelectorAll('[data-source-style="true"]').forEach(function(n){ n.remove(); });
    (stylesheets || []).slice(0, 20).forEach(function(href){
      if(!href) return;
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.setAttribute('data-source-style','true');
      document.head.insertBefore(link, document.getElementById('ai-reskin') || null);
    });
    (inlineCss || []).slice(0, 8).forEach(function(css){
      if(!css) return;
      var style = document.createElement('style');
      style.setAttribute('data-source-style','true');
      style.textContent = css;
      document.head.insertBefore(style, document.getElementById('ai-reskin') || null);
    });
    document.body.className = bodyClass || '';
  }
  window.addEventListener('message', function(e){
    var d = e.data;
    if(!d) return;
    if(d.type === 'apply-tokens'){
      document.getElementById('injected-vars').textContent = d.css;
      if(d.fontHeading) loadFont(d.fontHeading,'gf');
      if(d.fontBody && d.fontBody !== d.fontHeading) loadFont(d.fontBody,'gf-body');
      if(d.fontMono && d.fontMono !== d.fontBody && d.fontMono !== d.fontHeading) loadFont(d.fontMono,'gf-mono');
    } else if(d.type === 'set-content'){
      var custom = document.getElementById('custom-root');
      var demo = document.getElementById('demo-root');
      if(d.mode === 'custom' && d.html){
        setSourceStyles(d.stylesheets, d.sourceCss, d.bodyClass);
        custom.innerHTML = d.html;
        custom.style.display = 'block';
        demo.style.display = 'none';
      } else {
        setSourceStyles([], [], '');
        custom.innerHTML = '';
        custom.style.display = 'none';
        demo.style.display = 'block';
        setReskinCss('');
      }
    } else if(d.type === 'apply-reskin-css'){
      setReskinCss(d.css || '');
    }
  });
  window.parent && window.parent.postMessage({type:'preview-ready'}, '*');
</script>
</body>
</html>`;

export const Route = createFileRoute("/api/public/demo-preview")({
  server: {
    handlers: {
      GET: async () =>
        new Response(HTML, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          },
        }),
    },
  },
});