const state = {
  lat: null,
  lon: null,
  category: "all",
  query: "",
  articles: [],
  favorites: [],
  currentSection: "edition", // edition, discover, saved, profile
};

const els = {
  locationLabel: null, // removed
  localStories: document.getElementById("localStories"),
  recommendedStories: document.getElementById("recommendedStories"),
  favoriteStories: null, // will be created if needed
  localStoriesSection: document.getElementById("localStoriesSection"),
  recommendedSection: document.getElementById("recommendedSection"),
  searchInput: document.getElementById("searchInput"),
  searchOverlay: document.getElementById("searchOverlay"),
  navDrawer: document.getElementById("navDrawer"),
  menuButton: document.getElementById("menuButton"),
  headerSearch: document.getElementById("headerSearch"),
  currentDate: document.getElementById("currentDate"),
  filterButtons: document.querySelectorAll(".filter-button"), 
  navLinks: document.querySelectorAll(".nav-link"),
};

function loadFavorites() {
  try {
    state.favorites = JSON.parse(localStorage.getItem("newsFavorites") || "[]");
  } catch (err) {
    state.favorites = [];
  }
}

function saveFavorites() {
  localStorage.setItem("newsFavorites", JSON.stringify(state.favorites));
}

function setStatus(message) {
  els.statusLabel.textContent = message;
}

function formatDate(dateString) {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function isFavorite(url) {
  return state.favorites.includes(url);
}

function toggleFavorite(article) {
  const index = state.favorites.indexOf(article.url);
  if (index >= 0) {
    state.favorites.splice(index, 1);
  } else {
    state.favorites.push(article.url);
  }
  saveFavorites();
  renderArticles();
  renderFavorites();
}

function renderCard(article, type = "secondary") {
  const card = document.createElement("div");

  if (type === "lead") {
    // Lead story - large card on left
    card.className = "md:col-span-7 group cursor-pointer";
    card.innerHTML = `
      <div class="space-y-6">
        <div class="bg-primary-container p-12 rounded-lg flex flex-col justify-end min-h-[400px] text-white relative overflow-hidden">
          <div class="absolute top-0 right-0 p-8 opacity-10">
            <span class="material-symbols-outlined text-[120px]" data-icon="newspaper">newspaper</span>
          </div>
          <div class="relative z-10">
            <span class="bg-tertiary-container text-on-tertiary-container px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase mb-6 inline-block">Exclusive</span>
            <h3 class="text-4xl md:text-5xl font-headline font-semibold leading-tight mb-6 group-hover:text-primary-fixed-dim transition-colors">${article.title}</h3>
            <p class="text-on-primary-container font-body text-lg leading-relaxed max-w-lg">${article.description || ''}</p>
            <div class="mt-8 flex items-center gap-4 text-primary-fixed-dim font-label text-xs tracking-wider font-bold">
              <span>BY ${article.source.name || 'Unknown'}</span>
              <span class="w-1 h-1 bg-primary-fixed-dim rounded-full"></span>
              <span>${formatDate(article.publishedAt)}</span>
            </div>
          </div>
        </div>
      </div>
    `;
  } else if (type === "secondary") {
    // Secondary stories - smaller cards on right
    card.className = "group cursor-pointer";
    card.innerHTML = `
      <span class="font-label text-[0.65rem] font-bold tracking-widest text-secondary uppercase mb-3 block">${article.source.name || 'Unknown'}</span>
      <h3 class="text-2xl font-headline font-bold mb-3 group-hover:text-secondary transition-colors">${article.title}</h3>
      <p class="text-on-surface-variant text-sm leading-relaxed mb-4">${article.description || ''}</p>
      <div class="flex items-center gap-3 text-on-surface-variant font-label text-[10px] font-bold uppercase tracking-widest">
        <span>${article.source.name || 'Unknown'}</span>
        <span class="w-1 h-1 bg-outline-variant rounded-full"></span>
        <span>${formatDate(article.publishedAt)}</span>
      </div>
    `;
  } else if (type === "recommended") {
    // Recommended - vertical cards
    card.className = "flex flex-col gap-4";
    card.innerHTML = `
      <div class="h-1 bg-primary w-12 mb-2"></div>
      <h4 class="text-xl font-headline font-bold leading-tight hover:text-secondary cursor-pointer transition-colors">${article.title}</h4>
      <p class="text-on-surface-variant text-sm leading-relaxed">${article.description || ''}</p>
      <div class="mt-auto flex items-center justify-between pt-4">
        <span class="text-[10px] font-bold tracking-widest text-on-surface/40 uppercase">${article.source.name || 'Unknown'}</span>
        <span class="material-symbols-outlined text-on-surface-variant cursor-pointer hover:text-primary favorite-toggle ${isFavorite(article.url) ? 'text-primary' : ''}" data-url="${article.url}">bookmark${isFavorite(article.url) ? '' : '_border'}</span>
      </div>
    `;
  }

  const favoriteBtn = card.querySelector(".favorite-toggle");
  if (favoriteBtn) {
    favoriteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavorite(article);
    });
  }

  // Make the card clickable to open the article
  card.addEventListener("click", () => {
    window.open(article.url, "_blank");
  });

  return card;
}

function renderArticles() {
  els.localStories.innerHTML = "";
  els.recommendedStories.innerHTML = "";

  if (!state.articles.length) {
    els.localStories.innerHTML = "<p class='text-center text-on-surface-variant py-8'>No news available. Try refreshing or searching a new keyword.</p>";
    els.recommendedStories.innerHTML = "<p class='text-center text-on-surface-variant py-8'>No recommended stories yet.</p>";
    return;
  }

  // Local stories: lead + secondary
  const localArticles = state.articles.slice(0, 3);
  if (localArticles.length > 0) {
    // Lead story
    els.localStories.appendChild(renderCard(localArticles[0], "lead"));
  }
  if (localArticles.length > 1) {
    // Secondary stories
    const secondaryContainer = document.createElement("div");
    secondaryContainer.className = "md:col-span-5 flex flex-col gap-12";
    for (let i = 1; i < localArticles.length; i++) {
      secondaryContainer.appendChild(renderCard(localArticles[i], "secondary"));
    }
    els.localStories.appendChild(secondaryContainer);
  }

  // Recommended: vertical cards
  const recommendedArticles = state.articles.slice(3, 9);
  recommendedArticles.forEach(article => els.recommendedStories.appendChild(renderCard(article, "recommended")));
}

function renderFavorites() {
  if (!els.favoriteStories) return;
  els.favoriteStories.innerHTML = "";
  const favoriteArticles = state.articles.filter(article => state.favorites.includes(article.url));
  if (!favoriteArticles.length) {
    els.favoriteStories.innerHTML = "<p class='text-center text-on-surface-variant py-8 col-span-full'>You haven't saved any articles yet. Tap the bookmark icon on a story to save it here.</p>";
    return;
  }
  favoriteArticles.forEach(article => els.favoriteStories.appendChild(renderCard(article, "recommended")));
}

async function fetchNews() {
  if (state.lat == null || state.lon == null) {
    return;
  }

  const payload = {
    lat: state.lat,
    lon: state.lon,
    category: state.category,
    query: state.query,
  };

  try {
    const response = await fetch("/api/news", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      console.error("Unable to load news.");
      return;
    }

    const data = await response.json();
    state.articles = data.articles || [];

    renderArticles();
    renderFavorites();
  } catch (err) {
    console.error("Network error while fetching news.");
  }
}

function applyCategory(category, button) {
  state.category = category;
  els.filterButtons.forEach((btn) => {
    btn.classList.remove("bg-[#edeeef]", "text-[#002D62]", "font-bold");
    btn.classList.add("text-[#191c1d]", "hover:bg-[#edeeef]", "transition-colors");
    if (btn === button) {
      btn.classList.remove("text-[#191c1d]", "hover:bg-[#edeeef]");
      btn.classList.add("bg-[#edeeef]", "text-[#002D62]", "font-bold");
    }
  });
  fetchNews();
}

function switchSection(section) {
  state.currentSection = section;
  els.navLinks.forEach((link) => {
    link.classList.remove("text-[#002D62]");
    link.classList.add("text-[#191c1d]/40");
    link.querySelector("::after")?.classList.add("hidden");
    if (link.dataset.section === section) {
      link.classList.remove("text-[#191c1d]/40");
      link.classList.add("text-[#002D62]");
      link.querySelector("::after")?.classList.remove("hidden");
    }
  });

  if (section === "saved") {
    // Show favorites in main area
    els.localStoriesSection.style.display = "none";
    els.recommendedSection.style.display = "none";
    // Create favorites section if not exists
    if (!els.favoriteStories) {
      const favSection = document.createElement("section");
      favSection.className = "mb-20";
      favSection.innerHTML = `
        <div class="flex items-center justify-between mb-10">
          <h2 class="text-3xl font-headline font-medium">Saved Stories</h2>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-x-12 gap-y-16" id="favoriteStories"></div>
      `;
      els.favoriteStories = favSection.querySelector("#favoriteStories");
      document.querySelector("main").appendChild(favSection);
    }
    document.querySelector("main").lastElementChild.style.display = "block";
    renderFavorites();
  } else {
    // Show edition/discover
    if (els.favoriteStories) {
      document.querySelector("main").lastElementChild.style.display = "none";
    }
    els.localStoriesSection.style.display = "block";
    els.recommendedSection.style.display = "block";
  }
}

function init() {
  loadFavorites();

  // Set current date
  const now = new Date();
  els.currentDate.textContent = now.toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  // Set initial active category
  const allButton = document.querySelector('.filter-button[data-category="all"]');
  if (allButton) applyCategory("all", allButton);

  // Set initial section
  switchSection("edition");

  els.filterButtons.forEach((button) => {
    button.addEventListener("click", () => applyCategory(button.dataset.category, button));
  });

  els.navLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      switchSection(link.dataset.section);
    });
  });

  // Menu button to open drawer
  els.menuButton.addEventListener("click", () => {
    els.navDrawer.classList.toggle("hidden");
  });

  // Close drawer when clicking outside
  document.addEventListener("click", (e) => {
    if (!els.navDrawer.contains(e.target) && !els.menuButton.contains(e.target)) {
      els.navDrawer.classList.add("hidden");
    }
  });

  // Header search button
  els.headerSearch.addEventListener("click", () => {
    els.searchOverlay.classList.toggle("hidden");
    if (!els.searchOverlay.classList.contains("hidden")) {
      els.searchInput.focus();
    }
  });

  // Search overlay
  els.searchInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      state.query = els.searchInput.value.trim();
      fetchNews();
      els.searchOverlay.classList.add("hidden");
    }
  });

  // Close search overlay
  els.searchOverlay.addEventListener("click", (e) => {
    if (e.target === els.searchOverlay) {
      els.searchOverlay.classList.add("hidden");
    }
  });

  if (!navigator.geolocation) {
    console.log("Location unavailable");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      state.lat = position.coords.latitude;
      state.lon = position.coords.longitude;
      fetchNews();
    },
    () => {
      state.lat = 40.7128; // Default to NYC
      state.lon = -74.006;
      fetchNews();
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}

init();
