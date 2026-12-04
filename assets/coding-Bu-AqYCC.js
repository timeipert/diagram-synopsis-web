import{d as e,f as t,i as n,l as r,n as i,o as a,s as o,u as s}from"./startError-BuDyFX0R.js";var c=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Coding editor</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="coding-base.css">
<link rel="stylesheet" href="coding.css">
</head>
<!-- Coding editor of the diagram lab: draws codings in the diagram core model (diag/0.3) on the image of a witness.
     Logic: coding-core.js, coding-canvas.js, coding-panels.js, coding.js; server: src/diagcode/editor_api.py; guide: docs/diagram-standard.md, section 10. -->
<body>
<header id="top">
  <button id="tog-left" class="icon" title="Show or hide the left panel (diagram, witness, marks)">☰</button>
  <a href="./#/synopsis" class="home-link" title="Back to the diagram synopsis">← Diagramm-Synopse</a>
  <h1>Coding editor</h1>
  <select id="file" title="Open a coding: work/ are saved codings, examples/ are read-only templates"></select>
  <span id="docstate" class="mute sm"></span>
  <div class="grp">
    <button id="new" title="Start a new coding">New</button>
    <button id="save" title="Save (Ctrl+S)">Save</button>
    <button id="saveas-btn" title="Save under another name">Save as…</button>
    <button id="download" title="Download the coding as a YAML file">YAML ↓</button>
  </div>
  <div class="grp">
    <button id="undo" class="icon" title="Undo (Ctrl+Z)">↶</button>
    <button id="redo" class="icon" title="Redo (Ctrl+Shift+Z)">↷</button>
  </div>
  <span class="spacer"></span>
  <button id="help" class="icon" title="Keys and workflow (?)">?</button>
  <button id="tog-right" class="icon" title="Show or hide the right panel (mark, concepts, statements, check, query)">◧</button>
</header>

<main id="ed">
  <aside id="left">
    <details open id="sec-diagram"><summary>Diagram</summary><div id="diagram-form"></div></details>
    <details open id="sec-witness"><summary>Witness <span id="wit-count" class="badge"></span></summary>
      <div class="btns"><select id="witness" title="The witness (copy in a manuscript) being drawn"></select><button id="add-witness" title="Add a witness">+</button><button id="witness-menu" title="Rename, delete, make marks canonical">⋯</button></div>
      <label class="sm">image <select id="image"></select></label>
      <label class="drop sm" id="drop">Drop an image here or click to upload<input type="file" id="upfile" accept="image/*" hidden></label>
      <div id="witness-form"></div>
    </details>
    <section id="sec-marks">
      <h2>Marks <span id="mark-count" class="badge"></span></h2>
      <input id="mark-filter" placeholder="Filter by id, shape, text or meaning" title="Filter the marks">
      <div id="mark-list"></div>
      <div id="undrawn" class="sm"></div>
    </section>
  </aside>

  <section id="center">
    <div id="tools"></div>
    <div id="stage">
      <svg id="svg" xmlns="http://www.w3.org/2000/svg"><g id="world"></g></svg>
      <div id="hint"></div>
      <div id="tip" hidden></div>
      <div id="empty" hidden>
        <div class="card">
          <h3>No coding open</h3>
          <p class="sm mute">Open a saved coding or an example in the list at the top, or start a new one.</p>
          <button id="empty-new">New coding</button>
        </div>
      </div>
    </div>
    <div id="bar">
      <label title="Show the photograph"><input type="checkbox" id="show-img" checked> image</label>
      <label title="Write what each mark stands for next to it"><input type="checkbox" id="show-mean" checked> meanings</label>
      <label title="Write the id of each mark next to it"><input type="checkbox" id="show-ids"> ids</label>
      <label title="Ends of lines and arcs: green = connected, hollow orange = open"><input type="checkbox" id="show-joints" checked> joints</label>
      <label title="Opacity of the drawing">opacity <input type="range" id="opacity" min="10" max="100" value="85"></label>
      <span id="legend"></span>
      <span id="coords" class="mute"></span>
      <span id="status"></span>
    </div>
  </section>

  <aside id="right">
    <nav id="tabs">
      <button data-tab="mark" class="on">Mark</button>
      <button data-tab="concepts">Concepts <span class="badge" id="n-concepts"></span></button>
      <button data-tab="statements">Statements <span class="badge" id="n-statements"></span></button>
      <button data-tab="check">Check <span class="badge" id="n-check"></span></button>
      <button data-tab="query">Query</button>
    </nav>
    <div class="tab on" id="tab-mark"><div id="prop-form"></div></div>
    <div class="tab" id="tab-concepts">
      <div class="btns"><input id="concept-filter" placeholder="Filter concepts"><button id="add-concept">+ concept</button></div>
      <div id="concepts"></div>
    </div>
    <div class="tab" id="tab-statements">
      <p class="sm mute">Statements say what the diagram or its text claims about marks, with evidence (<code>laut</code>): an anchor in the text, or the writing (<i>beschriftung</i>), the drawing (<i>bild</i>), the editor (<i>hrsg</i>), a convention.</p>
      <div class="btns"><label class="sm"><input type="checkbox" id="st-only-sel"> only about the selected mark</label><span class="spacer"></span><button id="add-statement">+ statement</button></div>
      <div id="statements"></div>
    </div>
    <div class="tab" id="tab-check"><div id="findings"></div></div>
    <div class="tab" id="tab-query">
      <p class="sm mute">Ask the coding as it stands, saved or not. The marks in the answer are outlined on the image.</p>
      <select id="preset"></select>
      <textarea id="query" rows="5" spellcheck="false"></textarea>
      <div class="btns"><button id="run" title="Ctrl+Enter">Run</button><button id="clear-found">Clear outline</button></div>
      <div id="answer"></div>
    </div>
  </aside>
</main>

<dialog id="dlg"></dialog>
<div id="toast" hidden></div>
<datalist id="concept-list"></datalist>
<datalist id="mark-ids"></datalist>
<datalist id="arg-list"></datalist>
<datalist id="types"></datalist>
<script src="coding-core.js"><\/script>
<script src="coding-canvas.js"><\/script>
<script src="coding-panels.js"><\/script>
<script src="coding.js"><\/script>
</body>
</html>
`,l=window,u=(e,t,n)=>o(t===void 0&&!n?`GET`:`POST`,e,t,n),d=new Map;l.codingHost={api:async(e,t)=>(await u(e,t)).json,async imageUrl(e){let t=/^api\/synopsis\/images\/(\d+)$/.exec(e);if(t)return a(Number(t[1]));if(!d.has(e)){let t=await u(e);d.set(e,URL.createObjectURL(new Blob([t.bytes],{type:t.contentType})))}return d.get(e)},async upload(e){let t=new FormData;return t.append(`file`,e),(await u(`api/coding/upload`,void 0,t)).json}},(async()=>{let a=new DOMParser().parseFromString(c,`text/html`).body;a.querySelectorAll(`script`).forEach(e=>e.remove()),document.body.innerHTML=a.innerHTML;try{await n(`start`)}catch(e){let t=document.createElement(`div`);t.style.cssText=`max-width:46rem;margin:24px auto;padding:0 16px;font:15px/1.5 system-ui,sans-serif`,document.body.replaceChildren(t),i(t,e);return}for(let n of[e,t,s,r]){let e=document.createElement(`script`);e.textContent=n,document.body.append(e)}})();