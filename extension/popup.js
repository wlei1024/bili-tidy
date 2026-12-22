(() => {
  "use strict";
  const api = globalThis.BiliTidy;
  const $ = selector => document.querySelector(selector);
  const THEME_KEY = "biliTidy.theme.v1";
  const darkQuery = globalThis.matchMedia?.("(prefers-color-scheme: dark)");
  const themeToggle = $("#theme-toggle");
  let savedTheme = null;
  let themeTouched = false;
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "dark" || stored === "light") savedTheme = stored;
  } catch {}
  function applyTheme(theme) {
    if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    const isDark = (theme || (darkQuery?.matches ? "dark" : "light")) === "dark";
    const label = isDark ? "切换浅色模式" : "切换暗色模式";
    themeToggle.setAttribute("aria-pressed", String(isDark));
    themeToggle.setAttribute("aria-label", label);
    themeToggle.title = label;
  }
  applyTheme(savedTheme);
  themeToggle.addEventListener("click", () => {
    themeTouched = true;
    const isDark = (savedTheme || (darkQuery?.matches ? "dark" : "light")) === "dark";
    savedTheme = isDark ? "light" : "dark";
    applyTheme(savedTheme);
    try { localStorage.setItem(THEME_KEY, savedTheme); } catch {}
    globalThis.chrome?.storage?.local?.set({[THEME_KEY]: savedTheme}).catch(() => {});
  });
  darkQuery?.addEventListener?.("change", () => { if (!savedTheme) applyTheme(null); });
  let settings;
  let saving = false;
  const saveState = $("#save-state");
  const groups = {left: "左侧导航", right: "右侧导航", page: "首页区域"};
  for (const [id, name] of Object.entries(groups)) {
    const section = document.createElement("div");
    section.className = "nav-group";
    const title = document.createElement("h3");
    title.textContent = name;
    const grid = document.createElement("div");
    grid.className = "nav-grid";
    for (const item of api.navItems.filter(item => item.group === id)) {
      const label = document.createElement("label");
      label.className = "nav-option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = item.id;
      input.dataset.group = "nav";
      input.setAttribute("aria-label", `隐藏${item.label}`);
      const text = document.createElement("span");
      text.textContent = item.label;
      label.append(input, text);
      grid.append(label);
    }
    section.append(title, grid);
    $("#nav-groups").append(section);
  }
  function renderSwitchGroup(items, group, container) {
    for (const item of items) {
      const label = document.createElement("label");
      label.className = "search-row";
      const copy = document.createElement("span");
      copy.className = "search-copy";
      const title = document.createElement("strong");
      title.textContent = item.label;
      const detail = document.createElement("small");
      detail.textContent = item.detail;
      copy.append(title, detail);
      const control = document.createElement("span");
      control.className = "switch";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = item.id;
      input.dataset.group = group;
      input.setAttribute("role", "switch");
      input.setAttribute("aria-label", item.label);
      const track = document.createElement("span");
      track.className = "track";
      control.append(input, track);
      label.append(copy, control);
      container.append(label);
    }
  }
  renderSwitchGroup(api.searchItems, "search", $("#search-options"));
  renderSwitchGroup(api.pageItems, "page", $("#page-options"));
  function status(message, error = false) {
    saveState.textContent = message;
    saveState.classList.toggle("error", error);
  }
  function render() {
    $("#enabled").checked = settings.enabled;
    $("#enabled").disabled = saving;
    $("#settings").disabled = saving || !settings.enabled;
    $("#reset").disabled = saving;
    document.body.classList.toggle("paused", !settings.enabled);
    $("#state-label").textContent = settings.enabled ? "已开启" : "已暂停";
    $("#state-detail").textContent = settings.enabled ? "让注意力回到你想看的内容" : "页面已恢复，你的偏好仍会保留";
    for (const input of document.querySelectorAll("[data-group]")) input.checked = settings[input.dataset.group][input.name];
    for (const group of ["nav", "search", "page"]) {
      const count = Object.values(settings[group]).filter(Boolean).length;
      const badge = $(`#${group}-count`);
      badge.textContent = `${count} 项`;
      badge.setAttribute("aria-label", `已选择 ${count} 项`);
    }
  }
  async function save(next) {
    if (saving) return;
    saving = true;
    const previous = settings;
    settings = api.normalize(next);
    render();
    status("正在保存…");
    try {
      await chrome.storage.local.set({[api.key]: settings});
      status("已保存 · 即时生效");
    } catch (error) {
      settings = previous;
      status("保存失败，请重试", true);
      console.error(error);
    } finally { saving = false; render(); }
  }
  $("#enabled").addEventListener("change", event => save({...settings, enabled: event.target.checked}));
  $("#settings").addEventListener("change", event => {
    const {group} = event.target.dataset;
    if (group) save({...settings, [group]: {...settings[group], [event.target.name]: event.target.checked}});
  });
  $("#show-all").addEventListener("click", () => save({...settings, nav: Object.fromEntries(api.navItems.map(item => [item.id, false]))}));
  $("#reset").addEventListener("click", () => save(api.defaults));
  const cards = [...document.querySelectorAll(".settings-card")];
  cards.forEach(card => {
    card.addEventListener("toggle", () => {
      if (!card.open) return;
      for (const other of cards) if (other !== card) other.open = false;
      $("#settings").scrollTop = 0;
    });
  });
  function enableTransitions() {
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("ready")));
  }
  if (!globalThis.chrome?.storage?.local) {
    settings = api.normalize();
    render();
    $("#enabled").disabled = $("#settings").disabled = $("#reset").disabled = true;
    status("界面预览 · 加载扩展后使用");
    enableTransitions();
    return;
  }
  chrome.storage.local.get([api.key, THEME_KEY]).then(data => {
    if (!themeTouched && (data[THEME_KEY] === "dark" || data[THEME_KEY] === "light")) {
      savedTheme = data[THEME_KEY];
      applyTheme(savedTheme);
      try { localStorage.setItem(THEME_KEY, savedTheme); } catch {}
    }
    settings = api.normalize(data[api.key]);
    render();
    status("本地保存 · 即时生效");
    enableTransitions();
  }).catch(error => { status("读取失败，请重新打开面板", true); enableTransitions(); console.error(error); });
})();
