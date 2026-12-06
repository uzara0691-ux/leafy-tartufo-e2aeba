import { all, get, put, remove, replaceAll, makeId, esc, preferences, getSessionData, validateBackup, today } from "./database.js";
import { dashboardView } from "./dashboard.js";
import { gamesView, PLATFORMS, STATUSES, GENRES } from "./games.js";
import { backlogView } from "./backlog.js";
import { wishlistView } from "./wishlist.js";
import { playtimeView } from "./playtime.js";
import { statisticsView } from "./statistics.js";
import { reviewsView } from "./reviews.js";
import { dataView, toCsv, fromCsv } from "./import-export.js";
import { settingsView } from "./settings.js";

const viewTitles = { dashboard:"Dashboard", games:"My Games", backlog:"Backlog", wishlist:"Wishlist", playtime:"Playtime", statistics:"Statistics", reviews:"Reviews & Notes", data:"Import & Export", settings:"Settings" };
let currentView = "dashboard";
let currentFilters = {};
let ticking;
let refreshTimer;

const modalRoot = document.getElementById("modal-root");
const root = document.getElementById("view-root");

async function loadData() {
  const [games,wishlist,sessions,reviews,backups] = await Promise.all(["games","wishlist","sessions","reviews","backups"].map(all));
  return {games,wishlist,sessions,reviews,backups};
}

function categories() {
  try { return [...new Set([...GENRES, ...JSON.parse(localStorage.getItem("gameshelf-categories") || "[]")])]; }
  catch { return [...GENRES]; }
}

async function render() {
  try {
    const data = await loadData();
    const prefs = preferences.read();
    applyPreferences(prefs);
    currentView = location.hash.slice(1) || "dashboard";
    if (!viewTitles[currentView]) currentView = "dashboard";
    document.getElementById("page-title").textContent = viewTitles[currentView];
    document.querySelectorAll("[data-view]").forEach(link => link.classList.toggle("active", link.dataset.view === currentView));
    const storage = await storageInfo(data);
    const views = {
      dashboard: () => dashboardView(data.games,data.wishlist,data.sessions),
      games: () => gamesView(data.games.map(game=>({...game,activeSession:data.sessions.find(session=>session.gameId===game.id&&["running","paused"].includes(session.state))})),{...currentFilters,sort:currentFilters.sort||prefs.sort||"recent"},categories()),
      backlog: () => backlogView(data.games),
      wishlist: () => wishlistView(data.wishlist),
      playtime: () => playtimeView(data.games,data.sessions),
      statistics: () => statisticsView(data.games,data.wishlist,data.sessions),
      reviews: () => reviewsView(data.games,data.reviews),
      data: () => dataView(data.games,data.wishlist,data.sessions,data.reviews,data.backups),
      settings: () => settingsView(prefs,storage,categories())
    };
    root.innerHTML = views[currentView]();
    document.getElementById("sidebar").classList.remove("sidebar-open");
    updateConnection();
    if (currentView === "playtime") startClock();
    else clearInterval(ticking);
    if (currentView === "games" && prefs.view === "list") root.querySelector(".game-grid")?.classList.add("list-view");
  } catch (error) {
    root.innerHTML = `<section class="panel error-state"><span>!</span><h1>GameShelf Pro couldn't load your library</h1><p>${esc(error.message || "An unexpected storage error occurred.")}</p><button class="button button-subtle" data-action="retry">Try again</button></section>`;
    console.error(error);
  }
}

function applyPreferences(prefs) {
  let theme = prefs.theme || "dark";
  if (theme === "system") theme = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.setProperty("--accent", /^#[0-9a-f]{6}$/i.test(prefs.accent || "") ? prefs.accent : "#8b72ff");
}

async function storageInfo(data) {
  let used = 0, quota = 0;
  if (navigator.storage?.estimate) {
    try { const estimate = await navigator.storage.estimate(); used = estimate.usage || 0; quota = estimate.quota || 0; } catch { /* Storage estimates are optional. */ }
  }
  const usedLabel = used ? formatBytes(used) : "Available";
  const percent = quota ? Math.min(100, Math.round(used / quota * 100)) : 5;
  const detail = quota ? `${formatBytes(used)} used of approximately ${formatBytes(quota)} available.` : `${data.games.length} games, ${data.sessions.length} sessions, and ${data.reviews.length} notes saved locally.`;
  return {usedLabel,percent,detail};
}
function formatBytes(bytes) { if (!bytes) return "0 B"; const units=["B","KB","MB","GB"]; const index=Math.min(units.length-1,Math.floor(Math.log(bytes)/Math.log(1024))); return `${(bytes/1024**index).toFixed(index?1:0)} ${units[index]}`; }

function startClock() {
  clearInterval(ticking);
  ticking = setInterval(async () => {
    const element = root.querySelector("[data-session-clock]");
    if (!element) return;
    const session = await get("sessions",element.dataset.sessionClock);
    if (!session || session.state !== "running") return;
    let seconds = Math.floor(((session.durationMs||0)+Date.now()-(session.runStartedAt||session.startedAt))/1000);
    element.textContent = [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(value=>String(value).padStart(2,"0")).join(":");
  },1000);
}

function toast(message, type = "success") {
  const container = document.getElementById("toast-root");
  const node = document.createElement("div");
  node.className = `toast toast-${type}`;
  node.textContent = message;
  container.append(node);
  setTimeout(()=>node.remove(),3600);
}

function showModal(title, content, wide = false) {
  modalRoot.innerHTML = `<div class="modal-backdrop" data-action="dismiss-modal"><section class="modal ${wide?"modal-wide":""}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header class="modal-header"><div><p class="eyebrow">GAMESHELF PRO</p><h2 id="modal-title">${esc(title)}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Close dialog">×</button></header>${content}</section></div>`;
  modalRoot.querySelector("input:not([type=hidden]),select,textarea,button")?.focus();
}
function closeModal() { modalRoot.innerHTML = ""; }
function field(label,name,value="",type="text",options=null,required=false,attrs="") {
  let input;
  if (options) input = `<select name="${name}" ${required?"required":""}><option value="">Select…</option>${options.map(option=>`<option value="${esc(option)}" ${String(value)===String(option)?"selected":""}>${esc(option)}</option>`).join("")}</select>`;
  else input = `<input name="${name}" type="${type}" value="${esc(value)}" ${required?"required":""} ${attrs}>`;
  return `<label class="form-field"><span>${label}${required?" *":""}</span>${input}</label>`;
}
function textarea(label,name,value="",attrs="") { return `<label class="form-field"><span>${label}</span><textarea name="${name}" rows="3" ${attrs}>${esc(value)}</textarea></label>`; }

async function openGameForm(game = null, extras = {}) {
  const categoriesList = categories();
  const content = `<form id="game-form" class="modal-form">
    <input type="hidden" name="id" value="${esc(game?.id || "")}">
    <div class="form-grid">
      ${field("Game title","title",game?.title||"","text",null,true,'maxlength="100"')}
      ${field("Developer","developer",game?.developer||"","text",null,false,'maxlength="80"')}
      ${field("Publisher","publisher",game?.publisher||"","text",null,false,'maxlength="80"')}
      ${field("Release date","releaseDate",game?.releaseDate||"","date")}
      ${field("Genre","genre",game?.genre||"",null,categoriesList)}
      ${field("Platform","platform",game?.platform||"",null,PLATFORMS)}
      ${field("Version","version",game?.version||"","text",null,false,'maxlength="30"')}
      ${field("Personal rating (1–10)","rating",game?.rating??"","number",null,false,'min="1" max="10" step="1"')}
      ${field("Purchase price","price",game?.price??"","number",null,false,'min="0" step="0.01"')}
      ${field("Purchase date","purchaseDate",game?.purchaseDate||"","date")}
      ${field("Status","status",game?.status||"Not Started",null,STATUSES,true)}
      ${field("Priority","priority",game?.priority||"Normal",null,["Low","Normal","High"])}
      ${field("Target completion date","targetDate",game?.targetDate||"","date")}
      ${field("Progress (%)","progress",game?.progress??0,"number",null,false,'min="0" max="100" step="1"')}
      ${field("Installation location","location",game?.location||"","text",null,false,'maxlength="180"')}
      <label class="form-field checkbox-field"><span>Installed on this device</span><input name="installed" type="checkbox" ${game?.installed?"checked":""}></label>
      <label class="form-field cover-field"><span>Cover image <small>(PNG, JPEG, or WebP up to 2 MB)</small></span><input name="coverFile" type="file" accept="image/png,image/jpeg,image/webp"><small>${game?.cover?"A cover is currently saved. Choose a file to replace it.":"Image is resized for reliable local storage."}</small></label>
    </div>
    ${textarea("Description","description",game?.description||"",'maxlength="1000"')}
    <footer class="modal-footer"><button type="button" class="button button-quiet" data-action="close-modal">Cancel</button><button type="submit" class="button button-primary">${game?"Save changes":"Add game"}</button></footer>
  </form>`;
  showModal(game?"Edit game":"Add a game",content,true);
}

async function openWishlistForm(item = null) {
  showModal(item?"Edit wishlist item":"Add to wishlist",`<form id="wishlist-form" class="modal-form"><input type="hidden" name="id" value="${esc(item?.id||"")}">
    <div class="form-grid">${field("Game title","title",item?.title||"","text",null,true,'maxlength="100"')}${field("Expected release date","releaseDate",item?.releaseDate||"","date")}${field("Expected price","expectedPrice",item?.expectedPrice??"","number",null,false,'min="0" step="0.01"')}${field("Platform","platform",item?.platform||"",null,PLATFORMS)}${field("Priority","priority",item?.priority||"Normal",null,["Low","Normal","High"])}</div>
    ${textarea("Description","description",item?.description||"",'maxlength="500"')}
    <footer class="modal-footer"><button type="button" class="button button-quiet" data-action="close-modal">Cancel</button><button class="button button-primary">${item?"Save changes":"Add to wishlist"}</button></footer></form>`);
}

async function openReviewForm(review = null) {
  const games = await all("games");
  showModal(review?"Edit note":"Write a note",`<form id="review-form" class="modal-form"><input type="hidden" name="id" value="${esc(review?.id||"")}">
    <label class="form-field"><span>Game *</span><select name="gameId" required><option value="">Select a game…</option>${games.map(game=>`<option value="${esc(game.id)}" ${review?.gameId===game.id?"selected":""}>${esc(game.title)}</option>`).join("")}</select></label>
    ${field("Note title","title",review?.title||"","text",null,false,'maxlength="100"')}
    ${field("Rating (1–10)","rating",review?.rating??"","number",null,false,'min="1" max="10" step="1"')}
    ${textarea("Review or private notes","body",review?.body||"",'maxlength="5000"')}
    ${textarea("Favorite moment","favoriteMoment",review?.favoriteMoment||"",'maxlength="1000"')}
    <footer class="modal-footer"><button type="button" class="button button-quiet" data-action="close-modal">Cancel</button><button class="button button-primary">${review?"Save note":"Save note"}</button></footer></form>`);
}

function formObject(form) { return Object.fromEntries(new FormData(form).entries()); }
function cleanText(value,max) { return String(value||"").trim().slice(0,max); }
function validateGame(values) {
  if (!values.title) throw new Error("A game title is required.");
  if (values.rating!=null && (!Number.isInteger(Number(values.rating))||Number(values.rating)<1||Number(values.rating)>10)) throw new Error("Rating must be a whole number between 1 and 10.");
  if (values.price!=null && (!Number.isFinite(Number(values.price))||Number(values.price)<0)) throw new Error("Purchase price must be zero or more.");
  if (values.progress!=null && (!Number.isFinite(Number(values.progress))||Number(values.progress)<0||Number(values.progress)>100)) throw new Error("Progress must be between 0 and 100.");
  if (values.status && !STATUSES.includes(values.status)) throw new Error("Choose a valid game status.");
  if (values.cover && (!/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(values.cover)||values.cover.length>3*1024*1024)) throw new Error("Game covers must be locally saved PNG, JPEG, or WebP images under 2 MB.");
  if (values.releaseDate && Number.isNaN(Date.parse(values.releaseDate))) throw new Error("Release date is invalid.");
}

async function saveGame(form) {
  const values=formObject(form); const existing=values.id?await get("games",values.id):null;
  delete values.coverFile;
  const title=cleanText(values.title,100);
  const duplicate=(await all("games")).find(game=>game.id!==values.id&&game.title.toLowerCase()===title.toLowerCase()&&game.platform===values.platform);
  if(duplicate&&!confirm(`“${duplicate.title}” is already in your library on ${duplicate.platform||"this platform"}. Add another copy anyway?`))return;
  let cover=existing?.cover||"";
  const file=form.elements.coverFile.files[0];
  if(file) cover=await readCover(file);
  const game={...existing,...values,id:values.id||makeId(),title,developer:cleanText(values.developer,80),publisher:cleanText(values.publisher,80),description:cleanText(values.description,1000),version:cleanText(values.version,30),location:cleanText(values.location,180),cover,rating:values.rating?Number(values.rating):null,price:values.price?Number(values.price):null,progress:Number(values.progress||0),installed:form.elements.installed.checked,addedAt:existing?.addedAt||new Date().toISOString(),updatedAt:new Date().toISOString(),totalPlayMs:existing?.totalPlayMs||0};
  validateGame(game);
  await put("games",game); closeModal(); await render(); toast(existing?"Game details updated.":"Game added to your collection.");
}

function readCover(file) {
  if(!["image/png","image/jpeg","image/webp"].includes(file.type))return Promise.reject(new Error("Choose a PNG, JPEG, or WebP cover image."));
  if(file.size>2*1024*1024)return Promise.reject(new Error("Cover images must be 2 MB or smaller."));
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error("Could not read the selected cover image."));
    reader.onload=()=>{
      const image=new Image();
      image.onerror=()=>reject(new Error("The selected cover image is invalid."));
      image.onload=()=>{
        const scale=Math.min(1,600/Math.max(image.width,image.height));
        const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
        canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
        resolve(canvas.toDataURL("image/jpeg",.82));
      };
      image.src=reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function saveWishlist(form) {
  const values=formObject(form); const title=cleanText(values.title,100);
  if(!title)throw new Error("A game title is required.");
  const existing=values.id?await get("wishlist",values.id):null;
  const duplicate=(await all("wishlist")).find(item=>item.id!==values.id&&item.title.toLowerCase()===title.toLowerCase());
  if(duplicate&&!confirm(`“${title}” is already on your wishlist. Add it again?`))return;
  await put("wishlist",{...existing,...values,id:values.id||makeId(),title,description:cleanText(values.description,500),expectedPrice:values.expectedPrice===""?null:Number(values.expectedPrice),status:existing?.status||"Wishlist",createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
  closeModal();await render();toast(existing?"Wishlist item updated.":"Added to your wishlist.");
}

async function saveReview(form) {
  const values=formObject(form); const body=cleanText(values.body,5000);
  if(!values.gameId)throw new Error("Choose the game this note is about.");
  if(!body&&!values.title&&!values.favoriteMoment)throw new Error("Add a title, note, or favorite moment.");
  if(values.rating&&(Number(values.rating)<1||Number(values.rating)>10))throw new Error("Rating must be between 1 and 10.");
  const existing=values.id?await get("reviews",values.id):null;
  await put("reviews",{...existing,...values,id:values.id||makeId(),title:cleanText(values.title,100),body,favoriteMoment:cleanText(values.favoriteMoment,1000),rating:values.rating?Number(values.rating):null,createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()});
  closeModal();await render();toast("Your note is saved.");
}

async function startSession(gameId) {
  const active=(await all("sessions")).find(session=>["running","paused"].includes(session.state));
  if(active){if(active.gameId===gameId){if(active.state==="paused")await resumeSession(active.id);else location.hash="#playtime";}else toast("Stop or pause your current session before starting another.","error");return;}
  const game=await get("games",gameId);if(!game)throw new Error("This game is no longer in your library.");
  const now=Date.now();
  await put("sessions",{id:makeId(),gameId,startedAt:now,runStartedAt:now,durationMs:0,state:"running"});
  if(game.status==="Not Started")await put("games",{...game,status:"Currently Playing",updatedAt:new Date().toISOString()});
  closeModal();location.hash="#playtime";
}
async function pauseSession(id) {
  const session=await get("sessions",id);if(!session||session.state!=="running")return;
  session.durationMs=(session.durationMs||0)+Math.max(0,Date.now()-(session.runStartedAt||session.startedAt));session.state="paused";session.pausedAt=Date.now();delete session.runStartedAt;await put("sessions",session);await render();toast("Session paused.");
}
async function resumeSession(id) {
  const session=await get("sessions",id);if(!session||session.state!=="paused")return;
  session.state="running";session.runStartedAt=Date.now();delete session.pausedAt;await put("sessions",session);await render();toast("Session resumed.");
}
async function stopSession(id) {
  const session=await get("sessions",id);if(!session||!["running","paused"].includes(session.state))return;
  if(session.state==="running")session.durationMs=(session.durationMs||0)+Math.max(0,Date.now()-(session.runStartedAt||session.startedAt));
  session.state="stopped";session.endedAt=Date.now();await put("sessions",session);
  const game=await get("games",session.gameId);if(game)await put("games",{...game,totalPlayMs:(game.totalPlayMs||0)+session.durationMs,updatedAt:new Date().toISOString()});
  await render();toast("Session saved to your history.");
}

async function exportJson(payload=null,filename="gameshelf-pro-backup.json") {
  const data=payload||await getSessionData();
  download(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),filename);
}
function download(blob,filename) { const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000); }
async function createBackup(auto=false) {
  const data=await getSessionData();const id=makeId();const record={id,createdAt:new Date().toISOString(),auto,payload:data,counts:{games:data.games.length,wishlist:data.wishlist.length,sessions:data.sessions.length,reviews:data.reviews.length}};
  await put("backups",record);
  const backups=(await all("backups")).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  for(const old of backups.slice(0,Math.max(0,backups.length-20)))await remove("backups",old.id);
  return record;
}
async function restorePayload(payload) {
  const valid=validateBackup(payload);
  await createBackup(true);
  await Promise.all(["games","wishlist","sessions","reviews"].map(store=>replaceAll(store,valid[store])));
  closeModal();await render();toast("Backup restored. Your previous data was saved first.");
}
async function mergeImportedGames(rows) {
  const existing=await all("games");let imported=0,skipped=0;
  for(const row of rows){
    const title=cleanText(row.title,100);if(!title)throw new Error("An imported game is missing its title.");
    if(existing.some(game=>game.title.toLowerCase()===title.toLowerCase()&&(game.platform||"")===(row.platform||""))){skipped++;continue;}
    const record={...row,id:row.id||makeId(),title,developer:cleanText(row.developer,80),publisher:cleanText(row.publisher,80),description:cleanText(row.description,1000),version:cleanText(row.version,30),location:cleanText(row.location,180),addedAt:row.addedAt||new Date().toISOString(),updatedAt:new Date().toISOString(),status:STATUSES.includes(row.status)?row.status:"Not Started",rating:row.rating==null||row.rating===""?null:Number(row.rating),price:row.price===""||row.price==null?null:Number(row.price),progress:Number(row.progress||0),installed:row.installed===true||String(row.installed).toLowerCase()==="true",totalPlayMs:Number(row.totalPlayMs||0)};
    validateGame(record);await put("games",record);existing.push(record);imported++;
  }
  return {imported,skipped};
}
async function importFile(file) {
  if(file.size>25*1024*1024)throw new Error("Import files must be 25 MB or smaller.");
  const text=await file.text();
  if(file.name.toLowerCase().endsWith(".csv")){
    const result=await mergeImportedGames(fromCsv(text));await render();toast(`CSV import complete: ${result.imported} added, ${result.skipped} duplicates skipped.`);return;
  }
  let payload;try{payload=JSON.parse(text);}catch{throw new Error("The selected JSON file could not be parsed.");}
  const valid=validateBackup(payload);const result=await mergeImportedGames(valid.games);
  let wishlistAdded=0;
  for(const item of valid.wishlist){
    const current=await all("wishlist");
    if(!current.some(row=>row.title.toLowerCase()===item.title.toLowerCase())){await put("wishlist",{...item,id:item.id||makeId()});wishlistAdded++;}
  }
  let reviewAdded=0;
  for(const item of valid.reviews){
    if(!(await get("reviews",item.id))){await put("reviews",item);reviewAdded++;}
  }
  for(const session of valid.sessions)if(!(await get("sessions",session.id)))await put("sessions",session);
  await render();toast(`Import complete: ${result.imported} games, ${wishlistAdded} wishlist items, ${reviewAdded} notes added; ${result.skipped} duplicate games skipped.`);
}

function setImportType(type) {
  const input=document.getElementById("file-import");input.accept=type==="csv"?".csv,text/csv":".json,application/json";input.value="";
  input.onchange=async()=>{const file=input.files[0];if(!file)return;try{await importFile(file);}catch(error){toast(error.message||"Import failed.","error");}};
  input.click();
}

async function checkReminders(manual = true) {
  const prefs=preferences.read();
  if(!prefs.notifications){if(manual)toast("Enable notifications in Settings to receive local reminders.","info");return;}
  if(!("Notification" in window)||Notification.permission!=="granted"){if(manual)toast("Allow notifications in your browser settings to receive reminders.","error");return;}
  const [wishlist,games,sessions]=await Promise.all(["wishlist","games","sessions"].map(all));
  const now=Date.now(),seen=new Set(prefs.notifiedReminders||[]);let delivered=0;
  const send=(key,title,body)=>{
    if(seen.has(key))return;
    new Notification(title,{body,icon:"./icons/icon-192.png"});
    seen.add(key);delivered++;
  };
  wishlist.filter(item=>item.releaseDate).forEach(item=>{
    const release=new Date(`${item.releaseDate}T00:00:00`).getTime();
    if(release>=now-86400000&&release<=now+7*86400000)send(`release:${item.id}:${item.releaseDate}`,"GameShelf Pro release reminder",`${item.title} is expected ${item.releaseDate}.`);
  });
  games.filter(game=>game.targetDate&&game.status!=="Completed").forEach(game=>{
    const target=new Date(`${game.targetDate}T00:00:00`).getTime();
    if(target<=now+7*86400000)send(`backlog:${game.id}:${game.targetDate}`,"GameShelf Pro backlog goal",`${game.title} has a target completion date of ${game.targetDate}.`);
  });
  (prefs.reminders||[]).filter(reminder=>!reminder.notifiedAt&&Date.parse(reminder.when)<=now).forEach(reminder=>{
    send(`personal:${reminder.id}`,"GameShelf Pro reminder",reminder.title);
    reminder.notifiedAt=new Date().toISOString();
  });
  const monday=new Date();monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-((monday.getDay()+6)%7));
  const weeklyMs=sessions.filter(session=>session.startedAt>=monday.getTime()).reduce((sum,session)=>sum+(session.durationMs||0)+(session.state==="running"?Math.max(0,now-(session.runStartedAt||session.startedAt)):0),0);
  const targetHours=Number(localStorage.getItem("gameshelf-weekly-goal")||5);
  if(weeklyMs>=targetHours*3600000)send(`weekly-goal:${monday.toISOString().slice(0,10)}`,"GameShelf Pro weekly goal",`You've reached your ${targetHours}-hour gaming goal this week.`);
  prefs.notifiedReminders=[...seen].slice(-200);preferences.write(prefs);
  if(manual)toast(delivered?`${delivered} reminder${delivered===1?"":"s"} delivered.`:"No new reminders right now.",delivered?"success":"info");
}

async function action(name, element) {
  const id=element.dataset.id;
  switch(name){
    case "toggle-sidebar":document.getElementById("sidebar").classList.toggle("sidebar-open");break;
    case "add-game":await openGameForm();break;
    case "edit-game":await openGameForm(await get("games",id));break;
    case "play-game":await startSession(id);break;
    case "delete-game":{const game=await get("games",id);if(game&&confirm(`Delete “${game.title}” from your library? Related sessions and notes are kept.`)){await remove("games",id);closeModal();await render();toast("Game deleted.");}break;}
    case "more-game":case "game-menu":{const game=await get("games",id);if(!game)return;showModal(game.title,`<div class="menu-actions"><button class="quick-action" data-action="edit-game" data-id="${esc(id)}"><span class="quick-icon violet-bg">✎</span><span><b>Edit details</b><small>Update this game's information</small></span></button><button class="quick-action" data-action="play-game" data-id="${esc(id)}"><span class="quick-icon blue-bg">▶</span><span><b>Start play session</b><small>Track your time</small></span></button><button class="quick-action danger-action" data-action="delete-game" data-id="${esc(id)}"><span class="quick-icon red-bg">×</span><span><b>Delete game</b><small>Remove it from your library</small></span></button></div>`);break;}
    case "clear-filters":currentFilters={};await render();break;
    case "add-wishlist":await openWishlistForm();break;
    case "edit-wishlist":await openWishlistForm(await get("wishlist",id));break;
    case "delete-wishlist":{const item=await get("wishlist",id);if(item&&confirm(`Remove “${item.title}” from your wishlist?`)){await remove("wishlist",id);await render();toast("Removed from wishlist.");}break;}
    case "purchase-wishlist":{const item=await get("wishlist",id);if(!item)return;if(confirm(`Move “${item.title}” into your game library?`)){const exists=(await all("games")).some(game=>game.title.toLowerCase()===item.title.toLowerCase());if(exists){toast("A game with this title is already in your library.","error");return;}await put("games",{id:makeId(),title:item.title,description:item.description||"",releaseDate:item.releaseDate||"",platform:item.platform||"",status:"Not Started",priority:item.priority||"Normal",rating:null,installed:false,totalPlayMs:0,progress:0,addedAt:new Date().toISOString(),updatedAt:new Date().toISOString()});item.status="Purchased";item.purchasedAt=new Date().toISOString();await put("wishlist",item);await render();toast("Purchased game moved into your library.");}break;}
    case "backlog-goal":{const current=localStorage.getItem("gameshelf-weekly-goal")||"5";const value=prompt("Set your weekly gaming goal in hours (1–168):",current);if(value===null)break;const hours=Number(value);if(!Number.isInteger(hours)||hours<1||hours>168){toast("Enter a whole number from 1 to 168.","error");break;}localStorage.setItem("gameshelf-weekly-goal",String(hours));await render();toast("Weekly goal updated.");break;}
    case "pause-session":await pauseSession(id);break;
    case "resume-session":await resumeSession(id);break;
    case "stop-session":if(confirm("Stop and save this play session?"))await stopSession(id);break;
    case "add-review":await openReviewForm();break;
    case "edit-review":await openReviewForm(await get("reviews",id));break;
    case "delete-review":{const review=await get("reviews",id);if(review&&confirm("Delete this note permanently?")){await remove("reviews",id);await render();toast("Note deleted.");}break;}
    case "import-json":setImportType("json");break;
    case "import-csv":setImportType("csv");break;
    case "export-json":await exportJson();toast("JSON export downloaded.");break;
    case "export-csv":{const games=await all("games");download(new Blob([toCsv(games)],{type:"text/csv;charset=utf-8"}),"gameshelf-games.csv");toast("CSV export downloaded.");break;}
    case "create-backup":{await createBackup(false);await render();toast("Local backup created.");break;}
    case "export-backup":{const backup=await get("backups",id);if(backup)await exportJson(backup.payload,`gameshelf-backup-${backup.createdAt.slice(0,10)}.json`);break;}
    case "restore-backup":{const backup=await get("backups",id);if(backup&&confirm("Restore this backup? Current data will be replaced. A safety backup will be created first."))await restorePayload(backup.payload);break;}
    case "check-reminders":await checkReminders();break;
    case "delete-reminder":{const prefs=preferences.read();prefs.reminders=(prefs.reminders||[]).filter(reminder=>reminder.id!==id);preferences.write(prefs);await render();toast("Reminder removed.");break;}
    case "reset-settings":if(confirm("Reset appearance, layout, and notification preferences? Your games will not be changed.")){localStorage.removeItem("gameshelf-preferences");await render();toast("Preferences reset.");}break;
    case "reset-data":if(confirm("Permanently delete all games, wishlist items, sessions, reviews, and backups? This cannot be undone. Export a backup first if you may want this data.")){for(const store of ["games","wishlist","sessions","reviews","backups"])await replaceAll(store,[]);await render();toast("All local collection data was deleted.");}break;
    case "delete-category":{const category=element.dataset.category;const values=categories().filter(item=>item!==category);localStorage.setItem("gameshelf-categories",JSON.stringify(values.filter(item=>!GENRES.includes(item))));await render();toast(`Removed category “${category}”. Existing games keep their saved genre.`);break;}
    case "notifications":location.hash="#settings";setTimeout(()=>document.querySelector('[data-setting="notifications"]')?.scrollIntoView({behavior:"smooth",block:"center"}),100);break;
    case "retry":await render();break;
  }
}

document.addEventListener("click",async event=>{
  const viewLink=event.target.closest("[data-view-link]");if(viewLink){location.hash=`#${viewLink.dataset.viewLink}`;return;}
  const link=event.target.closest("[data-view]");if(link){if(link.dataset.view===currentView){event.preventDefault();await render();}return;}
  const button=event.target.closest("[data-action]");if(!button)return;
  const name=button.dataset.action;
  if(name==="close-modal"||(name==="dismiss-modal"&&event.target===button)){closeModal();return;}
  if(name==="toggle-sidebar"||button.tagName==="BUTTON")event.preventDefault();
  try{await action(name,button);}catch(error){console.error(error);toast(error.message||"That action could not be completed.","error");}
});

document.addEventListener("submit",async event=>{
  const form=event.target;
  const formId=form.getAttribute("id");
  try{
    if(formId==="game-form"){event.preventDefault();await saveGame(form);}
    else if(formId==="wishlist-form"){event.preventDefault();await saveWishlist(form);}
    else if(formId==="review-form"){event.preventDefault();await saveReview(form);}
    else if(formId==="start-session-form"){event.preventDefault();const values=formObject(form);await startSession(values.gameId);}
    else if(formId==="category-form"){event.preventDefault();const value=cleanText(form.elements.category.value,24);if(!value)throw new Error("Enter a category name.");const list=categories();if(list.some(item=>item.toLowerCase()===value.toLowerCase()))throw new Error("That category already exists.");localStorage.setItem("gameshelf-categories",JSON.stringify([...list.filter(item=>!GENRES.includes(item)),value]));await render();toast("Custom category added.");}
    else if(formId==="reminder-form"){event.preventDefault();const values=formObject(form);const title=cleanText(values.title,100);const when=Date.parse(values.when);if(!title||!Number.isFinite(when))throw new Error("Enter a reminder and a valid date and time.");const prefs=preferences.read();prefs.reminders=[...(prefs.reminders||[]),{id:makeId(),title,when:new Date(when).toISOString()}];preferences.write(prefs);await render();toast("Reminder scheduled on this device.");}
  }catch(error){console.error(error);toast(error.message||"Please check the form and try again.","error");}
});

document.addEventListener("change",async event=>{
  const target=event.target;
  if(target.id==="game-filters"||target.closest("#game-filters")){
    const form=document.getElementById("game-filters");currentFilters=Object.fromEntries(new FormData(form).entries());await render();return;
  }
  if(target.dataset.action==="status-select"){
    const game=await get("games",target.dataset.id);if(game){game.status=target.value;game.updatedAt=new Date().toISOString();if(target.value==="Completed")game.progress=100;await put("games",game);await render();toast(`Status updated to ${target.value}.`);}return;
  }
  if(target.dataset.setting){
    const prefs=preferences.read();const key=target.dataset.setting;let value=target.type==="checkbox"?target.checked:target.value;
    if(key==="notifications"&&value){
      if(!("Notification" in window)){target.checked=false;toast("Notifications are not supported by this browser.","error");return;}
      const permission=await Notification.requestPermission();if(permission!=="granted"){target.checked=false;toast("Notification permission was not granted.","error");value=false;}
    }
    prefs[key]=value;preferences.write(prefs);applyPreferences(prefs);
    if(key==="view")await render();
    toast("Preference saved.");
  }
});

document.addEventListener("input",event=>{
  if(event.target.form?.id==="game-filters"&&event.target.name==="q"){
    clearTimeout(refreshTimer);refreshTimer=setTimeout(async()=>{const form=document.getElementById("game-filters");if(form){currentFilters=Object.fromEntries(new FormData(form).entries());await render();const input=root.querySelector('[name="q"]');if(input){input.focus();input.setSelectionRange(input.value.length,input.value.length);}}},180);
  }
});

window.addEventListener("hashchange",render);
window.addEventListener("online",updateConnection);
window.addEventListener("offline",updateConnection);
function updateConnection(){const online=navigator.onLine;document.getElementById("connection-label").textContent=online?"Online":"Offline";document.getElementById("connection-dot").classList.toggle("offline",!online);}
window.matchMedia("(prefers-color-scheme: light)").addEventListener?.("change",()=>{if(preferences.read().theme==="system")applyPreferences(preferences.read());});

async function automaticBackup() {
  const data=await getSessionData();
  if(!data.games.length&&!data.wishlist.length&&!data.sessions.length&&!data.reviews.length)return;
  const last=localStorage.getItem("gameshelf-last-auto-backup");
  if(!last||Date.now()-Number(last)>86400000){await createBackup(true);localStorage.setItem("gameshelf-last-auto-backup",String(Date.now()));}
}

automaticBackup().catch(error=>console.warn("Automatic local backup could not be created:",error));
checkReminders(false).catch(error=>console.warn("Local reminders could not be checked:",error));
setInterval(()=>checkReminders(false).catch(error=>console.warn("Local reminders could not be checked:",error)),60000);
render();
