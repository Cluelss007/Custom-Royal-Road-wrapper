(() => {
  async function initPopup() {
    const state = await RRStorage.getState();

    const enabledToggle = document.getElementById("enabledToggle");
    enabledToggle.checked = Boolean(state.enabled);
    enabledToggle.addEventListener("change", async () => {
      await RRStorage.setState({ enabled: enabledToggle.checked });
    });

    const lastReadTitle = document.getElementById("lastReadTitle");
    const lastReadChapter = document.getElementById("lastReadChapter");
    const resumeBtn = document.getElementById("resumeBtn");

    if (state.lastRead?.chapterUrl) {
      lastReadTitle.textContent = state.lastRead.fictionTitle || "Last Read Story";
      lastReadChapter.textContent = state.lastRead.chapterTitle || "Continue reading";
      resumeBtn.classList.remove("hidden");
      resumeBtn.addEventListener("click", () => {
        chrome.tabs.create({ url: state.lastRead.chapterUrl });
      });
    }

    const profileList = document.getElementById("profileList");
    function renderProfiles(activeId) {
      profileList.innerHTML = "";
      state.profiles.forEach((p) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `profile-pill ${p.id === activeId ? "is-active" : ""}`;
        btn.textContent = p.name;
        btn.addEventListener("click", async () => {
          state.activeProfileId = p.id;
          await RRStorage.setState({ activeProfileId: p.id });
          renderProfiles(p.id);
        });
        profileList.appendChild(btn);
      });
    }
    renderProfiles(state.activeProfileId);

    document.getElementById("openFollowsBtn").addEventListener("click", () => {
      chrome.tabs.create({ url: "https://www.royalroad.com/my/follows" });
    });
    document.getElementById("openFavoritesBtn").addEventListener("click", () => {
      chrome.tabs.create({ url: "https://www.royalroad.com/my/favorites" });
    });
    document.getElementById("openReadLaterBtn").addEventListener("click", () => {
      chrome.tabs.create({ url: "https://www.royalroad.com/my/readlater" });
    });
  }

  initPopup();
})();
