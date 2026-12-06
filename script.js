/* =========================================================
   黄霄雲 · 魔星应援站 | 核心交互逻辑
   ========================================================= */

function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

function initMobileNav() {
  const toggle = document.getElementById("navToggle");
  const links = document.getElementById("navLinks");
  if (!toggle || !links) return;

  toggle.addEventListener("click", () => {
    links.classList.toggle("open");
  });

  links.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => links.classList.remove("open"));
  });
}

function initHeroPlayer() {
  const audio = document.getElementById("heroAudio");
  const playBtn = document.getElementById("heroPlayBtn");
  const playIcon = document.getElementById("heroPlayIcon");
  const vinyl = document.getElementById("vinylDisc");
  const progressBar = document.getElementById("heroProgressBar");

  if (!audio || !playBtn || !vinyl) return;

  playBtn.addEventListener("click", async () => {
    const src = audio.getAttribute("src") || "";
    if (!src.trim()) {
      showToast("请先配置音频 src 地址 🎵");
      return;
    }

    const vaultAudio = document.getElementById("vaultAudio");
    if (vaultAudio && !vaultAudio.paused) vaultAudio.pause();

    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        showToast("音频播放受阻，请确认 ./assets/ 下已有对应音频文件");
      }
    } else {
      audio.pause();
    }
  });

  audio.addEventListener("play", () => {
    if (playIcon) playIcon.textContent = "❚❚";
    vinyl.classList.add("spinning");
  });

  audio.addEventListener("pause", () => {
    if (playIcon) playIcon.textContent = "▶";
    vinyl.classList.remove("spinning");
  });

  audio.addEventListener("ended", () => {
    if (playIcon) playIcon.textContent = "▶";
    vinyl.classList.remove("spinning");
    if (progressBar) progressBar.style.width = "0%";
  });

  audio.addEventListener("timeupdate", () => {
    if (audio.duration && progressBar) {
      progressBar.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
    }
  });
}

function initWikiPhotoGallery() {
  const strip = document.getElementById("wikiPhotoStrip");
  const toggleBtn = document.getElementById("toggleGalleryScrollBtn");
  if (!strip) return;

  if (!strip.dataset.cloned) {
    const originals = Array.from(strip.children);
    originals.forEach((node) => {
      const clone = node.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      strip.appendChild(clone);
    });
    strip.dataset.cloned = "true";
  }

  let paused = false;

  const timer = setInterval(() => {
    if (paused) return;
    const maxScroll = strip.scrollWidth - strip.clientWidth;
    if (maxScroll <= 0) return;

    const halfWidth = strip.scrollWidth / 2;
    strip.scrollLeft += 1;
    if (strip.scrollLeft >= halfWidth) {
      strip.scrollLeft = 0;
    }
  }, 25);

  strip.addEventListener("mouseenter", () => {
    paused = true;
  });

  strip.addEventListener("mouseleave", () => {
    if (toggleBtn?.dataset.manualPause !== "true") {
      paused = false;
    }
  });

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const isManualPaused = toggleBtn.dataset.manualPause === "true";
      toggleBtn.dataset.manualPause = String(!isManualPaused);
      paused = !isManualPaused;
      toggleBtn.textContent = paused ? "繼續滾動" : "暫停滾動";
    });
  }

  window.addEventListener("beforeunload", () => clearInterval(timer));
}

function initPhotoNineLightbox() {
  const photos = document.querySelectorAll(".nine-photo-cell img");
  if (!photos.length) return;

  const lightbox = document.createElement("div");
  lightbox.style.cssText =
    "position:fixed;inset:0;z-index:9999;background:rgba(20,10,18,0.82);backdrop-filter:blur(12px);display:none;align-items:center;justify-content:center;padding:24px;cursor:zoom-out;";
  const bigImg = document.createElement("img");
  bigImg.style.cssText =
    "max-width:92vw;max-height:88vh;border-radius:18px;box-shadow:0 20px 60px rgba(0,0,0,0.45);object-fit:contain;";
  lightbox.appendChild(bigImg);
  document.body.appendChild(lightbox);

  photos.forEach((img) => {
    img.addEventListener("click", () => {
      bigImg.src = img.src;
      bigImg.alt = img.alt;
      lightbox.style.display = "flex";
    });
  });

  lightbox.addEventListener("click", () => {
    lightbox.style.display = "none";
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") lightbox.style.display = "none";
  });
}

function initBigLyricVaultPlayer() {
  const items = Array.from(document.querySelectorAll("#staticSongOl .static-song-item"));
  const songCount = items.length;
  const audio = document.getElementById("vaultAudio");
  const coverImg = document.getElementById("bigPlayerCover");
  const titleEl = document.getElementById("bigPlayerTitle");
  const subEl = document.getElementById("bigPlayerSub");
  const badgeEl = document.getElementById("bigPlayerBadge");
  const trackEl = document.getElementById("lyricScrollTrack");
  const viewportEl = document.getElementById("lyricScrollViewport");
  const progressWrap = document.getElementById("bigProgressWrap");
  const progressBar = document.getElementById("bigProgressBar");
  const prevBtn = document.getElementById("prevSongBtn");
  const nextBtn = document.getElementById("nextSongBtn");
  const playBtn = document.getElementById("toggleBigPlayBtn");
  const listToggleBtn = document.getElementById("toggleSongListBtn");
  const songOl = document.getElementById("staticSongOl");

  if (!items.length || !audio || !trackEl) return;

  let currentIndex = 0;
  let lyricLines = [];

  function parseLyrics(rawStr, fallbackTitle) {
    if (!rawStr) return [{ time: 0, text: fallbackTitle }];
    const lines = rawStr
      .split(";")
      .map((seg) => {
        const parts = seg.split("|");
        if (parts.length >= 2) {
          return { time: parseFloat(parts[0]) || 0, text: parts.slice(1).join("|").trim() };
        }
        return { time: 0, text: seg.trim() };
      })
      .filter((l) => l.text);
    return lines.length ? lines : [{ time: 0, text: fallbackTitle }];
  }

  function renderLyrics(lines) {
    trackEl.innerHTML = "";
    lyricLines = lines.map((lineObj, idx) => {
      const p = document.createElement("p");
      p.className = "lyric-line" + (idx === 0 ? " active" : "");
      p.dataset.time = String(lineObj.time);
      p.textContent = lineObj.text;
      p.addEventListener("click", () => {
        if (!isNaN(audio.duration) && audio.duration > 0) {
          audio.currentTime = Math.min(audio.duration, lineObj.time);
        }
        highlightLine(idx);
      });
      trackEl.appendChild(p);
      return { el: p, time: lineObj.time };
    });
    if (viewportEl) viewportEl.scrollTop = 0;
  }

  function highlightLine(activeIdx) {
    const safeIdx = Math.max(0, Math.min(lyricLines.length - 1, activeIdx));
    lyricLines.forEach((entry, i) => entry.el.classList.toggle("active", i === safeIdx));
    const activeEntry = lyricLines[safeIdx];
    if (activeEntry && viewportEl) {
      const viewRect = viewportEl.getBoundingClientRect();
      const lineRect = activeEntry.el.getBoundingClientRect();
      const delta =
          (lineRect.top - viewRect.top) -
          (viewRect.height / 2 - lineRect.height / 2);
      viewportEl.scrollTop += delta;
    }
  }

  async function loadSong(index, shouldPlay = false) {
    currentIndex = ((index % items.length) + items.length) % items.length;
    const item = items[currentIndex];
    items.forEach((el, i) => el.classList.toggle("active", i === currentIndex));

    const songTitle = item.querySelector(".s-title")?.textContent.trim() || `第 ${currentIndex + 1} 首`;
    const audioUrl = item.dataset.audio || "";
    const coverUrl = item.dataset.cover || "";
    const lyricsRaw = item.dataset.lyrics || "";

    if (titleEl) titleEl.textContent = songTitle;
    if (badgeEl) badgeEl.textContent = `NO. ${String(currentIndex + 1).padStart(3, "0")} / ${items.length}`;
    if (coverImg && coverUrl) {
      coverImg.src = coverUrl;
      coverImg.alt = `${songTitle} 封面`;
    }

    renderLyrics(parseLyrics(lyricsRaw, songTitle));
    audio.src = audioUrl;
    if (progressBar) progressBar.style.width = "0%";

    if (shouldPlay) {
      const heroAudio = document.getElementById("heroAudio");
      if (heroAudio && !heroAudio.paused) heroAudio.pause();
      try {
        await audio.play();
        if (subEl) subEl.textContent = "正在播放 · 本地曲库";
      } catch {
        if (subEl) subEl.textContent = "请检查 ./assets/ 下是否已放入对应音频文件";
      }
    } else if (subEl) {
      subEl.textContent = "已选中 · 点击播放";
    }
  }

  items.forEach((item, idx) => item.addEventListener("click", () => loadSong(idx, true)));
  if (prevBtn) prevBtn.addEventListener("click", () => loadSong(currentIndex - 1, true));
  if (nextBtn) nextBtn.addEventListener("click", () => loadSong(currentIndex + 1, true));

  if (playBtn) {
    playBtn.addEventListener("click", async () => {
      if (audio.paused) {
        const heroAudio = document.getElementById("heroAudio");
        if (heroAudio && !heroAudio.paused) heroAudio.pause();
        try {
          await audio.play();
        } catch {
          showToast("无法播放音频，请确认 ./assets/ 中存在该 MP3 文件");
        }
      } else {
        audio.pause();
      }
    });
  }

  audio.addEventListener("play", () => {
    if (playBtn) playBtn.textContent = "❚❚";
    if (subEl) subEl.textContent = "正在播放 · 本地曲库";
  });

  audio.addEventListener("pause", () => {
    if (playBtn) playBtn.textContent = "▶";
    if (subEl) subEl.textContent = "已暂停";
  });

  audio.addEventListener("ended", () => loadSong(currentIndex + 1, true));

  audio.addEventListener("timeupdate", () => {
    if (audio.duration && progressBar) {
      progressBar.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
    }
    if (lyricLines.length) {
      let idx = 0;
      for (let i = 0; i < lyricLines.length; i++) {
        if (audio.currentTime >= lyricLines[i].time) idx = i;
      }
      highlightLine(idx);
    }
  });

  if (progressWrap) {
    progressWrap.addEventListener("click", (e) => {
      if (!audio.duration) return;
      const rect = progressWrap.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      audio.currentTime = ratio * audio.duration;
    });
  }

  if (listToggleBtn && songOl) {
    listToggleBtn.addEventListener("click", () => {
      const collapsed = songOl.classList.toggle("collapsed");
      listToggleBtn.textContent = `${collapsed ? "展开" : "收起"} ${songCount} 首列表`;
      listToggleBtn.setAttribute("aria-expanded", String(!collapsed));
    });
  }

  loadSong(0, false);
}

const OFFICIAL_VLOGS = [
  { ep: "第 000 集", title: "【黄霄雲】中国好声音 vlog第一集 如果大家喜欢就继续拍哈", bvid: "BV1yL4y1e7LB" },
  { ep: "第 001 集", title: "【黄霄雲vlog】关于黄霄雲一周在两个城市开演唱会的天！", bvid: "BV1Jj1FzhESR" },
  { ep: "第 002 集", title: "【黄霄雲】黄霄雲究竟为何就一句话——爱谈不谈？新歌创作vlog揭晓！", bvid: "BV1b8ygzBEAk" },
  { ep: "第 003 集", title: "【黄霄雲vlog】黄霄雲为何会“期待”演唱会结束？！佛山站全记录来袭，揭晓答案！", bvid: "BV1x9sK6oEML" },
  { ep: "第 004 集", title: "【黄霄雲vlog】黄霄雲一路高歌副本已开启，宿主做好准备一起“连轴”了吗？！", bvid: "BV1xwWN6SE1i" },
  { ep: "第 005 集", title: "【黄霄雲】演唱会突发意外，误吸闪片卡喉超3小时后就医大公开——苏州站vlog来袭！", bvid: "BV1kcJ66YEPe" },
  { ep: "第 006 集", title: "黄霄雲「宇宙无敌号2.0」首站杭州vlog来啦！与魔星们在星海中互相奔赴！", bvid: "BV1gzhX6LE3m" },
  { ep: "第 007 集", title: "【黄霄雲×天赐的声音7】到底是什么歌把黄霄雲都难住了？！《西厢寻他》幕后Vlog“戏里戏外”一次看个够！", bvid: "BV1YcN86QEfz" },
  { ep: "第 008 集", title: "【黄霄雲x天赐的声音7】就这样和老朋友续上火花了！第四期vlog来啦！", bvid: "BV1vJTR6YEXB" },
  { ep: "第 009 集", title: "【黄霄雲×天赐的声音7】第三期vlog｜带你沉浸式围观录制现场！", bvid: "BV16CTT6rEAF" },
  { ep: "第 010 集", title: "【黄霄雲X毕业歌会】舞台没看够？学姐的幕后vlog来了！", bvid: "BV1QgLX63EUi" },
  { ep: "第 011 集", title: "「宇宙无敌号」天津站vlog上线✨ 后台彩排小碎片+舞台高光全记录，谢谢天津的每一份温暖！！", bvid: "BV1s66yBNEZT" },
  { ep: "第 012 集", title: "技能拉满的不止舞台，还有后台追赛的我！挑战者杯幕后Vlog安排上！！", bvid: "BV1F2kFBgEdB" },
  { ep: "第 013 集", title: "【面包的Vlog第59集】马尔代夫vlog出炉～看见海龟的幸运也传递给你们！", bvid: "BV17XHwz3Ekj" },
  { ep: "第 014 集", title: "【面包的Vlog第58集】又有新造型，本造型师很开心，宁波站vlog已上线！", bvid: "BV1hLpVzFEVS" },
  { ep: "第 015 集", title: "【面包的Vlog第57集】黄霄雲上海站演唱会Vlog终于来了！与魔星的第一万次心跳碰撞！", bvid: "BV1amePziEhd" },
  { ep: "第 016 集", title: "【面包的vlog第56集】黄霄雲出差历险记！谁懂啊？出差变探险，详情请看vlog！！！", bvid: "BV1bF39zGE9V" },
  { ep: "第 017 集", title: "【面包的vlog第55集】黄霄雲幕后竟然是这样的？详情点击观看演唱会VCR幕后的故事～", bvid: "BV1dFKJz1EZX" },
  { ep: "第 018 集", title: "【面包的vlog第54集】黄霄雲成都演唱会祝大家笑得开怀骂得痛快！！！", bvid: "BV1suMvzkETk" },
  { ep: "第 019 集", title: "【面包的vlog第53集】孝感，周口音乐节居然圆满唱下来了！！！", bvid: "BV1MME2zuEPb" },
  { ep: "第 020 集", title: "什么黄霄雲演唱会有vlog？？又可爱又帅又专业又认真！！把我迷的死死地！！", bvid: "BV19cLEzbENb" },
  { ep: "第 021 集", title: "【面包的vlog第52集】异乡遇老乡——大家好，我是来自黔南罗甸美丽可爱纯洁善良的歌手黄霄雲！", bvid: "BV1AmPTefERp" },
  { ep: "第 022 集", title: "【面包的vlog第51集】满满“回忆杀”袭来，回老家唱歌超嗨，母校还是记忆中的样子！", bvid: "BV17YPmehEPH" },
  { ep: "第 023 集", title: "【面包的vlog第49集】这是一条「祝福」快要溢出屏幕的vlog！2025年也要多多见面！！！", bvid: "BV1VN62YtEEN" },
  { ep: "第 024 集", title: "【面包的vlog第48集】完全超级无敌宇宙爆爆爆好看的vlog她来了！！点击查看黄·辅助·霄雲！！", bvid: "BV1BA68Y9EoZ" },
  { ep: "第 025 集", title: "【面包的vlog第47集】谁懂演唱会之后的戒断反应对黄霄雲的冲击有多大！！！舍不得舍不得～", bvid: "BV1xYUSY5Ek6" },
  { ep: "第 026 集", title: "【面包的vlog第46集】是时候和阿粉做告别了", bvid: "BV1fbxKeBESh" },
  { ep: "第 027 集", title: "【面包的vlog第45集】充实的工作日记+逛吃流水账，烟台好吃好玩下次还来！！！", bvid: "BV1cWpgemEsB" },
  { ep: "第 028 集", title: "【面包的vlog第44集】小太阳vlog来咯！做自己喜欢做的事情真的好！开！心！！", bvid: "BV144421f7eP" },
  { ep: "第 029 集", title: "【面包的vlog第43集】我歌vlog第二弹！这回一次挑战两个舞台！", bvid: "BV121421t7ey" },
  { ep: "第 030 集", title: "【面包的vlog第42集】我歌舞台，我！回！来！啦！体验了一把“盲配”玩法，也太好玩了吧！", bvid: "BV14T42167vp" },
  { ep: "第 031 集", title: "【面包的vlog第41集】没语季节MV拍摄花絮，记录面包可可爱爱的瞬间~", bvid: "BV16i421h79G" },
  { ep: "第 032 集", title: "【面包的vlog第40集】再回歌手，重逢老朋友的欣喜与一些些小感慨", bvid: "BV1tZ421M7p7" },
  { ep: "第 033 集", title: "【面包的vlog第39集】神相MV拍摄花絮，面包现场搞笑演绎“踢棉花”梗", bvid: "BV1JS411N7Db" },
  { ep: "第 034 集", title: "【面包的vlog第38集】黄霄雲天赐的声音再被质疑炫技，直呼我的歌唱给懂得人听", bvid: "BV1hb42187WE" },
  { ep: "第 035 集", title: "【面包的vlog第37集】年度碎片合集【下】，惊！！面包怒吃超大桶爆米花", bvid: "BV1Cm421p7Ky" },
  { ep: "第 036 集", title: "【面包的vlog第36集】年度碎片合集【中】，年末晚会登高“雲”幕后小花絮", bvid: "BV1vm42177vm" },
  { ep: "第 037 集", title: "【面包的vlog第35集】年度碎片合集上，打工“雲”的工作碎碎念", bvid: "BV1Rf421d7Gt" },
  { ep: "第 038 集", title: "【面包的vlog第34集】逆水寒拍摄现场惊现神秘修狗！！后台小花絮尊嘟超可爱", bvid: "BV1BJ4m1h7hW" },
  { ep: "第 039 集", title: "【面包的vlog第33集】冷冷冷！！实现去年flag，再上春晚！！面包的新疆喀什春晚之旅", bvid: "BV1cS421N71Q" },
  { ep: "第 040 集", title: "【面包的vlog第32集】衢州吃播吃什么！！面包特色小吃吃播纯享版之有啥能辣到贵州人", bvid: "BV1j5411y7Bv" },
  { ep: "第 041 集", title: "【面包的vlog第31集】黄霄雲人鱼装造化身美丽冻人后台花絮来咯！！别问，问就是不冷！！", bvid: "BV1KC4y197at" },
  { ep: "第 042 集", title: "【面包的vlog第30集】马代下集掉落｜超超超快乐马代假期又来了！一看就吃胖了不少，谁在想念马代的美我不说", bvid: "BV1ac411B7Ts" },
  { ep: "第 043 集", title: "【面包的vlog第29集】可爱面包鬼来咯！！新加坡超嗨超有气氛环球万圣节体验get", bvid: "BV1kG411S7eG" },
  { ep: "第 044 集", title: "【面包的vlog第28集】马代上集｜被马代的大海美哭了！！一家人整整齐齐出游，享受美景美食好快乐！！", bvid: "BV1Jy4y1P7qG" },
  { ep: "第 045 集", title: "【面包的vlog第27集】| 感谢汪苏泷老师演唱会三巡宝藏，现场超震撼开心！", bvid: "BV1hG411m7xN" },
  { ep: "第 046 集", title: "【面包的vlog第26集】快来看看准备演唱会的可爱面包吧！！怎么又可爱又帅的呀！！", bvid: "BV1vu411A7Nf" },
  { ep: "第 047 集", title: "【黄霄雲】面包的vlog第24集｜偶遇山间“小白”，回贵州老家体验快乐农家乐", bvid: "BV1nX4y1J7Ne" },
  { ep: "第 048 集", title: "【面包的vlog第23集】逆水寒mv拍摄小花絮｜看黄霄雲如何演绎酷飒女将军", bvid: "BV1yk4y1V7Mx" },
  { ep: "第 049 集", title: "【黄霄雲】面包的vlog第22集|炫上云霄再度合体｜超感谢林老师邀请参加演唱会", bvid: "BV1Za4y1c79C" },
  { ep: "第 050 集", title: "【黄霄雲】面包的vlog第21集｜黄霄雲上影节第五元素太炸裂了｜候场小花絮来报道", bvid: "BV1zV4y1y7UN" },
  { ep: "第 051 集", title: "【黄霄雲】面包的vlog第20集｜被老爸夸夸，父亲节当然要发和老爸的视频，快来听听我小时候的故事", bvid: "BV1Fh4y1G7Q5" },
  { ep: "第 052 集", title: "【黄霄雲】面包的vlog第19集|裴老师对面包爱的夸夸，回到央音回忆大学时代再现“面包小品”", bvid: "BV1NW4y1Q73E" },
  { ep: "第 053 集", title: "【黄霄雲】面包的vlog第18集｜广西音乐美食之旅，一起相约演唱会见噢", bvid: "BV1Gu411W76d" },
  { ep: "第 054 集", title: "【黄霄雲】面包的vlog第17集｜老家罗甸拍摄之余，带大家逛逛美食美景", bvid: "BV1Cc411N7Ng" },
  { ep: "第 055 集", title: "【黄霄雲】面包的vlog第16集丨JJ老师演唱会观影", bvid: "BV1Fo4y1x7ih" },
  { ep: "第 056 集", title: "【黄霄雲】面包的vlog第十五集｜2022欢乐点滴～ 第二弹", bvid: "BV1gX4y1S7X4" },
  { ep: "第 057 集", title: "【黄霄雲】面包的vlog第十四集｜2022欢乐点滴～ 第一弹", bvid: "BV1G54y1K7qX" },
  { ep: "第 058 集", title: "【黄霄雲的vlog第十三集】X央视元宵晚会｜新年开工日记，陪你们共度元宵佳节", bvid: "BV14G4y1T7NS" },
  { ep: "第 059 集", title: "【黄霄雲】面包的vlog第十二集｜春晚后台的快乐碎片，快乐老家日常分享", bvid: "BV1bd4y1H79Q" },
  { ep: "第 060 集", title: "【黄霄雲】面包的vlog第十一集｜《爱你》唱跳首秀后台努力版", bvid: "BV1xG4y1Q7yY" },
  { ep: "第 061 集", title: "【黄霄雲】面包的vlog第十集！！｜《星辰大海》东方跨年后台欢乐vlog", bvid: "BV1PG4y1C79E" },
  { ep: "第 062 集", title: "【黄霄雲】面包vlog第九集！！央视跨年分享一些双向奔赴的小故事", bvid: "BV1PG4y1j7B1" },
  { ep: "第 063 集", title: "【黄霄雲】面包的vlog第八集｜我们的歌盛典之夜后台日记", bvid: "BV1ZG4y1m7To" },
  { ep: "第 064 集", title: "【黄霄雲】面包的vlog第七集｜中国好声音2022后台花絮 梦想导师面包打工日记", bvid: "BV1QY411o7if" },
  { ep: "第 065 集", title: "【黄霄雲】面包的vlog第六集 | 拍摄我的第一个代言广告，谁想吃一块甜甜的蒸蛋糕？", bvid: "BV1tQ4y1i72Y" },
  { ep: "第 066 集", title: "【黄霄雲】面包的vlog第五集 |《Figaro Chic》拍摄花絮，内含未公开MV一支", bvid: "BV18L4y1i73i" },
  { ep: "第 067 集", title: "【黄霄雲】面包的vlog第四集｜中国好声音2021后台花絮来啦~收官撒花！", bvid: "BV1AR4y1J7Th" },
  { ep: "第 068 集", title: "【黄霄雲】面包的vlog第三集｜录制中秋晚会的幕后小剧场", bvid: "BV1Cf4y1w7sW" },
  { ep: "第 069 集", title: "【黄霄雲】中国好声音vlog第二集 “我还不想下班，因为我热爱工作”", bvid: "BV1Kq4y1o7n8" }
];

function initVlogSection() {
  const listEl = document.getElementById("vlogList");
  const headingEl = document.getElementById("vlogGroupHeading");
  const input = document.getElementById("vlogSearchInput");
  const resetBtn = document.getElementById("resetVlogBtn");
  if (!listEl) return;

  let activeSlot = null;
  let activeBtn = null;

  function renderVlogs(list) {
    listEl.innerHTML = "";
    activeSlot = null;
    activeBtn = null;
    if (headingEl) headingEl.textContent = `📹 官方 Vlog 清单（${list.length}）`;

    if (!list.length) {
      listEl.innerHTML = `<div class="row-entry"><div class="row-main"><p>没有找到匹配的 Vlog</p></div></div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    list.forEach((item) => {
      const row = document.createElement("div");
      row.className = "row-entry";

      const info = document.createElement("div");
      info.className = "row-main";
      const h4 = document.createElement("h4");
      h4.textContent = item.title;
      const p = document.createElement("p");
      p.textContent = `${item.ep} · ${item.bvid}`;
      info.appendChild(h4);
      info.appendChild(p);

      const actions = document.createElement("div");
      actions.className = "row-actions";

      const slot = document.createElement("div");
      slot.className = "row-player-slot";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "glass-btn sm-btn";
      playBtn.textContent = "▶ 点击播放";
      playBtn.addEventListener("click", () => {
        if (activeSlot === slot) {
          slot.innerHTML = "";
          playBtn.textContent = "▶ 点击播放";
          activeSlot = null;
          activeBtn = null;
          return;
        }
        if (activeSlot) {
          activeSlot.innerHTML = "";
          if (activeBtn) activeBtn.textContent = "▶ 点击播放";
        }
        slot.innerHTML = `<iframe src="https://player.bilibili.com/player.html?bvid=${encodeURIComponent(item.bvid)}&page=1&high_quality=1&autoplay=1" scrolling="no" frameborder="0" allowfullscreen="true" title="${item.ep}"></iframe>`;
        playBtn.textContent = "⏹ 收起播放器";
        activeSlot = slot;
        activeBtn = playBtn;
      });

      const extLink = document.createElement("a");
      extLink.className = "glass-btn xs-btn";
      extLink.target = "_blank";
      extLink.rel = "noopener";
      extLink.href = `https://www.bilibili.com/video/${item.bvid}`;
      extLink.textContent = "B站打开 ↗";

      actions.appendChild(playBtn);
      actions.appendChild(extLink);
      row.appendChild(info);
      row.appendChild(actions);
      row.appendChild(slot);
      frag.appendChild(row);
    });

    listEl.appendChild(frag);
  }

  function filterVlogs() {
    const q = (input ? input.value : "").trim().toLowerCase();
    if (!q) {
      renderVlogs(OFFICIAL_VLOGS);
      return;
    }
    renderVlogs(
      OFFICIAL_VLOGS.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.ep.toLowerCase().includes(q) ||
          v.bvid.toLowerCase().includes(q)
      )
    );
  }

  if (input) input.addEventListener("input", filterVlogs);
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (input) input.value = "";
      renderVlogs(OFFICIAL_VLOGS);
    });
  }

  renderVlogs(OFFICIAL_VLOGS);
}

const OTHER_LIVE_GROUPS = [
  {
    groupTitle: "🎬 正式 MV",
    items: [
      { title: "《没语季节》MV正式上线（个人专辑主打 MV）", sub: "正式 MV", bvid: "BV1X142147Tv" },
      { title: "平行线 Wish You Were Here 全新MV（与 Vicetone、Willim 缪维霖合作）", sub: "正式 MV", bvid: "BV1dQ4y1y7K4" },
      { title: "《山河》官方MV上线（纪念抗战胜利80周年青春传承曲）", sub: "正式 MV", bvid: "BV1c9pvzCEMn" },
      { title: "《鸣潮》玄方主题曲 MV｜定玄", sub: "正式 MV", bvid: "BV1wJ7L64E3L" },
      { title: "DNF 弓箭手主题曲 mv｜into the light", sub: "正式 MV", bvid: "BV1b14y1B7Gd" },
      { title: "建党百年主题MV《星辰大海》（正确音频版本）", sub: "正式 MV", bvid: "BV1pV41177SM" }
    ]
  },
  {
    groupTitle: "🎤 现场演出（音乐节 / 拼盘 / 专场 / 嘉宾）",
    items: [
      { title: "乐山拼盘商演 · 「舌尖上的乐山音乐盛典」全程", sub: "2026-07-04", bvid: "BV1MeMK6XEJy" },
      { title: "随州「星光璀璨」拼盘演唱会 · 全程 8K 高音质直拍", sub: "2026-05-09", bvid: "BV1dVRdBpE1G" },
      { title: "荆州「缪斯女王」超级演唱会 · 全程 4K/Hi-Res", sub: "2026-04-19", bvid: "BV1k5dfBVE1k" },
      { title: "广州「声生不息」演唱会 · 全程 4K/Hi-Res", sub: "2026-04-18", bvid: "BV1kedWBkEi7" },
      { title: "贵州黔南「赛动黔景·活力省运」公益音乐会 · 4K/Hi-Res 全程", sub: "2026-02-05", bvid: "BV1NDcvzFEr9" },
      { title: "省运会开幕式献唱《山海之上》", sub: "2026-02-05", bvid: "BV1Qxud6NEnk" },
      { title: "重庆「缪斯女王」超级演唱会 · 全程", sub: "2026-01-18", bvid: "BV1iTk8BEESt" },
      { title: "贵阳「潮流天后超级演唱会」· 多机位大电影·全程 4K", sub: "2025-10-07", bvid: "BV1424TzEEbu" },
      { title: "襄阳「缪斯女王演唱会」", sub: "2026-10-17", bvid: "BV1x9Jz6MEFj" },
      { title: "“国缘四开”芜限青春·芜湖超级演唱会 · 全程", sub: "2026-10-05", bvid: "BV1BCHt6AE6j" },
      { title: "星耀枣庄演唱会 · 全程", sub: "2026-10-02", bvid: "BV115aQ6iEip" },
      { title: "榜中榜广州超级演唱会 · 全程", sub: "2026-07-12", bvid: "BV1dUNV6yE5E" },
      { title: "陈卓璇「当·拾」广州演唱会（嘉宾）· 黄霄雲嘉宾现场", sub: "2026-07", bvid: "BV1AVNA6fEaw" },
      { title: "遇见美好·嘉兴巅峰演唱会 · 十六机位 4K 全程饭拍", sub: "2026-06-27", bvid: "BV1GpTn6eEti" },
      { title: "澳门「星辰Starlight」美高梅音乐会 · 8K 全程", sub: "2026-06-20", bvid: "BV15HjW6PEpp" },
      { title: "澳门「星辰Starlight」美高梅音乐会 · 多机位大电影", sub: "2026-06-20", bvid: "BV1fe7J6aEK2" },
      { title: "嗨一夏·庆虞韵群星演唱会 · 十六机位 4K 全程", sub: "2026-06-13", bvid: "BV1fvJ362EnM" },
      { title: "遇见美好·南通巅峰演唱会 · 15机位 4K/60 全程", sub: "2026-04-12", bvid: "BV1E6oTBtEnM" },
      { title: "贵港造浪·星潮奔放群星演唱会 · 8K 全程", sub: "2026-04-11", bvid: "BV1KFDyBfEf3" },
      { title: "上海亚洲旅游大赏（颁奖礼演出）· 8K 全程直拍", sub: "2026-03-18", bvid: "BV1MXwiz6Esr" },
      { title: "贵阳星耀之巅群星演唱会 · 8K 全程", sub: "2026-01-10", bvid: "BV1sU6UBLEoo" },
      { title: "兴义遇见美好黔西南巅峰演唱会 · 4K/Hi-Res 现场", sub: "2026-01-03", bvid: "BV1SFiqByEfo" },
      { title: "深圳星动音雄演唱会 · 8K 全程", sub: "2025-12-27", bvid: "BV1HDviBZE17" },
      { title: "黄石东楚群星演唱会 · 官摄机位现场", sub: "2025-11-29", bvid: "BV1eHSPBtE6F" },
      { title: "浩瀚星光·燃动邹城群星演唱会 · 8K 全程", sub: "2025-11-22", bvid: "BV1igUxBpEQN" },
      { title: "武汉缪斯女王超级演唱会 · 《我们的爱》8K多机位", sub: "2025-11-15", bvid: "BV1ELyjBpE2D" },
      { title: "樟树群星演唱会 · 4K多机位全程", sub: "2025-10-18", bvid: "BV1BHWRzFEGi" },
      { title: "孙楠郑州演唱会（嘉宾）· 8K 嘉宾全程", sub: "2025-10-05", bvid: "BV1gvxgz8ERZ" },
      { title: "邯郸美丽中国踏歌行·礼乐成安音乐节 · 4K/双机位现场", sub: "2025-10-05", bvid: "BV1Hixpz7EkG" }
    ]
  },
  {
    groupTitle: "🎶 综艺舞台 · 《天赐的声音》第七季",
    items: [
      { title: "《是你没选我啊》（×欢子）", sub: "天赐的声音7 · 2026-06-26", bvid: "BV1G97G6iEhx" },
      { title: "《桃花诺》（×罗云熙）", sub: "天赐的声音7 · 2026-07-03", bvid: "BV1W2Tp6REjB" },
      { title: "《西厢寻他》（×刘宇）", sub: "天赐的声音7 · 2026-07-10", bvid: "BV1CjNj6PED7" },
      { title: "《西厢寻他》（×刘宇）· 未修音版直拍", sub: "天赐的声音7 · 2026-07-10", bvid: "BV13MNu64Enb" },
      { title: "《空心》（×刘端端）", sub: "天赐的声音7 · 2026-07-17", bvid: "BV1EKKH6gEwW" },
      { title: "《野心家》（×杨丞琳）", sub: "天赐的声音7 · 2026-07-24", bvid: "BV1ePgh6TELg" },
      { title: "《锈》（×张子墨）", sub: "天赐的声音7 · 2026-07-31", bvid: "BV1eyGF6xE9F" },
      { title: "《答案》（×王铮亮）", sub: "天赐的声音7 · 2026-08-07", bvid: "BV1VDu464E26" },
      { title: "《答案》（×王铮亮）· 另一版本", sub: "天赐的声音7 · 2026-08-07", bvid: "BV1JWgs6FET5" },
      { title: "《bad guy》（×周震南）", sub: "天赐的声音7 · 2026-08-21", bvid: "BV1ii8T6dEvN" },
      { title: "《bad guy》（×周震南）· 舞台全记录", sub: "天赐的声音7 · 2026-08-21", bvid: "BV1aWhG6PEMn" },
      { title: "《侧脸》（×刘端端）", sub: "天赐的声音7 · 2026-09-04", bvid: "BV1Xcbc6aEQ3" },
      { title: "《年少心动雨季》（收官舞台）", sub: "天赐的声音7 · 2026-09-04", bvid: "BV1RFbc6AExH" },
      { title: "《年少心动雨季》· 第13期精编版（节目方）", sub: "天赐的声音7 · 2026-09-04", bvid: "BV1KfYT6QEby" },
      { title: "《空心》幕后花絮（官方账号）", sub: "天赐的声音7", bvid: "BV1zxKp6LEHW" },
      { title: "《野心家》幕后花絮（官方账号）", sub: "天赐的声音7", bvid: "BV1wn3y6oEUL" },
      { title: "《锈》幕后花絮（官方账号）", sub: "天赐的声音7", bvid: "BV1dgM16kEfX" }
    ]
  },
  {
    groupTitle: "🎶 综艺舞台 · 《天赐的声音》往季与巅峰演唱会",
    items: [
      { title: "《跳舞的梵谷》（×尚雯婕，第二季）", sub: "2021-03-20", bvid: "BV1Vh411X7AN" },
      { title: "《余年》（×阿兰，第二季）", sub: "2021-03-21", bvid: "BV1ti4y1K78D" },
      { title: "《不鼓自鸣》（×尚雯婕，第二季）", sub: "2021-04-03", bvid: "BV1p54y1b7wM" },
      { title: "《无名之辈》（×唐汉霄，第三季）", sub: "2022-02-01", bvid: "BV13P4y1A7PX" },
      { title: "《蝴蝶夫人》（×王赫野，第三季）", sub: "2022-05-20", bvid: "BV1MF411L7Zw" },
      { title: "《画心》（×张信哲，第五季）", sub: "2024-05-03", bvid: "BV1fx4y1q7qi" },
      { title: "《画心》（×张信哲，第五季）· 纯享版", sub: "2024-05-03", bvid: "BV19f421U7LE" },
      { title: "天赐的声音巅峰演唱会 · 东莞站收官录制全程直拍", sub: "巅峰演唱会", bvid: "BV1BYuo6JE1w" },
      { title: "天赐的声音巅峰演唱会 · 徐州站巅峰演唱会自录", sub: "巅峰演唱会", bvid: "BV1XvD5BpE9C" }
    ]
  },
  {
    groupTitle: "🎶 综艺舞台 · 《声生不息·华流季》",
    items: [
      { title: "《此生不换》（第1期）", sub: "2025-11-21", bvid: "BV1ztULBFEB4" },
      { title: "《此生不换》· 重发舞台", sub: "2025-11-21", bvid: "BV1qMLV6uEvS" },
      { title: "第二期音乐现场合集", sub: "声生不息·华流季", bvid: "BV1XjUZBqEvm" },
      { title: "《天下》（×黄龄，第2期）", sub: "2025-11-28", bvid: "BV1dMSEBYEEe" },
      { title: "《天下》（×黄龄，第2期）· 另一版本", sub: "2025-11-28", bvid: "BV1bfSjBDEBt" },
      { title: "《再遗忘》（×张远，第4期）", sub: "2025-12-12", bvid: "BV1Spm7B7EY2" },
      { title: "《千年之恋》（×A-Lin，第6期）", sub: "2025-12-26", bvid: "BV146BeBqErv" },
      { title: "《别再问我什么是迪斯科》（×A-Lin，第7期）", sub: "2026-01-02", bvid: "BV1A1voBQEsd" },
      { title: "《房间》（×周兴哲，第8期）", sub: "2026-01-09", bvid: "BV1PwrTB8ECm" },
      { title: "《一点一滴》（×黄雅莉，第9期）", sub: "2026-01-16", bvid: "BV1qKkTBDEn8" },
      { title: "《小孩》（×苏有朋，第10期）", sub: "2026-01-23", bvid: "BV1eyzNBKENm" },
      { title: "《离开我的依赖》（×王赫野，第11期）", sub: "2026-01-30", bvid: "BV1CS6vBTEFJ" }
    ]
  },
  {
    groupTitle: "🎶 综艺舞台 · 《我们的歌》第四季 / 第六季",
    items: [
      { title: "《复仇的火焰在我心中燃烧》（综艺首秀）", sub: "我们的歌4 · 2022-10-10", bvid: "BV1Ae411L7za" },
      { title: "《爱上你只是我的错》（×詹雯婷）", sub: "我们的歌4 · 2022-10-10", bvid: "BV1xG411E7K5" },
      { title: "《没离开过》（×林志炫，男女对唱版）", sub: "我们的歌4 · 2022-10-14", bvid: "BV14W4y1J7fN" },
      { title: "《给电影人的情书》（×林志炫）", sub: "我们的歌4 · 2022-10-14", bvid: "BV17R4y1X7xT" },
      { title: "《千年之恋》无限轮回版（×林志炫）", sub: "我们的歌4 · 2022-10-30", bvid: "BV1Te4y1v7yF" },
      { title: "《你的样子》（×林志炫、杨丞琳、许靖韵）", sub: "我们的歌4 · 2022-11-27", bvid: "BV1GD4y1v7Fp" },
      { title: "《流浪的红舞鞋》（另一版）", sub: "我们的歌4 · 2022-11-27", bvid: "BV1mP411u7xU" },
      { title: "《离人》（×林志炫、刘迦）", sub: "我们的歌4 · 2022-12-11", bvid: "BV1K24y1X7ti" },
      { title: "《破茧》", sub: "我们的歌4", bvid: "BV1CP4y1y7Y6" },
      { title: "《流浪的红舞鞋》花腔版", sub: "我们的歌4", bvid: "BV14d4y1k7GZ" },
      { title: "《Time to say goodbye》（×林志炫，正确音频版）", sub: "我们的歌4", bvid: "BV1C24y1D7gx" },
      { title: "《鲁冰花》（×腾格尔）", sub: "我们的歌6 · 2024-08-18", bvid: "BV1rZ421T72r" },
      { title: "与迪玛希合作舞台", sub: "我们的歌6 · 2024-08-25", bvid: "BV1AW421X7rc" },
      { title: "《如歌》（×龚琳娜）", sub: "我们的歌6 · 2024-08-26", bvid: "BV1D9sLeEEKM" }
    ]
  },
  {
    groupTitle: "🎶 综艺舞台 · 《歌手》/《蒙面唱将》/《中国好声音》",
    items: [
      { title: "《歌手2024》《星辰大海》MIX《人鱼之歌》", sub: "2024-06-21", bvid: "BV1hz421z7nB" },
      { title: "《歌手2024》· 《星辰大海》4K 舞台", sub: "2024-06-21", bvid: "BV1kYKh6kEF6" },
      { title: "《歌手2024》彩排现场", sub: "2024-06-22", bvid: "BV1oM4m1m7iF" },
      { title: "《歌手·当打之年》奇袭歌手《少年他的奇幻漂流》· 资源补档", sub: "2020-02—04", bvid: "BV1Sh411a7iE" },
      { title: "《歌手·当打之年》奇袭歌手《少年他的奇幻漂流》· 现场", sub: "2020-02—04", bvid: "BV1wb421n7J7" },
      { title: "《蒙面唱将猜猜猜》第五季《她》（个人秀，未删减版）", sub: "2020-11-21", bvid: "BV1v5411V7iP" },
      { title: "《蒙面唱将猜猜猜》第五季《我们》（×唐汉霄）", sub: "2020-11-29", bvid: "BV1yt4y1a7hA" },
      { title: "《中国好声音》《all by myself》（2015 年好声音回忆）", sub: "2021-08-20", bvid: "BV1gQ4y1m72H" },
      { title: "《中国好声音》《带我去很远地方》（回到好声音首唱）", sub: "2021-09-22", bvid: "BV1B44y1b7Lf" }
    ]
  },
  {
    groupTitle: "✨ 晚会盛典与特别舞台",
    items: [
      { title: "《下一战歌手》总决赛 ×白举纲《山海》· 全开麦无修音 LIVE", sub: "2024-11-22", bvid: "BV19TBiYtEVn" },
      { title: "《下一战歌手》总决赛 ×白举纲《山海》· 舞台直拍", sub: "2024-11-22", bvid: "BV11pBiY7ExC" },
      { title: "《经典咏流传》《梅》", sub: "2023-06-12", bvid: "BV1MX4y1b76f" },
      { title: "《一路生花》", sub: "2024-03-05", bvid: "BV1ru4m1w7if" },
      { title: "《夏日青春歌会》摇滚版《你逆着光而来》", sub: "2023-09-06", bvid: "BV158411B7oe" },
      { title: "《小寒国风节》《血河》", sub: "2024-01-08", bvid: "BV1yk4y1X7iz" },
      { title: "第五届中央音乐学院「5·23」艺术节闭幕式《寸心》", sub: "2023-06-08", bvid: "BV1xj411Q7yf" },
      { title: "第22届电影频道传媒关注单元闭幕式压轴献唱", sub: "2025-06-24", bvid: "BV1aEKGznEW8" },
      { title: "《2024王者荣耀共创之夜》《人鱼之歌》", sub: "2024-10-27", bvid: "BV1vr13YCEjq" },
      { title: "《2024王者荣耀共创之夜》《人鱼之歌》· 魔星梦幻岛存档", sub: "2024-10-27", bvid: "BV1Bx1TYMEsb" },
      { title: "《王者荣耀共创之夜》（官方账号 1）", sub: "2026-10-27", bvid: "BV1ygxg6iEk8" },
      { title: "《王者荣耀共创之夜》（官方账号 2）", sub: "2026-10-27", bvid: "BV1pbxT6oEmp" },
      { title: "空军团拜会《伟大梦想》", sub: "2022-01-31", bvid: "BV1YZ4y1d79R" },
      { title: "上海国际电影节舞台《the diva dance》（×胡夏）", sub: "上海国际电影节", bvid: "BV1wo4y1E7bD" },
      { title: "2026 bilibili 毕业歌会 · 官方账号《星辰大海》", sub: "2026-05-30", bvid: "BV1DCVp6EEg8" },
      { title: "2026 bilibili 毕业歌会 · 官方账号《刻在我心底的名字》", sub: "2026-05-30", bvid: "BV19vVp69Ehs" },
      { title: "2026 bilibili 毕业歌会 · 毕业歌会官方《星辰大海》直拍", sub: "2026-05-30", bvid: "BV1fNV26aEWk" },
      { title: "2026 bilibili 毕业歌会 · 毕业歌会官方《刻在我心底的名字》直拍", sub: "2026-05-30", bvid: "BV1fNV26aEYU" },
      { title: "2026 bilibili 毕业歌会 · 官方账号助阵预告", sub: "2026-05-30", bvid: "BV1jmLp6eEnz" },
      { title: "《未来我来——2026五四青年节特别节目》· 央视五四晚会《愿你》", sub: "2026-05-04", bvid: "BV1ZBRiBvEq5" },
      { title: "《未来我来——2026五四青年节特别节目》· 完整版", sub: "2026-05-04", bvid: "BV15Zjg6wEm9" },
      { title: "央视五四晚会《青春遇见》", sub: "2024-05-04", bvid: "BV1om411C7hS" },
      { title: "央视五四晚会《理想》（×井胧）", sub: "2022-05-04", bvid: "BV1S5411R7MV" },
      { title: "央视五四晚会《曾经的模样》（×韩丹桐、张以恒）", sub: "2021-05-05", bvid: "BV1G5411377q" },
      { title: "央视跨年《带我去很远地方》", sub: "2025-12-31", bvid: "BV13XiuBvEWo" },
      { title: "央视跨年《篇章》（×徐梦桃、武大靖、王赫野）", sub: "2023-01-12", bvid: "BV1Q8411P7VR" },
      { title: "浙江卫视跨年《星辰大海》建党百年版现场首唱", sub: "2022-01-03", bvid: "BV11u411U7pF" },
      { title: "B站跨年晚会《重生》", sub: "2021-12-31", bvid: "BV1GM4y1F7Mb" },
      { title: "B站跨年晚会《重生》· 高音质版", sub: "2021-12-31", bvid: "BV1V44y1E7wr" },
      { title: "央视春晚《绿水青山》", sub: "2023-01-23", bvid: "BV1784y1j76e" },
      { title: "央视国庆晚会《篇章》", sub: "2023-10-01", bvid: "BV1Gm4y137Dm" },
      { title: "央视端午晚会《画中来》", sub: "2025-05-31", bvid: "BV1m17KzoEby" },
      { title: "辽宁春晚《万家灯火共团圆》（×孙楠）", sub: "2026-02-16", bvid: "BV1WVZNBwE8o" },
      { title: "湾区春晚《玫瑰星云》", sub: "2025-01-27", bvid: "BV1BRfSYxEg5" },
      { title: "湾区春晚《OKK》", sub: "2025-01-27", bvid: "BV1JQfSYtEKD" },
      { title: "江苏卫视春晚《跟着感觉走》", sub: "2021-02-13", bvid: "BV1SN411R7JT" }
    ]
  },
  {
    groupTitle: "💎 品牌发布会与商业活动",
    items: [
      { title: "上海，广汽埃安 Ray7 上市发布会 · 黄霄雲 Part 全网最全合集", sub: "2026-11-12", bvid: "BV1VvWC6rEaP" },
      { title: "上海，广汽埃安 Ray7 上市发布会 · 4K 全程（星辰大海+1357我的节拍+光之黎明）", sub: "2026-11-12", bvid: "BV1WqWd6ZE68" },
      { title: "上海，广汽埃安 Ray7 上市发布会 · 完整回顾", sub: "2026-11-12", bvid: "BV1S1Wa6NEDs" },
      { title: "电影《落凡尘》首映礼 · 《落凡尘》首唱完整版", sub: "2024-07-10", bvid: "BV1yyajefEzH" },
      { title: "电影《落凡尘》首映礼 · 坐轮椅现身首映礼", sub: "2024-07-10", bvid: "BV1Li421h7t4" },
      { title: "电影《落凡尘》首映礼 · 主创首映直播全程", sub: "2024-07-10", bvid: "BV1qT421k7Rk" }
    ]
  }
];

function renderOtherLives() {
  const container = document.getElementById("otherLivesContainer");
  if (!container) return;

  const frag = document.createDocumentFragment();
  OTHER_LIVE_GROUPS.forEach((group) => {
    const groupEl = document.createElement("div");
    groupEl.className = "glass-card live-group";

    const header = document.createElement("div");
    header.className = "collapsible-header";
    const h3 = document.createElement("h3");
    h3.textContent = `${group.groupTitle}（${group.items.length}）`;
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "glass-btn xs-btn collapse-toggle-btn";
    toggleBtn.setAttribute("aria-expanded", "true");
    toggleBtn.textContent = "收起";
    header.appendChild(h3);
    header.appendChild(toggleBtn);

    const body = document.createElement("div");
    body.className = "collapsible-body";
    const list = document.createElement("div");
    list.className = "live-list";

    group.items.forEach((v) => {
      const item = document.createElement("div");
      item.className = "live-item";
      item.dataset.bvid = v.bvid;

      const info = document.createElement("div");
      info.className = "live-info";
      const h4 = document.createElement("h4");
      h4.textContent = v.title;
      const p = document.createElement("p");
      p.textContent = `${v.sub} · ${v.bvid}`;
      info.appendChild(h4);
      info.appendChild(p);

      const actions = document.createElement("div");
      actions.className = "vlog-actions";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "glass-btn sm-btn live-play-btn";
      playBtn.textContent = "▶ 点击播放";

      const extLink = document.createElement("a");
      extLink.className = "glass-btn xs-btn";
      extLink.target = "_blank";
      extLink.rel = "noopener";
      extLink.href = `https://www.bilibili.com/video/${v.bvid}`;
      extLink.textContent = "B站打开 ↗";

      const slot = document.createElement("div");
      slot.className = "live-player-slot";

      actions.appendChild(playBtn);
      actions.appendChild(extLink);
      item.appendChild(info);
      item.appendChild(actions);
      item.appendChild(slot);
      list.appendChild(item);
    });

    body.appendChild(list);
    groupEl.appendChild(header);
    groupEl.appendChild(body);
    frag.appendChild(groupEl);
  });

  container.appendChild(frag);
}

function initCollapsibleSections() {
  document.querySelectorAll(".collapse-toggle-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const group = btn.closest(".live-group");
      const body = group ? group.querySelector(".collapsible-body") : null;
      if (!body) return;

      const isCollapsed = body.classList.toggle("collapsed");
      btn.textContent = isCollapsed ? "展开" : "收起";
      btn.setAttribute("aria-expanded", String(!isCollapsed));
    });
  });
}

function initLazyBilibiliLives() {
  renderOtherLives();
  let activeSlot = null;
  let activeBtn = null;

  document.querySelectorAll(".live-play-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = btn.closest(".live-item");
      const bvid = item ? item.dataset.bvid : "";
      const slot = item ? item.querySelector(".live-player-slot") : null;
      if (!slot || !bvid) return;

      if (activeSlot === slot) {
        slot.innerHTML = "";
        btn.textContent = "▶ 点击播放";
        activeSlot = null;
        activeBtn = null;
        return;
      }

      if (activeSlot) {
        activeSlot.innerHTML = "";
        if (activeBtn) activeBtn.textContent = "▶ 点击播放";
      }

      const iframe = document.createElement("iframe");
      iframe.src = `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bvid)}&page=1&high_quality=1&autoplay=1`;
      iframe.setAttribute("scrolling", "no");
      iframe.setAttribute("frameborder", "0");
      iframe.setAttribute("allowfullscreen", "true");
      iframe.title = "B站现场视频播放器";

      slot.appendChild(iframe);
      btn.textContent = "⏹ 收起播放器";
      activeSlot = slot;
      activeBtn = btn;
    });
  });
}

const TOUR_2_GROUPS = [
  {
    groupTitle: "🚀 宇宙无敌号 2.0 · 七城航线",
    items: [
      { title: "第 01 站 · 杭州（杭州奥体AT中心体育馆）", sub: "8.29 - 8.30", bvid: "BV1zwY36jE4U" },
      { title: "第 02 站 · 苏州（苏州奥林匹克体育中心体育馆）", sub: "9.26", bvid: "BV11fak6yEYt" },
      { title: "第 03 站 · 重庆（华熙生物·润百颜中心）", sub: "10.24", bvid: "BV1o24L6gE7o" },
      { title: "第 04 站 · 佛山（佛山国际体育文化演艺中心）", sub: "10.31", bvid: "BV1krsE6WEGn" },
      { title: "第 05 站 · 厦门（厦门奥林匹克体育中心凤凰体育馆）", sub: "11.28", bvid: "BV1VD1GzdE2V" },
      { title: "第 06 站 · 北京（国家体育馆）", sub: "12.12", bvid: "" },
      { title: "第 07 站 · 贵阳（家乡收官跨年 · 贵阳体育馆）", sub: "12.31", bvid: "" }
    ]
  }
];

const SPECIAL_MEMORY_GROUPS = [
  {
    groupTitle: "🏛️ 特殊记忆存档",
    items: [
      { title: "打开2.0 广州中山纪念堂", sub: "首场个人大型演唱会", bvid: "BV11j411i72K" },
      { title: "宇宙无敌号巡演 广州站", sub: "一巡广州场 · 2025-03-22", bvid: "BV1g2oiYqEiM" },
      { title: "宇宙无敌号巡演 成都站", sub: "一巡成都场 · 2025-05-24", bvid: "BV1dUjkzqEUj" },
      { title: "宇宙无敌号巡演 上海站", sub: "一巡上海场 · 2025-07-26", bvid: "BV1L48qzsESK" },
      { title: "宇宙无敌号巡演 宁波站", sub: "一巡宁波场 · 2025-08-23", bvid: "BV1pca3zPECZ" },
      { title: "宇宙无敌号巡演 天津站", sub: "一巡天津场 · 2025-12-20", bvid: "BV1hNq1BTEG8" },
      { title: "宇宙无敌号巡演 深圳收官站", sub: "一巡深圳场 · 2026-01-31", bvid: "BV1fd6WBYEZY" },
      { title: "澳门「星辰Starlight」美高梅音乐会", sub: "美高梅百宝箱 · 2026-06-20", bvid: "BV1fe7J6aEK2" },
      { title: "《星辰大海》演唱会版", sub: "特殊记忆", bvid: "BV1JSSZYbEQi" },
      { title: "面包摇", sub: "特殊记忆", bvid: "BV1vHjNzhEFM" }
    ]
  }
];

function renderGroupedBilibiliList(containerId, groups) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const frag = document.createDocumentFragment();
  groups.forEach((group) => {
    const groupEl = document.createElement("div");
    groupEl.className = "glass-card live-group";

    const header = document.createElement("div");
    header.className = "collapsible-header";
    const h3 = document.createElement("h3");
    h3.textContent = `${group.groupTitle}（${group.items.length}）`;

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "glass-btn xs-btn collapse-toggle-btn";
    toggleBtn.setAttribute("aria-expanded", "true");
    toggleBtn.textContent = "收起";

    header.appendChild(h3);
    header.appendChild(toggleBtn);

    const body = document.createElement("div");
    body.className = "collapsible-body";
    const list = document.createElement("div");
    list.className = "live-list";

    group.items.forEach((v) => {
      const item = document.createElement("div");
      item.className = "row-entry";
      item.dataset.bvid = v.bvid || "";

      const info = document.createElement("div");
      info.className = "row-main";
      const h4 = document.createElement("h4");
      h4.textContent = v.title;
      const p = document.createElement("p");
      p.textContent = v.bvid ? `${v.sub} · ${v.bvid}` : `${v.sub} · 待填 BV 号`;
      info.appendChild(h4);
      info.appendChild(p);

      const actions = document.createElement("div");
      actions.className = "row-actions";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "glass-btn sm-btn row-play-btn";
      playBtn.textContent = "▶ 点击播放";
      actions.appendChild(playBtn);

      if (v.bvid) {
        const extLink = document.createElement("a");
        extLink.className = "glass-btn xs-btn";
        extLink.target = "_blank";
        extLink.rel = "noopener";
        extLink.href = `https://www.bilibili.com/video/${v.bvid}`;
        extLink.textContent = "B站打开 ↗";
        actions.appendChild(extLink);
      }

      const slot = document.createElement("div");
      slot.className = "row-player-slot";

      item.appendChild(info);
      item.appendChild(actions);
      item.appendChild(slot);
      list.appendChild(item);
    });

    body.appendChild(list);
    groupEl.appendChild(header);
    groupEl.appendChild(body);
    frag.appendChild(groupEl);
  });

  container.innerHTML = "";
  container.appendChild(frag);
}

function bindRowPlayers(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  let activeSlot = null;
  let activeBtn = null;

  container.querySelectorAll(".row-play-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = btn.closest(".row-entry");
      const bvid = (item ? item.dataset.bvid : "").trim();
      const slot = item ? item.querySelector(".row-player-slot") : null;
      if (!slot) return;

      if (activeSlot === slot) {
        slot.innerHTML = "";
        btn.textContent = "▶ 点击播放";
        activeSlot = null;
        activeBtn = null;
        return;
      }

      if (!bvid) {
        showToast("该条目暂未填写 B 站 BV 号");
        return;
      }

      if (activeSlot) {
        activeSlot.innerHTML = "";
        if (activeBtn) activeBtn.textContent = "▶ 点击播放";
      }

      const iframe = document.createElement("iframe");
      iframe.src = `https://player.bilibili.com/player.html?bvid=${encodeURIComponent(bvid)}&page=1&high_quality=1&autoplay=1`;
      iframe.setAttribute("scrolling", "no");
      iframe.setAttribute("frameborder", "0");
      iframe.setAttribute("allowfullscreen", "true");
      iframe.title = "B站视频播放器";

      slot.appendChild(iframe);
      btn.textContent = "⏹ 收起播放器";
      activeSlot = slot;
      activeBtn = btn;
    });
  });
}

function initTourSection() {
  renderGroupedBilibiliList("tourListContainer", TOUR_2_GROUPS);
  bindRowPlayers("tourListContainer");
}

function initSpecialMemoriesSection() {
  renderGroupedBilibiliList("memoriesListContainer", SPECIAL_MEMORY_GROUPS);
  bindRowPlayers("memoriesListContainer");
}

const QUOTE_GROUPS = [
  {
    "groupTitle": "✨ 金句速览（30条）",
    "items": [
      {
        "num": "01",
        "quote": "不管做什么，我都要拿第一！",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "02",
        "quote": "我做自己的观众就好。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "03",
        "quote": "我喜欢音乐超过了一切。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "04",
        "quote": "当然是歌手，我的本质就是歌手。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "05",
        "quote": "我想好好沉淀，要发就发最好的。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "06",
        "quote": "技巧是什么呢，它一定是一个基本功。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "07",
        "quote": "我当下的感受是什么，我就会有怎样的演绎。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "08",
        "quote": "从16岁大家就觉得我炫技，那可能是我出生到现在，对音乐的理解的全部积累。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "09",
        "quote": "我没有在关心我要不要火什么的，我只是想，这首歌是不是真的能鼓励到更多人。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "10",
        "quote": "能给你们一点点力量一点点光也好，这对我来说就足够了。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "11",
        "quote": "我知道我在做梦啊，但是人呐，要有梦想才能前进。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "12",
        "quote": "如果没有你们，今天的演唱会真的就只是一场非常冒险的梦。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "13",
        "quote": "这场演唱会，是我们共同的作品。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "14",
        "quote": "今天的你们，比我要耀眼非常非常非常的多。你们是我见过，最闪亮的魔星。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "15",
        "quote": "我要将宇宙无敌号，开到非常非常远的地方，去见你们。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "16",
        "quote": "谢谢你们一直都在，成为我小小宇宙中的，星辰大海！",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "17",
        "quote": "你不用成为任何人，只需要做你自己。",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      },
      {
        "num": "18",
        "quote": "你们在，我在，星辰大海永远在。",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      },
      {
        "num": "19",
        "quote": "台下万千星光，是双向奔赴的底气。",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "20",
        "quote": "代表作对我来说是蛮骄傲的一件事情……如果没有这首歌，就没有现在的我。",
        "source": "新浪网报道，《天赐的声音7》2026"
      },
      {
        "num": "21",
        "quote": "我也是肯定会永远唱一辈子。",
        "source": "新浪网报道，《天赐的声音7》2026"
      },
      {
        "num": "22",
        "quote": "爱当然是因为给了我很多舞台的机会……恨嘛，其实就是一年一次真的很不过瘾啊。",
        "source": "新浪网报道，《天赐的声音7》2026"
      },
      {
        "num": "23",
        "quote": "你感受不到我刚刚投入的感情，那就算了吧。",
        "source": "今日头条邹小樱点评文章，2024"
      },
      {
        "num": "24",
        "quote": "没有关系，总有感受到我的人。",
        "source": "今日头条邹小樱点评文章，2024"
      },
      {
        "num": "25",
        "quote": "反正刚刚这首歌，我唱得很爽。",
        "source": "今日头条邹小樱点评文章，2024"
      },
      {
        "num": "26",
        "quote": "别害怕，烟会消雨会散。",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "27",
        "quote": "以梦为马，奔赴《星辰大海》。",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "28",
        "quote": "这辈子的时间都不够我给你们唱歌。",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "29",
        "quote": "出道9年终于发了第一张专辑，这也是我一直以来的梦想。整张专辑都是我的心血。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "30",
        "quote": "我感觉做这张专辑差点把我的命都搭进去了。",
        "source": "南方+独家专访，2025-01-26"
      }
    ]
  },
  {
    "groupTitle": "🎤 演唱会与现场发言",
    "items": [
      {
        "num": "031",
        "quote": "我也有在网上看到很多人在给我做魔性的视频，一直在向别人安利我。很努力地想让很多的人，更多的人听到我的歌。你们做的所有所有的这些，我都看得到，谢谢你们一路以来的支持。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "032",
        "quote": "如果没有你们，今天的演唱会真的就只是一场非常冒险的梦。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "033",
        "quote": "这场演唱会，是我们共同的作品。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "034",
        "quote": "今天的你们，比我要耀眼非常非常非常的多。你们是我见过，最闪亮的魔星。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "035",
        "quote": "其实我觉得，创作的意义，就是能够陪伴我们，在不同的阶段，让我度过了不同的人生，能够在彼此的人生中，留下一点点印记。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "036",
        "quote": "就像今天，就像昨天，我记得每一个魔星的脸，我好幸运。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "037",
        "quote": "谢谢你们喜欢我。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "038",
        "quote": "我要将宇宙无敌号，开到非常非常远的地方，去见你们。",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "039",
        "quote": "谢谢你们一直都在，成为我小小宇宙中的，星辰大海！",
        "source": "北京「宇宙无敌号」万人演唱会现场，粉丝听写"
      },
      {
        "num": "040",
        "quote": "谢谢你们能来，谢谢你们一直都在。",
        "source": "广州「打开」演唱会现场发言，粉丝整理"
      },
      {
        "num": "041",
        "quote": "我一定要让你们觉得今天晚上是值得的，我一定要证明你们爱我也是值得的。",
        "source": "广州「打开」演唱会现场发言，粉丝整理"
      },
      {
        "num": "042",
        "quote": "我的歌迷朋友们也一直支持着我。",
        "source": "北京「宇宙无敌号」演唱会 VCR/感谢环节，粉丝整理"
      },
      {
        "num": "043",
        "quote": "感谢今晚来看我演出的你们。",
        "source": "北京「宇宙无敌号」演唱会 VCR/感谢环节，粉丝整理"
      },
      {
        "num": "044",
        "quote": "感谢成就了今晚演唱会的你们所有人，我最亲爱的你们。",
        "source": "北京「宇宙无敌号」演唱会 VCR/感谢环节，粉丝整理"
      },
      {
        "num": "045",
        "quote": "这一场演唱会是我们共同的作品，今天的你们要比我耀眼非常非常非常得多，你们是我见过最闪耀的魔星。",
        "source": "北京「宇宙无敌号」演唱会 VCR/感谢环节，粉丝整理"
      },
      {
        "num": "046",
        "quote": "我曾经以为站在光芒下就必须完美，要所有人喜欢。后来才明白，我做不到，没有人能做到。",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      },
      {
        "num": "047",
        "quote": "旁人的议论不重要，重要的是把我从人海里找到、始终相信我的你们。",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      },
      {
        "num": "048",
        "quote": "每当我怀疑自己，台下整片星光都在告诉我：黄霄雲，你不用成为任何人，只需要做你自己。",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      },
      {
        "num": "049",
        "quote": "谢谢你们陪宇宙无敌号穿越星海，走过光明与低谷，是你们的目光，给这艘小船源源不断的燃料。",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      },
      {
        "num": "050",
        "quote": "记住，这片宇宙，不能少宇宙无敌号的每一位魔星。",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      },
      {
        "num": "051",
        "quote": "无论今后我们散落在哪颗星球，只要你们需要，我会永远用歌声为你们点亮灯塔。",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      },
      {
        "num": "052",
        "quote": "你们在，我在，星辰大海永远在。今年有你们，我真的太幸福了。",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      },
      {
        "num": "053",
        "quote": "谢谢你们，不远万里奔赴这场约定，也是因为你们，宇宙无敌号可以行驶越来越远！",
        "source": "「宇宙无敌号」巡演现场发言，媒体/粉丝整理"
      }
    ]
  },
  {
    "groupTitle": "🎶 综艺节目发言",
    "items": [
      {
        "num": "054",
        "quote": "我来了，周五歌手见！（官宣冲榜歌手时的发文）",
        "source": "潇湘晨报/今日头条报道，2024-06-19"
      },
      {
        "num": "055",
        "quote": "非常感谢《歌手》又想起我了。",
        "source": "广州日报新花城报道，2024-06-21"
      },
      {
        "num": "056",
        "quote": "当年参加这个节目是有遗憾的，而如今的自己正处于\"当打之年\"，回到《歌手》舞台不想留下遗憾。",
        "source": "广州日报新花城报道，2024-06-21"
      },
      {
        "num": "057",
        "quote": "结果已经猜到。以后继续加油就好了。（冲榜失败后）",
        "source": "凤凰视频《黄霄雲回应歌手冲榜失败》，2024-06"
      },
      {
        "num": "058",
        "quote": "时隔4年带上代表作回到歌手舞台，非常满足了。（回应冲榜失败）",
        "source": "凤凰视频《黄霄雲回应歌手冲榜失败》，2024-06"
      },
      {
        "num": "059",
        "quote": "也不是我心急，因为我就是冲着毛不易来的。",
        "source": "海峡网/中国周刊报道，2020-04"
      },
      {
        "num": "060",
        "quote": "毛不易老师的歌声很感人，我也很羡慕这样的歌手，但是，我就是敢挑战他，因为我的风格跟他完全不一样，我就是想看一下观众的反应。",
        "source": "海峡网/中国周刊报道，2020-04"
      },
      {
        "num": "061",
        "quote": "唱歌没有情感，也是我一直都很困扰的一个问题，因为确实经验比较少，我可能太看重每一场舞台的表演，特别注重每一个舞台的机会，短短的几分钟，总是会把自己学到的很多东西，全都放在这几分钟里面，但是可能铺得太满了，让人会听着很疲倦。",
        "source": "腾讯新闻/新浪财经报道，2020-04"
      },
      {
        "num": "062",
        "quote": "首先我要感谢所有关注我的人，我也会去反思自己，我想把心沉下来，去考虑自己到底需要什么，因为我最近在网上遭受到了很多争议声。",
        "source": "腾讯新闻/新浪财经报道，2020-04"
      },
      {
        "num": "063",
        "quote": "可能是我当初不够成熟，说了一些不妥当的话，大家对我有误解，全网都很讨厌我，被骂人品差，我不知道该怎么做，笑也不对，哭也不对。",
        "source": "腾讯新闻/新浪财经报道，2020-04"
      },
      {
        "num": "064",
        "quote": "很多人觉得我人品有问题，所以，他们不会把注意力放在我的歌上面。",
        "source": "腾讯新闻/新浪财经报道，2020-04"
      },
      {
        "num": "065",
        "quote": "心疼家人被连累，我可以承受，但是，看到家人难过就不行，我从来没有见过爸爸哭，有一天我却看到爸爸躲在房间里偷偷哭，我觉得很对不起自己的家人。",
        "source": "腾讯新闻/新浪财经报道，2020-04"
      },
      {
        "num": "066",
        "quote": "你感受不到我刚刚投入的感情，那就算了吧。",
        "source": "今日头条邹小樱点评文章，2024"
      },
      {
        "num": "067",
        "quote": "保持自己独有个性的唱法，反正刚刚这首歌，我唱得很爽。",
        "source": "今日头条邹小樱点评文章，2024"
      },
      {
        "num": "068",
        "quote": "没有关系，总有感受到我的人。",
        "source": "今日头条邹小樱点评文章，2024"
      },
      {
        "num": "069",
        "quote": "唱出AI也没有错……（哽咽）",
        "source": "今日头条邹小樱点评文章，2024"
      },
      {
        "num": "070",
        "quote": "我觉得天赐的声音是让我又爱又恨的一个节目啊。",
        "source": "新浪网报道，《天赐的声音7》2026"
      },
      {
        "num": "071",
        "quote": "爱当然是因为给了我很多舞台的机会，也让大家听到我的音乐。恨嘛，其实就是一年一次真的很不过瘾啊。",
        "source": "新浪网报道，《天赐的声音7》2026"
      },
      {
        "num": "072",
        "quote": "代表作对我来说是蛮骄傲的一件事情，可能有的人说我比较依赖代表作，依赖《星辰大海》。但其实我觉得如果没有这首歌，就没有现在的我，我还是非常感谢我的代表作，我也是肯定会永远唱一辈子。",
        "source": "新浪网报道，《天赐的声音7》2026"
      },
      {
        "num": "073",
        "quote": "我在\"好声音\"舞台许下的愿望都实现了。我曾说，我一定要考上中央音乐学院，我成功了；我还说我的梦想是有自己的代表作，现在也在一步步实现……",
        "source": "羊城晚报/菏泽日报报道，2021-08"
      },
      {
        "num": "074",
        "quote": "我可以先转身观察学员的表现能力，是否与他们的声音相匹配。",
        "source": "羊城晚报/菏泽日报报道，2021-08"
      }
    ]
  },
  {
    "groupTitle": "🎙️ 媒体专访原话",
    "items": [
      {
        "num": "075",
        "quote": "让大家重新认识一下我其实只是一个少女，刚刚进入到社会有一些对于世界的疑问，带着疑问在成长。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "076",
        "quote": "不管那些声音多烦杂，我不想去在乎，我做自己的观众就好。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "077",
        "quote": "我觉得自己喜欢是最重要的，唱歌本来是件很开心的事情，不要有那么多负担。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "078",
        "quote": "音乐只要是好听的，不管什么大歌小歌，也希望粉丝能够理解一下。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "079",
        "quote": "作为歌手，发专辑，有自己的代表作，我觉得是很重要的，是个里程碑。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "080",
        "quote": "小时候是因为爸爸妈妈的影响。他们就是因为音乐认识的。家里经常放一些老艺术家的歌，像《说句心里话》《好日子》这些。我当时特别小，但是一听就会唱，一家人就在家里一起唱歌，非常好玩。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "081",
        "quote": "小时候看到爸爸妈妈在台上唱歌，我也想到台上去唱，当时并不懂什么是歌手。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "082",
        "quote": "小时候没有想一定要拿什么奖，就想去玩一玩。第一次参加比赛我就拿了个第一名，得到了一个书包。我当时还不懂，但特别开心，然后想下次有比赛我还要去比。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "083",
        "quote": "初中一次比赛又拿到了第一名，从此以后我就有一个决心，不管做什么，我都要拿第一。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "084",
        "quote": "小时候我就特别独立，可能幼儿园的时候爸爸妈妈还会接送，但是从小学一年级开始我就自己去上学了。每天早上天黑黑的，一起来就自己扎头发，吃东西，然后去上学。我现在想想都觉得自己真的很努力。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "085",
        "quote": "喜欢音乐超过了一切，一回到家我就想一直唱歌，不想写作业，天天被爸爸骂，妈妈也拿着衣架吓我，让我好好学习。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "086",
        "quote": "我小学的时候成绩还好，初中就是倒数了哈哈，因为当时去考音乐学校，所有工夫全放在音乐上面了。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "087",
        "quote": "非常艰难。一般艺考都会找老师一对一辅导，要花很多钱，我不想让爸爸妈妈有很多负担，就一直安慰他们说我可以自己学，我一定会考第一名的。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "088",
        "quote": "但第一次高考特别粗心，没有涂答题卡，还因为吃了过期蛋糕吐了，最后两门也没有考得很好。其实那时候成绩出来也有可以去的学校，但我太向往中央音乐学院了，我想要去就要去最好的学校就读，所以重新又考了一年。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "089",
        "quote": "我在好声音上面说过，我一定会考上中央音乐学院的，我已经承诺了。这也是我从小的梦想，所以说我一定要考上。参加完好声音之后确实有很多很多机会，但是我都没有去抓，一心想考学。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "090",
        "quote": "综艺让我越来越自然了。我以前参加节目总是绷着，参加多了之后，就想学习前辈们很自然的样子。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "091",
        "quote": "参加\"歌手\"的时候旁边坐着郭涛，每一次都推我去跟各位前辈打招呼，我觉得特别不好意思，心跳特别快。现在放得开一些了，但还是不够自然，跟平时不太一样。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "092",
        "quote": "我会去看粉丝的\"超话\"，偷窥一下粉丝群。他们可能不知道我有没有在看粉丝群，但是每一个粉丝都在说\"加油\"\"最棒\"\"永远支持你\"。只要看到他们说的这些话，只要身边的朋友给我一些鼓励，我就马上会打起精神来。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "093",
        "quote": "当然是歌手，我的本质就是歌手。未来我想做一个创作人，现在有天天想一些好听的旋律，但是近期是不会发的，我想好好沉淀，要发就发最好的。",
        "source": "《WONDERLAND.》专访，2021-01-27"
      },
      {
        "num": "094",
        "quote": "各位全球华语广播歌曲排行榜的听众们大家好，我是黄霄雲。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "095",
        "quote": "最近还挺忙的，忙着学习，忙着准备毕业的事情，唱一些歌剧咏叹调啊，然后忙着吃东西，胖了好多。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "096",
        "quote": "学生时代就是用来丰富自己的知识，精进自己的专业的。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "097",
        "quote": "还有很大的收获，就是我的学生时代收获了许多魔星。从我第一次来北京到后来我参加节目，慢慢有越来越多的魔星陪着我，到现在已经是一个大家庭了，好梦幻。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "098",
        "quote": "算不上是忠告了，我的个人经历吧就是，大学生最好在考学的时候就明确自己未来要干什么，不要为了去上某个大学而去学自己不喜欢的专业，然后耽误了自己整个学生时光，当然我没有在说我啊。最好找到一个明确的目标，自己喜欢的事情，并且是自己能做的好的事情，然后再朝着这个方向去努力，最后呢就是不要虚度光阴啊，一定要珍惜大学时光。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "099",
        "quote": "感谢在学生时代陪伴我的家人，支持我的老师同学，还有给我很多关心的魔星。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "100",
        "quote": "我一听到这首歌的时候就很洗脑，就蛮喜欢的，然后特别是那一句\"雨下了整夜\"，挺抓我的，我看大家的反馈的都说这一句很好听，这就是缘分吧。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "101",
        "quote": "跟王赫野是在21年天赐的声音认识的，他当时刚刚出道。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "102",
        "quote": "当时大家都在想，这个前奏应该要怎么样比较好，到底用什么乐器让它丰富一点，后来就想到用人声，我就哼唱了一段那个旋律，然后就跟我的《打开》很像，我就干脆就这么用了哈哈。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "103",
        "quote": "我去录这首歌也比较临时，前那段时间我每天都在练美声，所以说大家应该也能听出来，会有一点那种鼻音闷闷的感觉。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "104",
        "quote": "奈何奈何哇我的天，这首歌在它发布之前我已经循环了半年了。首先我非常喜欢这首歌的旋律、编曲、混音，我觉得他们把这首歌的质感做得很好，这是我近期最满意的一首歌。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "105",
        "quote": "我去揣摩和改变不单单是因为这首歌，而是因为我的审美一直在变。我对我的声音呢要求也非常高，每一个年龄阶段都会有不同的喜好，并且每个年龄都会发现跟之前不一样的东西。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "106",
        "quote": "我没有做过什么特别的揣摩，其实我就是自然而然地去流露我想表达的东西。我在唱的时候脑子里就有很多画面，同时这个旋律呢跟歌词也非常打动我，有那种无奈的感觉，我整个人完全是进去的一个状态，所以录得很快很顺。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "107",
        "quote": "我的父母呢他们都很喜欢音乐，我妈妈呢以前是钢琴专业的，我爸爸是萨克斯专业的，他们两个也因此结缘就生下了我。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "108",
        "quote": "我爸爸2岁的时候就叫我摸钢琴，3岁的时候开始教我打架子鼓。但是我们家乡那边音乐环境没有那么好，就是一个非常小的县城，但他们从小就带我参加一些小比赛，结果我一直拿第一，他们就觉得我挺有天赋。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "109",
        "quote": "高中那年其实挺苦的，省吃俭用，每天去琴房，周末也在琴房，琴房就是我的宿舍，我也不会跟室友出去玩，过得很苦也很努力。每一次离开家都会哭，就是我觉得应该在外读书的学生们应该都能懂这种感觉，特别是离开家的前天晚上，就非常舍不得，觉得自己的家人真的好不容易。但是这些经历呢也铸就了现在的我。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "110",
        "quote": "一想到那个时候就非常想哭，我觉得爸爸很辛苦一直带我考学，真的很不容易。我的妈妈也非常不容易，我真的非常感谢我的家人，他们对我的启发是最最最最重要的，给我天赋，对我很支持，对我非常的关爱，而且非常信任我。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "111",
        "quote": "我在北京读书，因为离贵州太远了他们就很相信我，就从来就没有来过，但是我也没有想让他们特地跑一趟，因为实在太远了。这些经历真的是很珍贵。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "112",
        "quote": "在唱歌中，这个技巧其实就相当于你在建房子，你要搭好一个基底，才能往上伸展出其他的东西。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "113",
        "quote": "技巧是什么呢，它一定是一个基本功。如果你喜欢唱歌，你可以只当一个音乐爱好者，也可以做一位专业的歌手，但是我作为一名歌手，我一定要用到我所学到的东西基本功，不然我学他干什么，就想当然的去演唱吗？",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "114",
        "quote": "但其实别人不说我有技巧，我没有觉得我自己有什么技巧，我也没觉得我会什么技巧，因为在演唱中我真没想太多。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "115",
        "quote": "从16岁大家就觉得我炫技，那可能是我出生到现在，对音乐的理解的全部积累，自然而然地形成了一种唱歌的模式，可能我的审美也是就这样吧。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "116",
        "quote": "我没有倾向于哪一种，我只针对于这个歌用我的理解和表达，用我自己的方式去赋予它一个新的生命，它并不是一个固化的演唱。我当下的感受是什么，我就会有怎样的演绎。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "117",
        "quote": "其实我挺不赞同大家说我什么学院派唱法，我要澄清一下，我唱流行歌，弹琴弹唱从小到大都是自学。当然我爸爸刚开始家人会引导我呀，我爸爸肯定也会教我弹，启蒙呢弹钢琴嘛，但是之后我全是野路子，就从来没有系统的学习过流行演唱。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "118",
        "quote": "我觉得应该有跟我一样的人，就是你听完这首歌你就马上会弹，就可能是一种乐感感觉吧，但是我真的没有机会说是学过流行演唱。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "119",
        "quote": "为什么说是学院派，可能这是因为我就读于中央音乐学院，高中在中国音乐学院附中，但是我在这两个学校里面，学的最多的呢，就是视唱练耳，并没有说任何系统的学习流行音乐的知识。流行音乐从小到大也一直都是自学，因为我非常喜欢自己去摸索的，自己研究。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "120",
        "quote": "而且呢很多人可能也不知道，美声跟流行确实是打架的，所以我在从高中学美声开始，一直在跟自己做斗争，一直在打架。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "121",
        "quote": "学院派只能体现在我的乐理知识吧，乐理这个东西是真的非常重要，一定要好好学。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "122",
        "quote": "星辰大海那首歌出圈，我冥冥之中有预料到，我也不知道为什么就是觉得它会火，就这个旋律反正我真的是很喜欢。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "123",
        "quote": "其实这首歌也是我很努力争取来的，本来可能大家没有机会听到我唱，所以说这个很有缘分哈。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "124",
        "quote": "这首歌我看到有很多用在正能量短视频中的人，包括至今奋斗在一线的工作者们，我看到这些是非常非常的欣慰开心。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "125",
        "quote": "我没有在关心我要不要火什么的，我只是想，这首歌是不是真的能鼓励到更多人。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "126",
        "quote": "我同学也曾经跟我说过，他听了我的星辰大海1000多遍，因为他有重度抑郁症，他就是从这首歌里面走出来的，我真的是超开心听到这个话。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "127",
        "quote": "我最欣慰的就是看到这种评论，比如说\"黄霄雲你的歌陪伴了我人生低谷\"\"你的打开陪伴我高考\"之类的，我居然能够用我这么一点点薄弱的力量，能给你们带来一点什么，能给你们一点点力量一点点光也好，这对我来说就足够了。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "128",
        "quote": "我在演唱这首歌的时候，脑子里的画面就是非常幸福的。当这首歌前奏一响起，我眼前的一整个世界就明朗起来了。开始演唱的时候，我就觉得这个世界是我的，非常自信的感觉，整个身体整个神经都是热血沸腾的，就是不管唱的好不好，咱就是说一定要自信。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "129",
        "quote": "如果有机会的话，想在鸟巢开一场演唱会，这个对我意义挺大的啊。我知道我在做梦啊，但是人呐，要有梦想才能前进。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "130",
        "quote": "谢谢你们听我说话哈哈。",
        "source": "《全球华语广播歌曲排行榜》「每周一星」专访，2022-06"
      },
      {
        "num": "131",
        "quote": "我感觉我跟广东很有缘分。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "132",
        "quote": "之前我的第一场演唱会就是在广州开的，所以新巡演的第一站还是定在广州，我对这里的情感蛮浓烈的。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "133",
        "quote": "我听到《OKK》这首歌的demo时就觉得很洗脑，旋律很新奇，是我之前没有唱过的风格，觉得蛮有意思的。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "134",
        "quote": "因为《OKK》这个舞我也在学，彩排的时候还没能太记得住舞步，我就一直看他们，他们怎么跳我就怎么跳。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "135",
        "quote": "没什么挑战，因为我之前也有吊过威亚。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "136",
        "quote": "在《玫瑰星云》还没有正式发行的时候，我来到广州开了自己的第一场个人演唱会，那时我就自弹自唱了《玫瑰星云》未填词的版本。这次能在广东卫视蛇年湾区春晚上唱完整的版本，我非常开心。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "137",
        "quote": "《玫瑰星云》发行之际适逢2024巴黎奥运会正在举行……选在去年夏天发行也是希望能为赛场上拼搏的奥运健儿们加油打气。（该段为记者转述大意，非逐字引语，仅作背景）",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "138",
        "quote": "它是我的第一张专辑，出道9年终于发了第一张专辑，这也是我一直以来的梦想。整张专辑都是我的心血。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "139",
        "quote": "我感觉做这张专辑差点把我的命都搭进去了。最深刻的感受就是累。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "140",
        "quote": "因为什么东西都是自己做，后来才觉得原来我真的可以做这些。在我没有做这张专辑时，我觉得自己没有这么大的能力，能够去完成一张10首歌的原创专辑。虽然整个过程很累，但也很开心。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "141",
        "quote": "特别是在写《没了我你依然拥有太阳》的时候，因为我没有那种很痛的经历，所以我看了很多大家的评论。我觉得是大家的故事让这首歌变得完整了。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "142",
        "quote": "我前年在广州第一次开演唱会的时候说，我的下一个目标是万人演唱会，现在flag终于实现了！还记得前年是在中山纪念堂，那时候是千人（级别）的，现在能够在广州开万人演唱会了，我觉得我跟\"魔星\"们都成长了。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "143",
        "quote": "之前我觉得我没有一些自己创作的作品，但上次广州演唱会也没憋住，唱了一下《玫瑰星云》没有歌词的版本。这次广州演唱会一定会唱《玫瑰星云》，因为北京场没有唱，\"魔星\"们应该也比较遗憾。",
        "source": "南方+独家专访，2025-01-26"
      },
      {
        "num": "144",
        "quote": "观众朋友们大家好，我是黄霄雲，在这里祝大家新年快乐，万事如意。",
        "source": "光明网新年献唱采访，2025-02-01"
      },
      {
        "num": "145",
        "quote": "这是第二次来这里了，上一次我唱的是美声，而这一次我挑战了流行歌曲，感觉非常不一样，我也非常开心能有这样的尝试。",
        "source": "光明网新年献唱采访，2025-02-01"
      },
      {
        "num": "146",
        "quote": "那一年对我来说是收获满满的一年。我发行了自己的第一张原创专辑，这对我来说意义非凡，它不仅是我音乐梦想的起点，更是我对音乐的热爱与执着的见证。紧接着，我在北京成功举办了人生中第一场万人演唱会，而且一连开了两场。现在回想起来，那一切都好像是一场梦，那么美好，那么不可思议。",
        "source": "光明网新年献唱采访，2025-02-01"
      },
      {
        "num": "147",
        "quote": "因为有了去年的积累和沉淀，我现在更有自信了。我计划在今年开启我的巡演之旅，将我的音乐带到更多城市，与更多喜欢我的歌迷们见面。这将是我音乐生涯中的又一个重要里程碑，我非常期待与大家一起分享这份音乐的喜悦和感动。",
        "source": "光明网新年献唱采访，2025-02-01"
      },
      {
        "num": "148",
        "quote": "很幸运。（谈《星辰大海》爆火）",
        "source": "《中国日报》专访，2026-01"
      },
      {
        "num": "149",
        "quote": "炫技。（谈参加《声生不息》的心态：\"既想'炫技'，更想展现一个与以往形象不同的、温暖人心的自己\"）",
        "source": "《中国日报》专访，2026-01"
      }
    ]
  },
  {
    "groupTitle": "📱 微博原文",
    "items": [
      {
        "num": "150",
        "quote": "这辈子的时间都不够我给你们唱歌。（微博个人简介）",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "151",
        "quote": "我来了，周五歌手见！（2024-06-19，官宣《歌手2024》冲榜）",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "152",
        "quote": "以梦为马，奔赴《星辰大海》。（2024-06-21）",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "153",
        "quote": "别害怕，烟会消雨会散。（2024年7月，受伤后发文）",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "154",
        "quote": "2025宇宙无敌号圆满收官🎉 今天真的超级超级超级开心!!!!!感谢姐姐黄龄今天来为「宇宙无敌号」保驾护航~也谢谢每一位支持我的魔星，因为你们的存在我的幸福才会超级加倍!",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "155",
        "quote": "谢谢你们，不远万里奔赴这场约定，也是因为你们，宇宙无敌号可以行驶越来越远！本周，我们继续厦门见！",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "156",
        "quote": "今天太燃了各位!!!!!!!太舍不得了!!!!回去一定要注意安全!!!!我们宁波见啊啊啊啊!!!!!我爱你们!!!!",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "157",
        "quote": "南通真的太热情了!!!!!",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "158",
        "quote": "谢谢上虞让我拥有了一个很难忘的雨夜🩷",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "159",
        "quote": "舞台模式已开启！出发!!",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "160",
        "quote": "耳机分你一半！一起听《年少心动雨季》吧！",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "161",
        "quote": "在梅雨季来临之时，和我一起循环《年少心动雨季》吧！",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "162",
        "quote": "今天我们在哪里？！",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "163",
        "quote": "漫天彩带像你们的爱意一样 将我淹没啦!! 厦门再见！谢谢你们!!下一站——北京见!!",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "164",
        "quote": "泪水打湿洋芋粑，又香又麻又想它！贵阳！贵阳！贵阳！我肥来了！12/31我们一起跨年!!!",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "165",
        "quote": "爱谈不谈幕后创作vlog来啦!! 所以…爱 敢不敢？",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "166",
        "quote": "星辰大海，永不止步，祝航天员平安凯旋！",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "167",
        "quote": "星河浩瀚，征途漫漫，点赞中国航天！",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "168",
        "quote": "很开心能为《古乐风华录》演唱插曲《契》！和我一起见证音灵共契，形魂双修！",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "169",
        "quote": "高中时唱的歌，原唱来到了我的演唱会一起合唱！真的太开心了！谢谢胡夏哥来宇宙无敌号玩!!!!",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "170",
        "quote": "时隔两年，北京我回来啦!!北方的朋友们准备好了吗?!宇宙无敌号2.0—北京场来咯!!!",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "171",
        "quote": "台下万千星光，是双向奔赴的底气。",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "172",
        "quote": "1，懂你意思！幕后记录🎬和小王的一天！",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "173",
        "quote": "自拍先替我营业一会儿[比耶]",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "174",
        "quote": "一会儿见！",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "175",
        "quote": "点击图片，收获幸运星✨",
        "source": "黄霄雲本人微博"
      },
      {
        "num": "176",
        "quote": "漫天彩带像你们的爱意一样将我淹没啦！！厦门再见！谢谢你们！！下一站——北京见！！",
        "source": "黄霄雲本人微博"
      }
    ]
  },
  {
    "groupTitle": "🌱 早期发言",
    "items": [
      {
        "num": "177",
        "quote": "自己从贵州一个小县城到北京读书，希望得到更好的音乐老师的指导，而在《好声音》舞台上有这么多优秀的老师能听到我的声音，听我唱歌，我已经很满足了。",
        "source": "凤凰网报道，2015"
      },
      {
        "num": "178",
        "quote": "大家的建议和留言我都看到了，很感谢大家我会继续努力，唱更多好歌给大家听。",
        "source": "凤凰网报道，2015"
      },
      {
        "num": "179",
        "quote": "我想考上汪峰老师毕业的学校——中央音乐学院。（赛后表达的梦想，多家媒体报道）",
        "source": "凤凰网报道，2015"
      },
      {
        "num": "180",
        "quote": "我的梦想是有自己的作品，然后成为经典。（好声音初舞台自述，粉丝整理）",
        "source": "好声音初舞台自述，粉丝整理"
      }
    ]
  },
  {
    "groupTitle": "📰 访谈转述（媒体概括·非逐字原话）",
    "items": [
      {
        "quote": "谈《声生不息·华流季》：既想\"炫技\"，更想展现一个与以往形象不同的、温暖人心的自己。",
        "source": "《中国日报》专访，2026-01（媒体转述·中国日报专访 · 2026年1月）"
      },
      {
        "quote": "谈《星辰大海》：表示\"很幸运\"，希望未来能演绎更多细腻且富有情怀的作品。",
        "source": "《中国日报》专访，2026-01（媒体转述·中国日报专访 · 2026年1月）"
      },
      {
        "quote": "谈献唱《山河》：眼含热泪讲述歌曲背后的历史故事。",
        "source": "《中国日报》专访，2026-01（媒体转述·中国日报专访 · 2026年1月）"
      },
      {
        "quote": "谈OST演唱：会主动\"代入\"主角视角，努力让歌声富有情感、贴合剧情。",
        "source": "《中国日报》专访，2026-01（媒体转述·中国日报专访 · 2026年1月）"
      },
      {
        "quote": "谈《你真的够了》：希望通过这首歌帮助大家释放压力、勇敢呐喊，让每个人都能好好爱自己。",
        "source": "《中国日报》专访，2026-01（媒体转述·中国日报专访 · 2026年1月）"
      },
      {
        "quote": "\"宇宙无敌号\"名字被身边人觉得中二、劝她换一个更稳妥的名字，但她非常坚持；在她设定里，自己就是这艘宇宙飞船的舰长，要带着歌迷一起体验漫游太空的科幻感。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "做第一张专辑时期待每首歌都被喜欢、走红；做第二张专辑时心态放平，写歌不再刻意限定风格，顺着当下感受自然流淌。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "从来没有刻意包装人设，镜头前是什么样私下就是什么样，台上稍收敛，和粉丝聊天更外放。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "一年四季都穿洞洞鞋，舒服第一；不给自己贴\"二次元\"标签，不用外界定义束缚自己。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "私下是宅女，没工作基本在家睡觉；怀念上学时和同学逛商场、吃饭的日常。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "学生时代会在意网上差评甚至破防，现在看开了，与其纠结别人看法，不如把精力放在做好自己的事上。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "唱歌技巧、编曲知识大多自己摸索自学；感谢父母从小逼她学各种乐器打下基础。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "做音乐需要天赋，但天赋也要后天大量练习琢磨才能被开发，光有天赋不努力走不远。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "9年合约到期后选择独立运营团队、自己当老板，比之前累很多；梦想很简单：当一名能一直开演唱会、有原创作品被记住的歌手。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "万人演唱会目标已实现，接下来希望把演唱会开到鸟巢。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "作品来自真实生活感悟，希望自己的音乐成为年轻人青春记忆的一部分。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "给迷茫者的建议：回头看看当初为什么选这条路，当下的低谷很可能就是触底反弹的前兆；很多时候别人帮不了你，只能自己拉自己一把，靠自己走出来的路最踏实也最有成就感。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "给职场新人：先想清楚真正喜欢什么、有没有对应技能和天赋，确定方向就踏实坚持。",
        "source": "《À PART》杂志专访，2026（媒体转述·《À PART》杂志独家专访 · 2026年）"
      },
      {
        "quote": "《玫瑰星云》选在2024年夏天发行，是希望能为赛场上拼搏的奥运健儿加油打气。",
        "source": "南方+独家专访，2025-01-26（媒体转述·南方+ · 2025年1月）"
      },
      {
        "quote": "她澄清\"冲着毛不易\"并非挑软柿子，而是想在歌手舞台上直接向毛不易请教切磋。",
        "source": "海峡网/中国周刊报道，2020-04（媒体转述·《歌手·当打之年》争议澄清 · 2020年媒体报道）"
      },
      {
        "quote": "没听歌就推杆，是因为导演组规定一期只有两位奇袭歌手上场，此前已有一位出场，所以才抢先推杆，并非针对毛不易。",
        "source": "海峡网/中国周刊报道，2020-04（媒体转述·《歌手·当打之年》争议澄清 · 2020年媒体报道）"
      }
    ]
  }
];

function initQuotesSection() {
  const container = document.getElementById("quotesListContainer");
  const input = document.getElementById("quoteSearchInput");
  const resetBtn = document.getElementById("resetQuoteBtn");
  if (!container) return;

  function renderQuotes(queryText = "") {
    const q = queryText.trim().toLowerCase();
    container.innerHTML = "";
    const frag = document.createDocumentFragment();
    let matchedCount = 0;

    QUOTE_GROUPS.forEach((group) => {
      const filtered = q
        ? group.items.filter(
            (item) =>
              item.quote.toLowerCase().includes(q) ||
              item.source.toLowerCase().includes(q) ||
              (item.num && String(item.num).toLowerCase().includes(q))
          )
        : group.items;

      if (!filtered.length) return;
      matchedCount += filtered.length;

      const groupEl = document.createElement("div");
      groupEl.className = "glass-card live-group";

      const header = document.createElement("div");
      header.className = "collapsible-header";
      const h3 = document.createElement("h3");
      h3.textContent = `${group.groupTitle}（${filtered.length}）`;

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "glass-btn xs-btn collapse-toggle-btn";
      toggleBtn.setAttribute("aria-expanded", "true");
      toggleBtn.textContent = "收起";

      header.appendChild(h3);
      header.appendChild(toggleBtn);

      const body = document.createElement("div");
      body.className = "collapsible-body";
      const list = document.createElement("div");
      list.className = "live-list";

      filtered.forEach((item) => {
        const entry = document.createElement("div");
        entry.className = "quote-entry";

        const p = document.createElement("p");
        p.className = "quote-text";
        const prefix = item.num ? `[${item.num}] ` : "";
        p.textContent = `${prefix}“${item.quote}”`;

        const meta = document.createElement("div");
        meta.className = "quote-meta";
        const srcSpan = document.createElement("span");
        srcSpan.textContent = `出处：${item.source}`;

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "glass-btn xs-btn";
        copyBtn.textContent = "复制语录";
        copyBtn.addEventListener("click", async () => {
          const textToCopy = `“${item.quote}” —— 黄霄雲（${item.source}）`;
          try {
            await navigator.clipboard.writeText(textToCopy);
            showToast("已复制语录与出处 📋");
          } catch {
            showToast("复制失败，请手动长按复制");
          }
        });

        meta.appendChild(srcSpan);
        meta.appendChild(copyBtn);
        entry.appendChild(p);
        entry.appendChild(meta);
        list.appendChild(entry);
      });

      body.appendChild(list);
      groupEl.appendChild(header);
      groupEl.appendChild(body);
      frag.appendChild(groupEl);
    });

    if (matchedCount === 0) {
      container.innerHTML = `<div class="glass-card" style="padding:18px;">没有找到匹配的语录，试试换个关键词～</div>`;
      return;
    }

    container.appendChild(frag);
    initCollapsibleSections();
  }

  if (input) input.addEventListener("input", () => renderQuotes(input.value));
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (input) input.value = "";
      renderQuotes("");
    });
  }

  renderQuotes("");
}


/* =========================================================
   扩充模块（保留全部原有功能与数据，仅新增辅助能力）
   ========================================================= */

/**
 * 扩充：支持同时解析 `秒数|歌词;...` 与标准 `[mm:ss.xx]歌词` 行格式
 * 若未传入歌词文本，则返回回退标题行
 */
function parseExtendedLyrics(rawStr, fallbackTitle = "") {
  if (!rawStr || !String(rawStr).trim()) {
    return [{ time: 0, text: fallbackTitle || "暂无歌词" }];
  }

  const normalized = String(rawStr).replace(/\r\n/g, "\n");
  const segments = normalized.includes(";") && !normalized.includes("[")
    ? normalized.split(";")
    : normalized.split(/\n|;/);

  const lrcRegex = /^\[(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)\](.*)$/;
  const parsed = [];

  segments.forEach((seg) => {
    const trimmed = seg.trim();
    if (!trimmed) return;

    const lrcMatch = trimmed.match(lrcRegex);
    if (lrcMatch) {
      const mins = parseInt(lrcMatch[1], 10) || 0;
      const secs = parseFloat(lrcMatch[2]) || 0;
      const text = (lrcMatch[3] || "").trim();
      if (text) parsed.push({ time: mins * 60 + secs, text });
      return;
    }

    const parts = trimmed.split("|");
    if (parts.length >= 2) {
      const t = parseFloat(parts[0]);
      const text = parts.slice(1).join("|").trim();
      if (text) parsed.push({ time: Number.isFinite(t) ? t : 0, text });
      return;
    }

    parsed.push({ time: 0, text: trimmed });
  });

  return parsed.length ? parsed : [{ time: 0, text: fallbackTitle || "暂无歌词" }];
}

/**
 * 扩充：为任意 `<audio>` 与歌词容器绑定同步高亮与点击跳转
 * 不会影响既有 `initBigLyricVaultPlayer()` 的独立运行
 */
function attachSyncedLyricScroller(options = {}) {
  const {
    audioEl,
    trackEl,
    viewportEl,
    lines = [],
    activeClass = "active",
    centerOffsetRatio = 0.5
  } = options;

  if (!audioEl || !trackEl || !Array.isArray(lines) || !lines.length) {
    return { highlight: () => {}, destroy: () => {} };
  }

  trackEl.innerHTML = "";
  const entries = lines.map((lineObj, idx) => {
    const p = document.createElement("p");
    p.className = `lyric-line${idx === 0 ? ` ${activeClass}` : ""}`;
    p.dataset.time = String(lineObj.time || 0);
    p.textContent = lineObj.text;
    p.addEventListener("click", () => {
      if (!Number.isNaN(audioEl.duration) && audioEl.duration > 0) {
        audioEl.currentTime = Math.min(audioEl.duration, Number(lineObj.time) || 0);
      }
      highlight(idx);
    });
    trackEl.appendChild(p);
    return { el: p, time: Number(lineObj.time) || 0 };
  });

  if (viewportEl) viewportEl.scrollTop = 0;

  function highlight(activeIdx) {
    const safeIdx = Math.max(0, Math.min(entries.length - 1, activeIdx));
    entries.forEach((entry, i) => entry.el.classList.toggle(activeClass, i === safeIdx));
    const activeEntry = entries[safeIdx];
    if (activeEntry && viewportEl) {
      const viewRect = viewportEl.getBoundingClientRect();
      const lineRect = activeEntry.el.getBoundingClientRect();
      const delta =
          (lineRect.top - viewRect.top) -
          (viewRect.height / 2 - lineRect.height / 2);
      viewportEl.scrollTop += delta;
    }
  }

  function onTimeUpdate() {
    const current = audioEl.currentTime || 0;
    let idx = 0;
    for (let i = 0; i < entries.length; i++) {
      if (current >= entries[i].time) idx = i;
    }
    highlight(idx);
  }

  audioEl.addEventListener("timeupdate", onTimeUpdate);

  return {
    highlight,
    destroy() {
      audioEl.removeEventListener("timeupdate", onTimeUpdate);
    }
  };
}

/**
 * 扩充：统计语录、Vlog 与其他现场的总条目数（供调试或页脚/徽章扩展使用）
 */
function getFansiteArchiveStats() {
  const quoteCount = Array.isArray(QUOTE_GROUPS)
    ? QUOTE_GROUPS.reduce((sum, g) => sum + (Array.isArray(g.items) ? g.items.length : 0), 0)
    : 0;
  const vlogCount = Array.isArray(OFFICIAL_VLOGS) ? OFFICIAL_VLOGS.length : 0;
  const liveCount = Array.isArray(OTHER_LIVE_GROUPS)
    ? OTHER_LIVE_GROUPS.reduce((sum, g) => sum + (Array.isArray(g.items) ? g.items.length : 0), 0)
    : 0;
  const tour2Count = Array.isArray(TOUR_2_GROUPS)
    ? TOUR_2_GROUPS.reduce((sum, g) => sum + (Array.isArray(g.items) ? g.items.length : 0), 0)
    : 0;
  const memoryCount = Array.isArray(SPECIAL_MEMORY_GROUPS)
    ? SPECIAL_MEMORY_GROUPS.reduce((sum, g) => sum + (Array.isArray(g.items) ? g.items.length : 0), 0)
    : 0;

  return {
    quoteCount,
    vlogCount,
    liveCount,
    tour2Count,
    memoryCount,
    totalVideos: vlogCount + liveCount + tour2Count + memoryCount
  };
}

/**
 * 扩充：随机抽取一条语录并弹出 Toast 预览
 */
function showRandomQuoteToast() {
  if (!Array.isArray(QUOTE_GROUPS) || !QUOTE_GROUPS.length) return null;
  const allQuotes = QUOTE_GROUPS.flatMap((g) => g.items || []);
  if (!allQuotes.length) return null;
  const picked = allQuotes[Math.floor(Math.random() * allQuotes.length)];
  showToast(`“${picked.quote}” —— ${picked.source}`);
  return picked;
}

/**
 * 扩充：在独立页面初始化完成后挂载额外无侵入增强（仅当对应 DOM 存在时生效）
 */
function initFansiteExtensions() {
  window.FansiteArchive = Object.assign({}, window.FansiteArchive, {
    parseExtendedLyrics,
    attachSyncedLyricScroller,
    getFansiteArchiveStats,
    showRandomQuoteToast,
    hydrateLyricsFromJson,
    initBigLyricVaultPlayerWithJson
  });
}


/**
 * 方式一扩展：前端加载 lyrics_126.json 并按曲目编号（001 ~ 126）或歌名匹配注入 data-lyrics
 * 支持从 ./lyrics_126.json 或 ./assets/lyrics_126.json 读取，无需逐个修改 126 个 HTML data-lyrics 属性
 */
async function hydrateLyricsFromJson(urls = ["./lyrics_126.json", "./assets/lyrics_126.json"]) {
  const items = Array.from(document.querySelectorAll("#staticSongOl .static-song-item"));
  if (!items.length) return false;

  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) continue;
      const payload = await res.json();
      if (!payload || typeof payload !== "object") continue;

      let appliedCount = 0;
      items.forEach((item, idx) => {
        const code = String(idx + 1).padStart(3, "0");
        const title = item.querySelector(".s-title")?.textContent.trim() || "";
        let matched = null;

        if (Array.isArray(payload)) {
          matched =
            payload[idx] ||
            payload.find((entry) => entry && String(entry.code || "").padStart(3, "0") === code) ||
            payload.find((entry) => entry && title && String(entry.title || "").trim() === title);
        } else {
          matched =
            payload[code] ||
            Object.values(payload).find(
              (entry) => entry && title && String(entry.title || "").trim() === title
            );
        }

        if (matched) {
          const rawLyrics =
            typeof matched === "string"
              ? matched
              : typeof matched.data_lyrics === "string"
              ? matched.data_lyrics
              : typeof matched.lyrics === "string"
              ? matched.lyrics
              : "";

          if (rawLyrics.trim()) {
            item.dataset.lyrics = rawLyrics;
            appliedCount += 1;
          }
        }
      });

      if (appliedCount > 0) {
        return true;
      }
    } catch {
      // 尝试下一个候选路径
    }
  }

  return false;
}

/**
 * 方式一扩展：先注入 lyrics_126.json 再启动滚动歌词播放器（兼容原有 initBigLyricVaultPlayer）
 */
async function initBigLyricVaultPlayerWithJson(urls = ["./lyrics_126.json", "./assets/lyrics_126.json"]) {
  await hydrateLyricsFromJson(urls);
  if (typeof initBigLyricVaultPlayer === "function") {
    initBigLyricVaultPlayer();
  }
}
