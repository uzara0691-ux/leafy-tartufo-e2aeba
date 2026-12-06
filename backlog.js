import { esc, dateLabel } from "./database.js";

export function backlogView(games) {
  const pending = games.filter(game => ["Not Started", "On Hold", "Currently Playing"].includes(game.status));
  const waiting = pending.filter(game => game.status === "Not Started");
  const goal = localStorage.getItem("gameshelf-weekly-goal") || "5";
  return `<div class="page-heading"><div><p class="eyebrow">THE NEXT ADVENTURE</p><h1>Your backlog</h1><p class="muted">A thoughtful queue for the games you want to get to.</p></div><button class="button button-primary" data-action="backlog-goal">◎ Set a goal</button></div>
    <div class="stats-grid backlog-stats">
      ${miniStat("Waiting to play", waiting.length, "Not started yet", "violet")}
      ${miniStat("In progress", pending.filter(g => g.status === "Currently Playing").length, "Currently on your plate", "blue")}
      ${miniStat("On hold", pending.filter(g => g.status === "On Hold").length, "Paused for another time", "orange")}
      ${miniStat("Weekly goal", `${goal}h`, "Your personal target", "green")}
    </div>
    <section class="panel backlog-panel"><div class="panel-heading"><div><p class="eyebrow">YOUR QUEUE</p><h2>Games to come back to</h2></div><span class="count-badge">${pending.length} pending</span></div>
    ${pending.length ? `<div class="backlog-list">${pending.sort((a,b) => priorityOrder(a.priority)-priorityOrder(b.priority)).map(game => `<article class="backlog-row"><div class="backlog-cover">${game.cover ? `<img src="${esc(game.cover)}" alt="" loading="lazy">` : `<span>${esc((game.title||"?").slice(0,1))}</span>`}</div><div class="backlog-info"><div class="backlog-title"><h3>${esc(game.title)}</h3><span class="priority-pill priority-${esc((game.priority || "Normal").toLowerCase())}">${esc(game.priority || "Normal")} priority</span></div><p>${esc(game.genre || "Uncategorized")} · ${esc(game.platform || "Platform not set")}${game.targetDate ? ` · Target ${dateLabel(game.targetDate)}` : ""}</p><div class="progress-track"><i style="width:${Math.max(0, Math.min(100, Number(game.progress || 0)))}%"></i></div><small>${Number(game.progress || 0)}% progress</small></div><div class="backlog-controls"><label class="compact-select"><span class="sr-only">Update ${esc(game.title)} status</span><select data-action="status-select" data-id="${esc(game.id)}">${["Not Started","Currently Playing","Completed","On Hold","Abandoned","Uninstalled"].map(status => `<option ${status === game.status ? "selected" : ""}>${status}</option>`).join("")}</select></label><button class="icon-button" data-action="edit-game" data-id="${esc(game.id)}" aria-label="Edit ${esc(game.title)}">✎</button></div></article>`).join("")}</div>` : `<div class="empty-state compact-empty"><div class="empty-art">✓</div><h2>Backlog cleared</h2><p>All caught up. Add a game or update a game's status to see it here.</p><a class="button button-subtle" href="#games" data-view="games">Browse your library</a></div>`}</section>`;
}
function miniStat(title, value, note, color) { return `<article class="stat-card compact-stat"><span class="stat-icon ${color}">◷</span><div class="stat-value">${value}</div><div class="stat-label">${title}</div><div class="stat-note">${note}</div></article>`; }
function priorityOrder(value) { return ({ High: 0, Normal: 1, Low: 2 })[value] ?? 1; }
