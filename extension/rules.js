/* Shared, dependency-free configuration; selectors stay scoped to site navigation. */
(() => {
  "use strict";
  // Match each entry's own container class or direct trigger, never links inside hover panels.
  // The game entry has one additional, named wrapper around its trigger.
  const left = (match) => `.bili-header .left-entry__item:has(> a.left-entry__item-trigger${match}, > .game-entry-popover-wrap > a.left-entry__item-trigger${match}), .bili-header .left-entry > li:has(> a${match}), .international-header .nav-link-item:has(> a${match})`;
  const right = (index, ...selectors) => [`.bili-header .right-entry__item:has(> [data-idx="${index}"])`, `.bili-header .right-entry > li:has(> [data-idx="${index}"])`, ...selectors].join(", ");
  const navItems = [
    {id: "home", label: "首页", group: "left", selector: ".bili-header .home-page-entry, .bili-header .home-page-panel-entry, .bili-header .left-entry > li:has(> a.entry-title, > a.left-entry__title), .international-header .nav-link-item:has(> a > .bilifont.bili-icon_dingdao_zhuzhan)"},
    {id: "anime", label: "番剧", group: "left", selector: left('[href*="bilibili.com/anime"]')},
    {id: "live", label: "直播", group: "left", selector: left('[href*="//live.bilibili.com"]')},
    {id: "game", label: "游戏中心", group: "left", selector: left('[href*="//game.bilibili.com"]')},
    {id: "shop", label: "会员购", group: "left", selector: left('[href*="//show.bilibili.com"]')},
    {id: "manga", label: "漫画", group: "left", selector: left('[href*="//manga.bilibili.com"]')},
    {id: "match", label: "赛事", group: "left", selector: left('[href*="bilibili.com/match"]')},
    {id: "download", label: "下载客户端", group: "left", selector: left('[href*="//app.bilibili.com"]') + ", .bili-header .download-entry"},
    {id: "promotion", label: "活动推广", group: "left", selector: ".bili-header .left-loc-entry, .bili-header .left-entry__item:has(> a.loc-entry, > div:not(.v-popover) > a.loc-entry)"},
    {id: "vip", label: "大会员", group: "right", selector: ".bili-header .vip-entry, .bili-header .overseas-vip-entry, .bili-header .right-entry > .vip-wrap, .bili-header .right-entry > li:has(> .vip-wrap), .international-header .mini-vip"},
    {id: "message", label: "消息", group: "right", selector: right("message", ".bili-header .right-entry__item.message-entry", ".bili-header .right-entry > li.right-entry--message", '.bili-header .right-entry__item:has(> a[href*="//message.bilibili.com"])', '.bili-header .right-entry > li:has(> a[href*="//message.bilibili.com"])')},
    {id: "dynamic", label: "动态", group: "right", selector: right("dynamic", ".bili-header .right-entry__item.dynamic-entry", '.bili-header .right-entry__item:has(> a[href*="//t.bilibili.com"])', '.bili-header .right-entry > li:has(> a[href*="//t.bilibili.com"])')},
    {id: "favorite", label: "收藏", group: "right", selector: right("fav", ".bili-header .right-entry__item.favorite-entry", '.bili-header .right-entry__item:has(> a[data-header-fav-entry], > a[href*="/favlist"], > .v-popover .favorite-panel-popover)', '.bili-header .right-entry > li:has(> a[data-header-fav-entry], > a[href*="/favlist"])')},
    {id: "history", label: "历史", group: "right", selector: right("history", ".bili-header .right-entry__item.history-entry", '.bili-header .right-entry__item:has(> a[href*="bilibili.com/history"], > a[href*="bilibili.com/account/history"])', '.bili-header .right-entry > li:has(> a[href*="bilibili.com/history"], > a[href*="bilibili.com/account/history"])')},
    {id: "creation", label: "创作中心", group: "right", selector: right("creation", '.bili-header .right-entry__item:not(.upload-entry, .right-upload-entry):has(> a[href*="//member.bilibili.com"])', '.bili-header .right-entry > li:not(.right-entry-item--upload, .upload-entry, .right-upload-entry):has(> a[href*="//member.bilibili.com"])')},
    {id: "upload", label: "投稿", group: "right", selector: ".bili-header .upload-entry, .bili-header .right-upload-entry, .bili-header .right-entry-item--upload, .international-header .mini-upload"},
    {id: "channels", label: "首页分区导航", group: "page", selector: ".bili-header .bili-header__channel, .bili-header .bili-header-channel, .bili-header .channel-icons, .bili-header .channel-items"}
  ];
  const searchItems = [
    {id: "hot", label: "隐藏搜索热榜", detail: "收起热搜榜和大家都在搜", selector: ".search-panel .trending, .search-panel .search-trending, .search-panel .hot-search, .search-panel .recommend, .search-wrap .hot-search, .search-page .trending"},
    {id: "suggest", label: "隐藏搜索联想", detail: "输入时不显示推荐词和联想列表", selector: ".search-panel .suggestions, .search-panel .suggest, .search-panel .suggest-wrap, .search-suggest, .bilibili-search-suggest"},
    {id: "hint", label: "隐藏默认推荐词", detail: "清空搜索框提示，阻止空白搜索跳转"},
    {id: "history", label: "隐藏搜索历史", detail: "仅隐藏展示，不删除你的历史记录", selector: ".search-panel .history, .search-panel .histories, .search-panel .search-history, .search-wrap .history-wrap"}
  ];
  const pageItems = [
    {id: "carousel", label: "停止首页轮播自动切换", detail: "取消大卡片自动轮播，保留手动点按切换"}
  ];
  const defaults = {enabled: true, nav: Object.fromEntries(navItems.map(item => [item.id, ["game", "shop", "manga", "match", "download", "promotion", "vip"].includes(item.id)])), search: {hot: true, suggest: true, hint: true, history: false}, page: {carousel: true}};
  const inputSelector = ".nav-search-input, #nav_searchform input, .search-input-el, .search-wrap .search-keyword, .search-input input";
  const panelSelector = ".nav-search-panel, .search-panel";
  const carouselSelector = ".recommended-swipe .vui_carousel";
  function normalize(value) {
    const result = {enabled: typeof value?.enabled === "boolean" ? value.enabled : defaults.enabled, nav: {}, search: {}, page: {}};
    for (const group of ["nav", "search", "page"]) {
      for (const [key, fallback] of Object.entries(defaults[group])) {
        result[group][key] = typeof value?.[group]?.[key] === "boolean" ? value[group][key] : fallback;
      }
    }
    return result;
  }
  function buildCSS(value) {
    const settings = normalize(value);
    if (!settings.enabled) return "";
    const hidden = [...navItems.filter(item => settings.nav[item.id]), ...searchItems.filter(item => settings.search[item.id] && item.selector)].map(item => item.selector);
    const css = hidden.length ? [`${hidden.join(",\n")} { display: none !important; }`] : [];
    if (settings.nav.channels) {
      css.push(".bili-header > .bili-header__banner:has(~ .bili-header__channel, ~ .bili-header-channel) { margin-bottom: 20px !important; }");
    }
    if (settings.search.hint) css.push(`${inputSelector.split(", ").map(selector => `${selector}::placeholder`).join(",")} { color: transparent !important; opacity: 0 !important; }`);
    // If history is retained, keep only panels containing actual history entries.
    if (settings.search.hot && settings.search.suggest) {
      const panels = panelSelector.split(", ");
      css.push(`${panels.map(panel => settings.search.history ? panel : `${panel}:not(:has(.history-item, .histories .history-item, .history .history-item, .search-history li))`).join(",")} { display: none !important; }`);
    }
    return css.join("\n");
  }
  globalThis.BiliTidy = Object.freeze({key: "biliTidy.settings.v1", navItems, searchItems, pageItems, defaults, normalize, buildCSS, inputSelector, carouselSelector});
})();
