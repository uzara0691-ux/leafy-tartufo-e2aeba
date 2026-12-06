import { esc, hoursLabel, dateLabel } from "./database.js";

export function dashboardView(games, wishlist, sessions, onAdd) {
  const completed = games.filter(game => game.status === "Completed").length;
  const playing = games.filter(game => game.status === "Currently Playing").length;
  const installed = games.filter(game => game.installed).length;
  const totalMs = sessions.reduce((sum, item) => sum + (item.durationMs || 0) + (item.state === "running" ? Date.now() - (item.runStartedAt || item.startedAt) : 0), 0);
  const recent = [...games].sort((a, b) => (b.addedAt || "").localeCompare(a.addedAt || "")).slice(0, 4);
  const lastPlayed = new Map();
  sessions.forEach(session => {
    const previous = lastPlayed.get(session.gameId) || 0;
    if (session.startedAt > previous) lastPlayed.set(session.gameId, session.startedAt);
  });
  const played = [...games].filter(game => lastPlayed.has(game.id)).sort((a, b) => lastPlayed.get(b.id) - lastPlayed.get(a.id)).slice(0, 4);
  const genreCounts = {};
  games.forEach(game => { const genre = game.genre || "Uncategorized"; genreCounts[genre] = (genreCounts[genre] || 0) + 1; });
  const genres = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = Math.max(1, ...genres.map(([, count]) => count));
  return `
    <div class="page-heading">
      <div><p class="eyebrow">${new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p><h1>Your gaming universe</h1><p class="muted">Everything you play, collected in one place.</p></div>
      <button class="button button-primary" data-action="add-game"><span>＋</span> Add a game</button>
    </div>
    <div class="stats-grid">
      ${statCard("Total games", games.length, "In your collection", "▦", "violet")}
      ${statCard("Installed", installed, "Ready when you are", "⬇", "blue")}
      ${statCard("Completed", completed, `${games.length ? Math.round(completed / games.length * 100) : 0}% of your collection`, "✓", "green")}
      ${statCard("Playing now", playing, "On your current rotation", "◉", "orange")}
      ${statCard("Wishlist", wishlist.length, "Dreams for later", "♡", "pink")}
      ${statCard("Time played", hoursLabel(totalMs), "Tracked across sessions", "◷", "cyan")}
    </div>
    <div class="dashboard-grid">
      <section class="panel collection-panel">
        <div class="panel-heading"><div><p class="eyebrow">OVERVIEW</p><h2>Collection at a glance</h2></div><a class="text-link" href="#statistics" data-view="statistics">Full statistics <span>→</span></a></div>
        ${genres.length ? `<div class="genre-bars">${genres.map(([name, count]) => `<div class="bar-row"><span>${esc(name)}</span><div class="bar-track"><i style="width:${Math.max(4, count / max * 100)}%"></i></div><b>${count}</b></div>`).join("")}</div>` : `<div class="empty-inline"><span class="empty-symbol">▥</span><b>Your collection starts here</b><span>Add games to see your genre breakdown.</span></div>`}
        <div class="overview-foot"><span><i class="legend-dot"></i>${games.length} games collected</span><span>${new Set(games.map(game => game.platform).filter(Boolean)).size} platforms</span></div>
      </section>
      <section class="panel activity-panel">
        <div class="panel-heading"><div><p class="eyebrow">RECENTLY PLAYED</p><h2>Pick up where you left off</h2></div><a class="text-link" href="#playtime" data-view="playtime">Playtime <span>→</span></a></div>
        ${played.length ? `<div class="compact-list">${played.map(game => `<div class="compact-item"><div class="cover-mini">${cover(game)}</div><div class="compact-copy"><b>${esc(game.title)}</b><small>${esc(game.platform || "Platform not set")}</small></div><span class="compact-time">${hoursLabel(game.totalPlayMs)}</span></div>`).join("")}</div>` : `<div class="empty-inline"><span class="empty-symbol">◷</span><b>No play sessions yet</b><span>Start tracking a session from any game.</span></div>`}
      </section>
      <section class="panel recent-panel">
        <div class="panel-heading"><div><p class="eyebrow">JUST ADDED</p><h2>Recently added</h2></div><a class="text-link" href="#games" data-view="games">View library <span>→</span></a></div>
        ${recent.length ? `<div class="compact-list">${recent.map(game => `<div class="compact-item"><div class="cover-mini">${cover(game)}</div><div class="compact-copy"><b>${esc(game.title)}</b><small>${esc(game.genre || "Genre not set")} · ${esc(game.platform || "Platform not set")}</small></div><span class="status-pill status-${statusClass(game.status)}">${esc(game.status || "Not Started")}</span></div>`).join("")}</div>` : `<div class="empty-inline"><span class="empty-symbol">▦</span><b>A shelf with room to grow</b><span>Games you add will appear here.</span><button class="button button-subtle" data-action="add-game">Add your first game</button></div>`}
      </section>
      <section class="panel quick-panel">
        <div class="panel-heading"><div><p class="eyebrow">MAKE IT YOURS</p><h2>Quick actions</h2></div><span class="spark">✦</span></div>
        <button class="quick-action" data-action="add-game"><span class="quick-icon violet-bg">＋</span><span><b>Add a game</b><small>Grow your library</small></span><i>→</i></button>
        <a class="quick-action" href="#wishlist" data-view="wishlist"><span class="quick-icon pink-bg">♡</span><span><b>Explore wishlist</b><small>Keep an eye on what's next</small></span><i>→</i></a>
        <a class="quick-action" href="#data" data-view="data"><span class="quick-icon blue-bg">⇅</span><span><b>Back up your data</b><small>Your collection, safely saved</small></span><i>→</i></a>
      </section>
    </div>`;
}
function statCard(label, value, note, icon, color) {
  return `<article class="stat-card"><div class="stat-card-top"><span class="stat-icon ${color}">${icon}</span><span class="stat-more">•••</span></div><div class="stat-value">${value}</div><div class="stat-label">${label}</div><div class="stat-note">${note}</div></article>`;
}
function cover(game) {
  return game.cover ? `<img src="${esc(game.cover)}" alt="" loading="lazy">` : `<span>${esc((game.title || "?").slice(0, 1).toUpperCase())}</span>`;
}
function statusClass(status) {
  return ({ "Currently Playing": "playing", "Completed": "completed", "On Hold": "hold", "Abandoned": "abandoned", "Uninstalled": "uninstalled" })[status] || "not-started";
}
