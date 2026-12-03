/* 独立栏目页按需初始化入口 */
document.addEventListener("DOMContentLoaded", () => {
  if (typeof initMobileNav === "function") initMobileNav();
  if (typeof initHeroPlayer === "function") initHeroPlayer();
  if (document.getElementById("wikiPhotoStrip") && typeof initWikiPhotoGallery === "function") {
    initWikiPhotoGallery();
  }
  if (document.querySelector(".nine-photo-cell img") && typeof initPhotoNineLightbox === "function") {
    initPhotoNineLightbox();
  }
  if (document.getElementById("bigLyricPlayer") && typeof initBigLyricVaultPlayer === "function") {
    initBigLyricVaultPlayer();
  }
  if (document.getElementById("tourListContainer") && typeof initTourSection === "function") {
    initTourSection();
  }
  if (document.getElementById("vlogList") && typeof initVlogSection === "function") {
    initVlogSection();
  }
  if (document.getElementById("otherLivesContainer") && typeof initLazyBilibiliLives === "function") {
    initLazyBilibiliLives();
  }
  if (document.getElementById("memoriesListContainer") && typeof initSpecialMemoriesSection === "function") {
    initSpecialMemoriesSection();
  }
  if (document.getElementById("quotesListContainer") && typeof initQuotesSection === "function") {
    initQuotesSection();
  }
  if (typeof initCollapsibleSections === "function") {
    initCollapsibleSections();
  }
});


/* 扩充：安全调用额外扩展钩子（不改动原有初始化逻辑） */
document.addEventListener("DOMContentLoaded", () => {
  if (typeof initFansiteExtensions === "function") {
    initFansiteExtensions();
  }
});


/* 方式一扩展：页面存在 #bigLyricPlayer 时尝试从 lyrics_126.json 注入歌词并刷新当前曲目歌词轨 */
document.addEventListener("DOMContentLoaded", async () => {
  if (!document.getElementById("bigLyricPlayer")) return;
  if (typeof hydrateLyricsFromJson !== "function") return;

  const hydrated = await hydrateLyricsFromJson();
  if (!hydrated) return;

  const activeItem =
    document.querySelector("#staticSongOl .static-song-item.active") ||
    document.querySelector("#staticSongOl .static-song-item");
  const trackEl = document.getElementById("lyricScrollTrack");
  const titleEl = document.getElementById("bigPlayerTitle");

  if (activeItem && trackEl && typeof parseExtendedLyrics === "function") {
    const songTitle =
      (titleEl && titleEl.textContent && titleEl.textContent.trim()) ||
      activeItem.querySelector(".s-title")?.textContent.trim() ||
      "";
    const lines = parseExtendedLyrics(activeItem.dataset.lyrics || "", songTitle);
    trackEl.innerHTML = "";
    lines.forEach((lineObj, idx) => {
      const p = document.createElement("p");
      p.className = "lyric-line" + (idx === 0 ? " active" : "");
      p.dataset.time = String(lineObj.time || 0);
      p.textContent = lineObj.text;
      trackEl.appendChild(p);
    });
  }
});
