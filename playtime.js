import { esc, hoursLabel, dateLabel } from "./database.js";

export function playtimeView(games, sessions) {
  const active = sessions.find(session => session.state === "running" || session.state === "paused");
  const selected = active && games.find(game => game.id === active.gameId);
  const weekStart = new Date();
  weekStart.setHours(0,0,0,0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const daily = Array.from({length: 7}, (_, index) => {
    const day = new Date(weekStart); day.setDate(day.getDate() + index);
    const ms = sessions.filter(session => new Date(session.startedAt).toDateString() === day.toDateString()).reduce((sum, session) => sum + (session.durationMs || 0) + (session.state === "running" ? Math.max(0, Date.now() - (session.runStartedAt || session.startedAt)) : 0), 0);
    return { day: day.toLocaleDateString(undefined, {weekday:"short"}), ms };
  });
  const max = Math.max(1, ...daily.map(day => day.ms));
  const history = [...sessions].sort((a,b) => b.startedAt - a.startedAt).filter(session => session.state === "stopped");
  return `<div class="page-heading"><div><p class="eyebrow">TIME WELL SPENT</p><h1>Playtime</h1><p class="muted">Make each session count. Your timer survives a refresh.</p></div></div>
    <section class="panel active-session-panel"><div class="panel-heading"><div><p class="eyebrow">SESSION TIMER</p><h2>${active ? "Your session" : "Start a play session"}</h2></div><span class="live-indicator ${active && active.state === "running" ? "is-live" : ""}">${active && active.state === "running" ? "LIVE" : active ? "PAUSED" : "READY"}</span></div>
    ${active ? `<div class="session-current"><div class="session-game-cover">${selected && selected.cover ? `<img src="${esc(selected.cover)}" alt="">` : `<span>${esc((selected?.title || "G").slice(0,1))}</span>`}</div><div class="session-game-name"><b>${esc(selected?.title || "Game no longer in library")}</b><small>Started ${dateLabel(new Date(active.startedAt).toISOString())}</small></div><div class="session-clock" data-session-clock="${esc(active.id)}">${clock(active)}</div><div class="session-controls">${active.state === "running" ? `<button class="button button-subtle" data-action="pause-session" data-id="${esc(active.id)}">Ⅱ Pause</button>` : `<button class="button button-primary" data-action="resume-session" data-id="${esc(active.id)}">▶ Resume</button>`}<button class="button button-danger-soft" data-action="stop-session" data-id="${esc(active.id)}">■ Stop session</button></div></div>` : `<form id="start-session-form" class="session-start-form"><label>Choose a game<select name="gameId" required><option value="">Select a game…</option>${games.map(game=>`<option value="${esc(game.id)}">${esc(game.title)}</option>`).join("")}</select></label><button class="button button-primary" type="submit" ${games.length ? "" : "disabled"}>▶ Start session</button>${games.length ? "" : `<small>Add a game to your library before starting a timer.</small>`}</form>`}</section>
    <div class="playtime-grid"><section class="panel weekly-panel"><div class="panel-heading"><div><p class="eyebrow">THIS WEEK</p><h2>Weekly activity</h2></div><span class="muted">${hoursLabel(daily.reduce((sum,d)=>sum+d.ms,0))}</span></div><div class="week-chart">${daily.map(day=>`<div class="week-column"><span>${day.ms ? hoursLabel(day.ms) : ""}</span><i style="height:${Math.max(5, day.ms/max*100)}%"></i><small>${day.day}</small></div>`).join("")}</div></section>
    <section class="panel session-history"><div class="panel-heading"><div><p class="eyebrow">YOUR HISTORY</p><h2>Recent sessions</h2></div><span class="count-badge">${history.length}</span></div>${history.length ? `<div class="history-list">${history.slice(0,8).map(session=>{const game=games.find(g=>g.id===session.gameId); return `<div class="history-row"><div class="history-dot"></div><div><b>${esc(game?.title || "Removed game")}</b><small>${dateLabel(new Date(session.startedAt).toISOString())}</small></div><strong>${hoursLabel(session.durationMs)}</strong></div>`}).join("")}</div>`:`<div class="empty-inline"><span class="empty-symbol">◷</span><b>No completed sessions yet</b><span>Finished sessions will appear here.</span></div>`}</section></div>`;
}
function clock(session) {
  let ms = session.durationMs || 0;
  if (session.state === "running") ms += Math.max(0, Date.now() - (session.runStartedAt || session.startedAt));
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60].map(n=>String(n).padStart(2,"0")).join(":");
}
