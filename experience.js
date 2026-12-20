const openingVideo = document.querySelector("#opening-motion");
const motionToggle = document.querySelector("#motion-toggle");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

function playOpening() {
  if (!openingVideo.getAttribute("src")) openingVideo.src = openingVideo.dataset.src;
  openingVideo.play().catch(() => {
    motionToggle.textContent = "Play background";
  });
}

motionToggle.hidden = false;
openingVideo.addEventListener("playing", () => {
  openingVideo.classList.add("is-running");
  motionToggle.textContent = "Pause background";
});
openingVideo.addEventListener("pause", () => {
  motionToggle.textContent = openingVideo.ended ? "Replay background" : "Play background";
});
openingVideo.addEventListener("ended", () => {
  motionToggle.textContent = "Replay background";
});
openingVideo.addEventListener("error", () => {
  openingVideo.classList.remove("is-running");
  motionToggle.hidden = true;
});
motionToggle.addEventListener("click", () => {
  if (openingVideo.paused) playOpening();
  else openingVideo.pause();
});
reduceMotion.addEventListener("change", (event) => {
  if (event.matches) openingVideo.pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) openingVideo.pause();
});

if (!reduceMotion.matches && !navigator.connection?.saveData) {
  const opening = document.querySelector(".opening");
  const visibleOpening = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !document.hidden && !reduceMotion.matches) {
      playOpening();
      visibleOpening.disconnect();
    }
  }, { threshold: 0.3 });
  visibleOpening.observe(opening);
}

const timingControl = document.querySelector("#disengagement");
const timingChart = document.querySelector("#timing-chart");
const seconds = document.querySelector("#timing-seconds");
const unit = document.querySelector("#timing-unit");
const authority = document.querySelector("#authority-result");
const company = document.querySelector("#company-result");
const reading = document.querySelector("#timing-reading");
const presets = [...document.querySelectorAll("[data-set-time]")];

function showClassification(element, inside) {
  element.textContent = inside ? "Within window" : "Outside window";
  element.classList.toggle("is-inside", inside);
  element.classList.toggle("is-outside", !inside);
}

function updateTiming() {
  const time = Number(timingControl.value);
  const insideAuthority = time >= -15;
  const insideCompany = time >= -5;
  const secondsBefore = Math.abs(time);
  const description = time === 0 ? "at impact" : `${secondsBefore === 1 ? "second" : "seconds"} before impact`;
  seconds.textContent = time === 0 ? "0" : String(secondsBefore);
  unit.textContent = time === 0 ? "seconds · at impact" : description;
  timingControl.setAttribute("aria-valuetext", time === 0 ? "At impact" : `${secondsBefore} ${description}`);
  timingChart.style.setProperty("--position", `${(time + 20) * 5}%`);
  showClassification(authority, insideAuthority);
  showClassification(company, insideCompany);
  const explanation = insideCompany
    ? "The hypothetical engagement falls within both timing windows."
    : insideAuthority
      ? "The timing condition is met for the NHTSA request. It falls outside Tesla’s fleet window."
      : "The hypothetical engagement falls outside both timing windows.";
  if (reading.textContent !== explanation) reading.textContent = explanation;
  presets.forEach((preset) => preset.setAttribute("aria-pressed", String(Number(preset.dataset.setTime) === time)));
}

timingControl.disabled = false;
timingControl.addEventListener("input", updateTiming);
presets.forEach((preset) => preset.addEventListener("click", () => {
  timingControl.value = preset.dataset.setTime;
  updateTiming();
}));
document.querySelector(".timing-presets").hidden = false;
updateTiming();

const campaignFilm = document.querySelector("#campaign-film");
const chapters = [...document.querySelectorAll("[data-film-time]")];
const chapterStatus = document.querySelector(".chapter-status");
let pendingChapter;
let localFilmUrl;
let loadingFilm = false;
let resumeFilm = false;

function updateChapter() {
  if (pendingChapter !== undefined) return;
  const time = campaignFilm.currentTime + 0.04;
  for (let index = 0; index < chapters.length; index += 1) {
    const start = Number(chapters[index].dataset.filmTime);
    const next = index + 1 < chapters.length ? Number(chapters[index + 1].dataset.filmTime) : Infinity;
    chapters[index].setAttribute("aria-current", String(time >= start && time < next));
  }
}

async function seekToChapter() {
  if (pendingChapter === undefined || loadingFilm || campaignFilm.readyState === 0) return;
  const time = pendingChapter;
  const ranges = campaignFilm.seekable;
  for (let index = 0; index < ranges.length; index += 1) {
    if (time >= ranges.start(index) && time <= ranges.end(index)) {
      campaignFilm.currentTime = time;
      pendingChapter = undefined;
      chapterStatus.hidden = true;
      if (resumeFilm) campaignFilm.play().catch(() => {});
      resumeFilm = false;
      return;
    }
  }

  if (localFilmUrl) return;
  loadingFilm = true;
  chapterStatus.textContent = "Loading the film for chapter playback…";
  chapterStatus.hidden = false;
  try {
    const response = await fetch(campaignFilm.currentSrc);
    if (!response.ok) throw new Error("Film request failed");
    localFilmUrl = URL.createObjectURL(await response.blob());
    resumeFilm = !campaignFilm.paused;
    campaignFilm.src = localFilmUrl;
  } catch {
    pendingChapter = undefined;
    chapterStatus.textContent = "Chapter loading failed. Try again or use the player controls.";
  } finally {
    loadingFilm = false;
  }
}

chapters.forEach((chapter) => chapter.addEventListener("click", () => {
  pendingChapter = Number(chapter.dataset.filmTime);
  chapters.forEach((item) => item.setAttribute("aria-current", String(item === chapter)));
  seekToChapter();
}));
campaignFilm.addEventListener("timeupdate", updateChapter);
campaignFilm.addEventListener("seeked", updateChapter);
campaignFilm.addEventListener("loadedmetadata", seekToChapter);
campaignFilm.addEventListener("canplay", seekToChapter);
addEventListener("pagehide", (event) => {
  if (localFilmUrl && !event.persisted) URL.revokeObjectURL(localFilmUrl);
});
document.querySelector(".chapter-list").hidden = false;
updateChapter();
