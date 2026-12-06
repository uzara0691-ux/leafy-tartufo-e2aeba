import { esc } from "./database.js";

export function dataView(games, wishlist, sessions, reviews, backups) {
  return `<div class="page-heading"><div><p class="eyebrow">YOUR DATA, YOUR CHOICE</p><h1>Import &amp; Export</h1><p class="muted">Move your collection in or out anytime. Your data never leaves this device unless you export it.</p></div></div>
    <div class="data-cards">
      <section class="panel data-card"><div class="data-icon violet-bg">⇧</div><p class="eyebrow">BRING YOUR DATA</p><h2>Import a collection</h2><p>Restore a GameShelf Pro JSON backup, or bring in games from a CSV file.</p><button class="button button-subtle" data-action="import-json">Import JSON</button><button class="button button-quiet" data-action="import-csv">Import CSV</button></section>
      <section class="panel data-card"><div class="data-icon blue-bg">⇩</div><p class="eyebrow">TAKE IT WITH YOU</p><h2>Export your data</h2><p>Download your complete collection, or a portable CSV of your games.</p><button class="button button-subtle" data-action="export-json">Export full collection</button><button class="button button-quiet" data-action="export-csv">Export games as CSV</button></section>
    </div>
    <section class="panel backup-panel"><div class="panel-heading"><div><p class="eyebrow">LOCAL BACKUP</p><h2>Backup &amp; recovery</h2><p class="muted">Create a dated snapshot or restore a previous backup.</p></div><button class="button button-primary" data-action="create-backup">＋ Create backup</button></div>
      <div class="backup-notice"><span>🔒</span><p><b>Stored only on this device</b><small>Backups use your browser's IndexedDB storage. Export a JSON file for an additional copy elsewhere.</small></p></div>
      ${backups.length?`<div class="backup-list">${[...backups].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(item=>`<div class="backup-row"><span class="backup-file-icon">▤</span><div><b>${new Date(item.createdAt).toLocaleString()}</b><small>${item.counts.games} games · ${item.counts.wishlist} wishlist · ${item.counts.sessions} sessions · ${item.counts.reviews} notes</small></div><div class="backup-actions"><button class="button button-quiet button-small" data-action="export-backup" data-id="${esc(item.id)}">Export</button><button class="button button-subtle button-small" data-action="restore-backup" data-id="${esc(item.id)}">Restore</button></div></div>`).join("")}</div>`:`<div class="empty-inline backup-empty"><span class="empty-symbol">▤</span><b>No backups yet</b><span>Create your first local snapshot for peace of mind.</span></div>`}
    </section>
    <section class="data-footnote"><span>ⓘ</span><p><b>Import behavior</b><br>Existing records are matched by title (case-insensitive). Duplicates are skipped. A restore replaces current library data after confirmation.</p><div class="data-total">${games.length} games · ${wishlist.length} wishlist items</div></section>`;
}

export function toCsv(games) {
  const columns=["title","developer","publisher","releaseDate","description","genre","platform","version","rating","price","purchaseDate","location","status","priority","targetDate","progress","installed"];
  const quote=value=>`"${String(value??"").replace(/"/g,'""')}"`;
  return [columns.join(","),...games.map(game=>columns.map(key=>quote(game[key])).join(","))].join("\r\n");
}

export function fromCsv(text) {
  const rows=[]; let row=[], cell="", quoted=false;
  for(let i=0;i<text.length;i++){
    const char=text[i];
    if(quoted && char==='"' && text[i+1]==='"'){cell+='"';i++;}
    else if(char==='"'){quoted=!quoted;}
    else if(char===","&&!quoted){row.push(cell);cell="";}
    else if((char==="\n"||char==="\r")&&!quoted){if(char==="\r"&&text[i+1]==="\n")i++;row.push(cell);if(row.some(value=>value.trim()))rows.push(row);row=[];cell="";}
    else cell+=char;
  }
  if(quoted)throw new Error("CSV contains an unclosed quoted field.");
  if(cell.length||row.length){row.push(cell);rows.push(row);}
  if(rows.length<2)throw new Error("CSV needs a header row and at least one game.");
  const headers=rows.shift().map(header=>header.replace(/^\uFEFF/,"").trim());
  if(!headers.includes("title"))throw new Error('CSV must include a "title" column.');
  return rows.map((values,index)=>{
    const game=Object.create(null); headers.forEach((header,column)=>game[header]=values[column]??"");
    if(!game.title.trim())throw new Error(`CSV row ${index+2} is missing a game title.`);
    if(game.rating!=null && game.rating!=="" && (!Number.isFinite(Number(game.rating))||Number(game.rating)<1||Number(game.rating)>10))throw new Error(`CSV row ${index+2} has an invalid rating. Use a value from 1 to 10.`);
    if(game.price!=null && game.price!==""){game.price=Number(game.price);if(!Number.isFinite(game.price)||game.price<0)throw new Error(`CSV row ${index+2} has an invalid price.`);}
    if(game.progress!=null && game.progress!==""){game.progress=Number(game.progress);if(!Number.isFinite(game.progress)||game.progress<0||game.progress>100)throw new Error(`CSV row ${index+2} has invalid progress.`);}
    game.rating=game.rating==null||game.rating===""?null:Number(game.rating);
    game.price=game.price==null||game.price===""?null:Number(game.price);
    game.progress=game.progress==null||game.progress===""?0:Number(game.progress);
    game.installed=String(game.installed).toLowerCase()==="true";
    return game;
  });
}
