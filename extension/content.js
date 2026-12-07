(() => {
  "use strict";
  const api = globalThis.BiliTidy;
  let settings = api.normalize();
  let revision = 0;
  const style = document.createElement("style");
  style.id = "bili-tidy-rules";
  const inputs = new Map();
  const hiddenHint = () => settings.enabled && settings.search.hint;

  function restore(input, state) {
    state.observer.disconnect();
    for (const name of ["placeholder", "title"]) {
      if (state[name] === null) input.removeAttribute(name);
      else input.setAttribute(name, state[name]);
    }
  }
  function watchInput(input) {
    if (inputs.has(input)) return;
    const state = {placeholder: input.getAttribute("placeholder"), title: input.getAttribute("title")};
    function clear() {
      state.observer.disconnect();
      input.setAttribute("placeholder", "");
      input.removeAttribute("title");
      state.observer.observe(input, {attributes: true, attributeFilter: ["placeholder", "title"]});
    }
    state.observer = new MutationObserver(records => {
      for (const {attributeName} of records) state[attributeName] = input.getAttribute(attributeName);
      clear();
    });
    inputs.set(input, state);
    clear();
  }
  function refreshInputs() {
    for (const [input, state] of inputs) {
      if (!hiddenHint() || !input.isConnected) {
        restore(input, state);
        inputs.delete(input);
      }
    }
    if (hiddenHint()) document.querySelectorAll(api.inputSelector).forEach(watchInput);
  }
  function apply() {
    const css = api.buildCSS(settings);
    if (style.textContent !== css) style.textContent = css;
    if (document.documentElement && !style.isConnected) document.documentElement.append(style);
    refreshInputs();
  }
  // Register before the first async read so an old snapshot cannot overwrite a change.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[api.key]) return;
    revision++;
    settings = api.normalize(changes[api.key].newValue);
    apply();
  });
  chrome.storage.local.get(api.key).then(data => {
    if (revision === 0) settings = api.normalize(data[api.key]);
    apply();
  }).catch(error => console.warn("Bili Tidy: unable to load settings", error));

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply, {once: true});
  // SPA-created search fields are handled on focus, without observing the whole page.
  document.addEventListener("focusin", event => {
    if (hiddenHint() && event.target.matches?.(api.inputSelector)) refreshInputs();
  }, true);
  function stop(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  document.addEventListener("keydown", event => {
    const input = event.target;
    if (!settings.enabled || !input.matches?.(api.inputSelector) || event.isComposing || event.keyCode === 229) return;
    if (settings.search.hint && event.key === "Enter" && !input.value.trim()) stop(event);
    // Hidden suggestions must not silently replace the user's query via arrow keys.
    if (settings.search.suggest && input.value.trim() && ["ArrowDown", "ArrowUp"].includes(event.key)) stop(event);
  }, true);
  document.addEventListener("click", event => {
    if (!hiddenHint()) return;
    const button = event.target.closest?.(".nav-search-btn, .search-button, .search-btn");
    const container = button?.closest("form, .search-input, .search-wrap, .search-input-container");
    const input = container?.querySelector(api.inputSelector);
    if (input && !input.value.trim()) { stop(event); input.focus(); }
  }, true);
  document.addEventListener("submit", event => {
    if (!hiddenHint()) return;
    const input = event.target.querySelector?.(api.inputSelector);
    if (input && !input.value.trim()) { stop(event); input.focus(); }
  }, true);
})();
