import { esc } from "./database.js";

export function settingsView(preferences, storage, categories) {
  const theme=preferences.theme||"dark";
  const accent=preferences.accent||"#8b72ff";
  const view=preferences.view||"grid";
  const sort=preferences.sort||"recent";
  const notifications=preferences.notifications||false;
  return `<div class="page-heading"><div><p class="eyebrow">MAKE IT FEEL LIKE YOURS</p><h1>Settings</h1><p class="muted">Tune your space, your way.</p></div></div>
    <div class="settings-layout">
      <section class="panel settings-section"><div class="settings-heading"><span class="settings-icon violet-bg">◐</span><div><h2>Appearance</h2><p>Set the tone for your library.</p></div></div>
        <label class="setting-row"><span><b>Theme</b><small>Choose dark, light, or follow your system.</small></span><select data-setting="theme"><option value="dark" ${theme==="dark"?"selected":""}>Dark</option><option value="light" ${theme==="light"?"selected":""}>Light</option><option value="system" ${theme==="system"?"selected":""}>System</option></select></label>
        <label class="setting-row"><span><b>Accent color</b><small>Personalize buttons and highlights.</small></span><input type="color" value="${esc(accent)}" data-setting="accent"></label>
        <label class="setting-row"><span><b>Library layout</b><small>Choose how your game cards appear.</small></span><select data-setting="view"><option value="grid" ${view==="grid"?"selected":""}>Grid</option><option value="list" ${view==="list"?"selected":""}>List</option></select></label>
        <label class="setting-row"><span><b>Default sorting</b><small>How games are ordered by default.</small></span><select data-setting="sort"><option value="recent" ${sort==="recent"?"selected":""}>Recently added</option><option value="title" ${sort==="title"?"selected":""}>Alphabetical</option><option value="playtime" ${sort==="playtime"?"selected":""}>Most played</option><option value="rating" ${sort==="rating"?"selected":""}>Top rated</option></select></label>
      </section>
      <section class="panel settings-section"><div class="settings-heading"><span class="settings-icon blue-bg">♧</span><div><h2>Notifications</h2><p>Optional reminders, shown only by this browser.</p></div></div>
        <label class="setting-row"><span><b>Allow local notifications</b><small>Release and goal reminders. No data is sent anywhere.</small></span><input type="checkbox" class="switch-input" data-setting="notifications" ${notifications?"checked":""}></label>
        <label class="setting-row"><span><b>Upcoming releases and game goals</b><small>Check release dates, backlog targets, and weekly playtime goals.</small></span><button class="button button-quiet button-small" data-action="check-reminders">Check now</button></label>
        <p class="reminder-note">Personal reminders are delivered locally while GameShelf Pro is open.</p>
        <form id="reminder-form" class="reminder-form"><input name="title" maxlength="100" placeholder="Reminder title…" aria-label="Reminder title" required><input name="when" type="datetime-local" aria-label="Reminder date and time" required><button class="button button-subtle button-small">Schedule</button></form>
        ${(preferences.reminders||[]).length?`<div class="reminder-list">${preferences.reminders.map(reminder=>`<div class="reminder-row"><span class="reminder-clock">◷</span><span><b>${esc(reminder.title)}</b><small>${new Date(reminder.when).toLocaleString()}${reminder.notifiedAt?" · delivered":""}</small></span><button class="icon-button" data-action="delete-reminder" data-id="${esc(reminder.id)}" aria-label="Remove reminder">×</button></div>`).join("")}</div>`:""}
      </section>
      <section class="panel settings-section"><div class="settings-heading"><span class="settings-icon orange-bg">▦</span><div><h2>Game categories</h2><p>Built-in genres plus your own custom categories.</p></div></div>
        <div class="category-chips">${categories.map(category=>`<span>${esc(category)}${!["Action","Adventure","Racing","Simulation","Strategy","Sports","RPG","Horror","Puzzle","Shooter","Indie","Other"].includes(category)?`<button data-action="delete-category" data-category="${esc(category)}" aria-label="Remove ${esc(category)}">×</button>`:""}</span>`).join("")}</div>
        <form id="category-form" class="inline-form"><label class="sr-only" for="custom-category">New category</label><input id="custom-category" name="category" maxlength="24" placeholder="Create a category…" required><button class="button button-subtle button-small">Add category</button></form>
      </section>
      <section class="panel settings-section"><div class="settings-heading"><span class="settings-icon green-bg">▤</span><div><h2>Storage &amp; privacy</h2><p>Your collection is private and stays in this browser.</p></div></div>
        <div class="storage-meter"><div><b>Local browser storage</b><span>${storage.usedLabel}</span></div><div class="meter-track"><i style="width:${storage.percent}%"></i></div><small>${storage.detail}</small></div>
        <div class="setting-row"><span><b>Manage your data</b><small>Backup, export, import, or restore your collection.</small></span><a class="button button-quiet button-small" href="#data" data-view="data">Open data tools</a></div>
        <div class="setting-row"><span><b>Reset preferences</b><small>Restore appearance and layout to defaults.</small></span><button class="button button-quiet button-small" data-action="reset-settings">Reset settings</button></div>
        <div class="setting-row danger-setting"><span><b>Delete all local data</b><small>Permanently remove your games, sessions, notes, and backups.</small></span><button class="button button-danger-soft button-small" data-action="reset-data">Delete all data</button></div>
      </section>
      <div class="settings-footnote"><span>ⓘ</span> GameShelf Pro works offline. Your data is saved locally using IndexedDB and localStorage and is never uploaded.</div>
    </div>`;
}
