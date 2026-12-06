import { esc, hoursLabel } from "./database.js";

export function statisticsView(games, wishlist, sessions) {
  const completed = games.filter(game => game.status === "Completed").length;
  const playingTime = sessions.reduce((sum, session) => sum + (session.durationMs || 0) + (session.state === "running" ? Date.now() - (session.runStartedAt || session.startedAt) : 0), 0);
  const value = games.reduce((sum, game) => sum + Number(game.price || 0), 0);
  const mostPlayed = [...games].sort((a,b)=>(b.totalPlayMs||0)-(a.totalPlayMs||0)).slice(0,5);
  const topRated = [...games].filter(game=>game.rating).sort((a,b)=>b.rating-a.rating).slice(0,5);
  const genres = countBy(games, game=>game.genre || "Uncategorized");
  const platforms = countBy(games, game=>game.platform || "Other");
  const months = Array.from({length:6}, (_, i) => {
    const date = new Date(); date.setDate(1); date.setMonth(date.getMonth() - (5-i));
    const total = sessions.filter(session=>{const d=new Date(session.startedAt); return d.getFullYear()===date.getFullYear()&&d.getMonth()===date.getMonth();}).reduce((sum, s)=>sum+(s.durationMs||0),0);
    return { label: date.toLocaleDateString(undefined,{month:"short"}), total };
  });
  const maxMonth = Math.max(1,...months.map(item=>item.total));
  const maxGenre = Math.max(1,...Object.values(genres));
  return `<div class="page-heading"><div><p class="eyebrow">YOUR YEAR IN GAMES</p><h1>Statistics</h1><p class="muted">A clear picture of your collection, based on your saved data.</p></div><button class="button button-subtle" data-action="export-json">⇩ Export report data</button></div>
    <div class="stats-grid analytics-kpis">
      ${metric("Collected",games.length,"Games in your library","violet")}
      ${metric("Completion",`${games.length?Math.round(completed/games.length*100):0}%`,`${completed} games completed`,"green")}
      ${metric("Playtime",hoursLabel(playingTime),"Across tracked sessions","blue")}
      ${metric("Collection value",`$${value.toFixed(2)}`,"Based on purchase prices","orange")}
    </div>
    <div class="analytics-grid">
      <section class="panel monthly-chart"><div class="panel-heading"><div><p class="eyebrow">ACTIVITY</p><h2>Monthly playtime</h2></div><span class="chart-legend"><i></i> Hours played</span></div><div class="month-bars">${months.map(item=>`<div class="month-col"><span>${item.total?hoursLabel(item.total):"—"}</span><i style="height:${Math.max(4,item.total/maxMonth*100)}%"></i><small>${item.label}</small></div>`).join("")}</div></section>
      <section class="panel distribution-panel"><div class="panel-heading"><div><p class="eyebrow">COLLECTION MIX</p><h2>Genre distribution</h2></div></div>${Object.keys(genres).length?`<div class="distribution-list">${Object.entries(genres).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([name,count])=>`<div class="dist-row"><span>${esc(name)}</span><div class="dist-track"><i style="width:${count/maxGenre*100}%"></i></div><b>${count}</b></div>`).join("")}</div>`:`<div class="empty-inline"><b>No genre data yet</b><span>Add games with genres to see your mix.</span></div>`}</section>
      <section class="panel ranking-panel"><div class="panel-heading"><div><p class="eyebrow">MOST PLAYED</p><h2>Time favorites</h2></div></div>${ranking(mostPlayed,game=>game.totalPlayMs?hoursLabel(game.totalPlayMs):"—")}</section>
      <section class="panel ranking-panel"><div class="panel-heading"><div><p class="eyebrow">TOP RATED</p><h2>Your highest rated</h2></div></div>${ranking(topRated,game=>`★ ${game.rating}/10`)}</section>
      <section class="panel distribution-panel platform-panel"><div class="panel-heading"><div><p class="eyebrow">PLATFORMS</p><h2>Where you play</h2></div></div>${Object.keys(platforms).length?`<div class="platform-chips">${Object.entries(platforms).sort((a,b)=>b[1]-a[1]).map(([name,count])=>`<div><span>${esc(name)}</span><b>${count}</b><small>${games.length?Math.round(count/games.length*100):0}%</small></div>`).join("")}</div>`:`<div class="empty-inline"><b>No platform data yet</b><span>Add platforms to your games.</span></div>`}</section>
      <section class="panel distribution-panel backlog-insight"><div class="panel-heading"><div><p class="eyebrow">BACKLOG</p><h2>Completion progress</h2></div></div><div class="completion-ring" style="--completion:${games.length?completed/games.length*100:0}%"><div><b>${games.length?Math.round(completed/games.length*100):0}%</b><small>complete</small></div></div><p class="muted center-text">${games.length-completed} games still in your queue · ${wishlist.length} on your wishlist</p></section>
    </div>`;
}
function metric(label,value,note,color){return `<article class="stat-card"><span class="stat-icon ${color}">✦</span><div class="stat-value">${value}</div><div class="stat-label">${label}</div><div class="stat-note">${note}</div></article>`;}
function countBy(items,key){return items.reduce((result,item)=>{const label=key(item);result[label]=(result[label]||0)+1;return result;},{});}
function ranking(games,value){return games.length?`<div class="ranking-list">${games.map((game,index)=>`<div class="rank-row"><span class="rank-number">${String(index+1).padStart(2,"0")}</span><div class="rank-cover">${game.cover?`<img src="${esc(game.cover)}" alt="">`:esc((game.title||"?").slice(0,1))}</div><b>${esc(game.title)}</b><strong>${value(game)}</strong></div>`).join("")}</div>`:`<div class="empty-inline"><span class="empty-symbol">▥</span><b>Your list is waiting</b><span>Add and rate games or track a session to see rankings.</span></div>`;}
