import { esc, hoursLabel } from "./database.js";

export const PLATFORMS = ["Windows PC", "Xbox", "PlayStation", "Nintendo Switch", "Steam", "Epic Games", "GOG", "Other"];
export const STATUSES = ["Not Started", "Currently Playing", "Completed", "On Hold", "Abandoned", "Uninstalled"];
export const GENRES = ["Action", "Adventure", "Racing", "Simulation", "Strategy", "Sports", "RPG", "Horror", "Puzzle", "Shooter", "Indie", "Other"];

export function gamesView(games, filters = {}, categories = GENRES) {
  const filtered = games.filter(game => {
    const query = (filters.q || "").trim().toLowerCase();
    return (!query || [game.title, game.developer, game.publisher].some(value => (value || "").toLowerCase().includes(query)))
      && (!filters.genre || game.genre === filters.genre)
      && (!filters.platform || game.platform === filters.platform)
      && (!filters.status || game.status === filters.status)
      && (!filters.rating || Number(game.rating || 0) >= Number(filters.rating))
      && (!filters.year || (game.releaseDate || "").startsWith(filters.year));
  });
  const sorted = [...filtered];
  if (filters.sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
  else if (filters.sort === "playtime") sorted.sort((a, b) => (b.totalPlayMs || 0) - (a.totalPlayMs || 0));
  else if (filters.sort === "rating") sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  else sorted.sort((a, b) => (b.addedAt || "").localeCompare(a.addedAt || ""));
  return `
    <div class="page-heading"><div><p class="eyebrow">YOUR COLLECTION</p><h1>My Games</h1><p class="muted">${games.length} ${games.length === 1 ? "game" : "games"} on your shelf</p></div><button class="button button-primary" data-action="add-game"><span>＋</span> Add a game</button></div>
    <section class="panel library-panel">
      <form class="filter-bar" id="game-filters">
        <label class="search-field"><span>⌕</span><input name="q" value="${esc(filters.q || "")}" placeholder="Search title, developer, publisher…" autocomplete="off"></label>
        ${select("genre", "All genres", categories, filters.genre)}
        ${select("platform", "All platforms", PLATFORMS, filters.platform)}
        ${select("status", "All statuses", STATUSES, filters.status)}
        <label class="filter-select"><span class="sr-only">Minimum rating</span><select name="rating"><option value="">Any rating</option>${[9,8,7,6,5].map(n => `<option value="${n}" ${String(filters.rating) === String(n) ? "selected" : ""}>${n}+ rating</option>`).join("")}</select></label>
        <label class="filter-select"><span class="sr-only">Release year</span><select name="year"><option value="">Any year</option>${[...new Set(games.map(g => (g.releaseDate || "").slice(0,4)).filter(y => /^\d{4}$/.test(y)))].sort().reverse().map(y => `<option ${filters.year === y ? "selected" : ""}>${y}</option>`).join("")}</select></label>
        <label class="filter-select sort-select"><span class="sr-only">Sort games</span><select name="sort"><option value="recent" ${!filters.sort || filters.sort === "recent" ? "selected" : ""}>Recently added</option><option value="title" ${filters.sort === "title" ? "selected" : ""}>Alphabetical</option><option value="playtime" ${filters.sort === "playtime" ? "selected" : ""}>Most played</option><option value="rating" ${filters.sort === "rating" ? "selected" : ""}>Top rated</option></select></label>
      </form>
      <div class="results-line"><span>${filtered.length} ${filtered.length === 1 ? "result" : "results"}</span><span class="view-label">Your library is stored on this device</span></div>
      ${sorted.length ? `<div class="game-grid">${sorted.map(gameCard).join("")}</div>` : `<div class="empty-state"><div class="empty-art">▦</div><h2>${games.length ? "No games match those filters" : "Your next favorite belongs here"}</h2><p>${games.length ? "Try a different search or clear some filters." : "Build your personal gaming library. Add details, track playtime, and keep everything organized."}</p><button class="button button-primary" data-action="${games.length ? "clear-filters" : "add-game"}">${games.length ? "Clear filters" : "＋ Add your first game"}</button></div>`}
    </section>`;
}

function gameCard(game) {
  const statusClass = ({ "Currently Playing": "playing", Completed: "completed", "On Hold": "hold", Abandoned: "abandoned", Uninstalled: "uninstalled" })[game.status] || "not-started";
  return `<article class="game-card">
    <div class="game-cover">${game.cover ? `<img src="${esc(game.cover)}" alt="${esc(game.title)} cover" loading="lazy">` : `<div class="cover-placeholder"><span>${esc((game.title || "?").slice(0,1).toUpperCase())}</span><small>${esc(game.genre || "GAME")}</small></div>`}
      <span class="status-pill status-${statusClass}">${esc(game.status || "Not Started")}</span>
      <div class="card-menu"><button class="icon-button card-menu-button" data-action="game-menu" data-id="${esc(game.id)}" aria-label="Game actions">•••</button></div>
    </div>
    <div class="game-card-body"><div class="game-title-row"><h3>${esc(game.title)}</h3>${game.rating ? `<span class="rating">★ ${esc(game.rating)}</span>` : ""}</div>
      <p class="game-meta">${esc(game.developer || "Developer not set")} <span>·</span> ${esc(game.platform || "Platform not set")}</p>
      <div class="game-card-footer"><span>${esc(game.genre || "Uncategorized")}</span><span>◷ ${hoursLabel(game.totalPlayMs)}</span></div>
      <div class="game-actions"><button class="button button-subtle button-small" data-action="play-game" data-id="${esc(game.id)}">${game.activeSession?.state==="running" ? "Session running" : game.activeSession?.state==="paused" ? "Resume session" : "▶ Play"}</button><button class="button button-quiet button-small" data-action="edit-game" data-id="${esc(game.id)}">Edit</button><button class="icon-button small-icon" data-action="more-game" data-id="${esc(game.id)}" aria-label="More options">⋯</button></div>
    </div>
  </article>`;
}
function select(name, placeholder, options, current) {
  return `<label class="filter-select"><span class="sr-only">${placeholder}</span><select name="${name}"><option value="">${placeholder}</option>${options.map(value => `<option value="${esc(value)}" ${current === value ? "selected" : ""}>${esc(value)}</option>`).join("")}</select></label>`;
}
