// js/main.js - Shared header/footer loader, navigation and the tournaments CSV engine

const App = {
    /**
     * The main initialization function.
     * It orchestrates the loading of components and the initialization of all features.
     */
    init() {
        // Start by loading critical components like header and footer.
        this.loadComponents().then(() => {
            console.log("Core components loaded successfully.");
            // Once loaded, initialize all interactive modules.
            this.initComponents();
            // Finally, trigger the fade-in to show the page.
            document.body.classList.add('is-loaded');
            console.log("Ape Squad App initialized.");
        }).catch(error => {
            console.error("Failed to load critical components:", error);
            // If loading fails, still show the page to avoid a blank screen.
            document.body.classList.add('is-loaded');
        });
    },

    /**
     * Fetches and injects HTML content for components like the header and footer.
     * @returns {Promise} A promise that resolves when all components are loaded.
     */
    loadComponents() {
        const fetchComponent = (selector, filePath) => {
            const element = document.querySelector(selector);
            if (!element) {
                // Silently fail if the component placeholder isn't on the page.
                return Promise.resolve();
            }
            return fetch(filePath)
                .then(response => {
                    if (!response.ok) throw new Error(`Could not load ${filePath}`);
                    return response.text();
                })
                .then(data => {
                    element.innerHTML = data;
                })
                .catch(error => console.error(`Error loading component into ${selector}:`, error));
        };

        // Use Promise.all to load components in parallel for efficiency.
        return Promise.all([
            fetchComponent('header.navbar', '/header.html'),
            fetchComponent('footer.site-footer', '/footer.html')
        ]);
    },

    /**
     * A central place to run all module initializers after components are loaded.
     */
    initComponents() {
        this.initMobileNav();
        this.initPageTransitions();
        this.initBfCacheFix();
        this.initTournaments(); 
    },

    /**
     * Shared Helper: Reads raw CSV/TSV text and returns a 2D Array of rows.
     * Respects double quotes and line breaks inside cells.
     */
    csvToArray(text) {
        let lines = [];
        let row = [""];
        let inQuotes = false;

        for (let i = 0; i < text.length; i++) {
            let c = text[i];
            let next = text[i + 1];
            if (c === '"') {
                if (inQuotes && next === '"') {
                    row[row.length - 1] += '"'; // Unescape double double-quotes
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (c === ',' && !inQuotes) {
                row.push('');
            } else if ((c === '\r' || c === '\n') && !inQuotes) {
                if (c === '\r' && next === '\n') { i++; }
                lines.push(row);
                row = [""];
            } else {
                row[row.length - 1] += c;
            }
        }
        if (row.length > 1 || row[0] !== '') {
            lines.push(row);
        }
        return lines;
    },

    /**
     * Parses standard raw CSV text into a structured Tournaments array.
     * Maps simple flat columns back to nested objects/arrays.
     */
    parseTournamentsCSV(csvText) {
        const rows = this.csvToArray(csvText);
        if (rows.length === 0) return [];

        const headers = rows[0].map(h => h.trim());
        const tournaments = [];

        for (let i = 1; i < rows.length; i++) {
            const values = rows[i];
            if (values.length === 1 && values[0] === '') continue; // Skip empty trailing rows

            const rawItem = {};
            headers.forEach((header, index) => {
                rawItem[header] = values[index] !== undefined ? values[index].trim() : '';
            });

            // Rebuild nested structural mapping from flat spreadsheet headers [1]
            const t = {
                id: rawItem.id,
                title: rawItem.title,
                status: rawItem.status,
                featured: rawItem.featured.toLowerCase() === 'true',
                format: rawItem.format,
                regions: rawItem.regions ? rawItem.regions.split(',').map(r => r.trim()) : [],
                tags: rawItem.tags ? rawItem.tags.split(',').map(tag => tag.trim()) : [],
                dates: {
                    display: rawItem.displayDate,
                    timestampStart: rawItem.startDate,
                    timestampEnd: rawItem.endDate
                },
                winners: [],
                media: {
                    thumbnail: rawItem.thumbnail,
                    description: rawItem.description,
                    watchLiveUrl: rawItem.watchLiveUrl || null,
                    watchVodUrl: rawItem.watchVodUrl || null,
                    vods: []
                },
                links: {
                    pageUrl: rawItem.pageUrl
                }
            };

            // Reconstruct Winner List dynamically
            if (rawItem.winner1Team) {
                t.winners.push({
                    region: rawItem.winner1Region || 'Global',
                    team: rawItem.winner1Team
                });
            }
            if (rawItem.winner2Team) {
                t.winners.push({
                    region: rawItem.winner2Region || 'Global',
                    team: rawItem.winner2Team
                });
            }

            // Reconstruct VOD Array dynamically
            if (rawItem.vod1Label) {
                t.media.vods.push({
                    label: rawItem.vod1Label,
                    url: rawItem.vod1Url
                });
            }
            if (rawItem.vod2Label) {
                t.media.vods.push({
                    label: rawItem.vod2Label,
                    url: rawItem.vod2Url
                });
            }

            tournaments.push(t);
        }
        return tournaments;
    },

  

   /**
     * Fetches tournaments.csv and renders cards.
     * Links are ON if pageUrl has a link; OFF (unclickable) if pageUrl is blank.
     */
    initTournaments() {
        const showcaseContainer = document.querySelector('.showcase-container');
        const gridContainer = document.querySelector('.tournaments-grid');

        if (!showcaseContainer && !gridContainer) return;

        fetch('./tournaments.csv')
            .then(response => {
                if (!response.ok) throw new Error("HTTP error fetching tournaments.csv");
                return response.text();
            })
            .then(csvText => {
                const tournaments = this.parseTournamentsCSV(csvText);

                let showcaseHTML = '';
                let gridHTML = '';

                tournaments.forEach(t => {
                    // Check if you wrote a custom page link in the CSV
                    const hasCustomPage = Boolean(t.links && t.links.pageUrl && t.links.pageUrl.trim() !== '');

                    // Only generate the clickable overlay if there is a real link
                    const coverLinkHTML = hasCustomPage 
                        ? `<a href="${t.links.pageUrl}" class="card-link-cover" aria-label="View details for ${t.title}"></a>` 
                        : '';

                    // 1. BUTTONS (VOD / Live / or your Custom Page link)
                    let buttonsHTML = '';
                    if (t.media.vods && t.media.vods.length > 0) {
                        t.media.vods.forEach(v => {
                            buttonsHTML += `<a href="${v.url}" class="btn btn-secondary" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-youtube icon-youtube"></i> ${v.label} VOD</a>`;
                        });
                    } else if (t.media.watchLiveUrl) {
                        buttonsHTML = `<a href="${t.media.watchLiveUrl}" class="btn btn-secondary" target="_blank" rel="noopener noreferrer"><i class="fa-solid fa-play icon-twitch"></i> Watch Live</a>`;
                    } else if (t.media.watchVodUrl) {
                        buttonsHTML = `<a href="${t.media.watchVodUrl}" class="btn btn-secondary" target="_blank" rel="noopener noreferrer"><i class="fa-brands fa-youtube icon-youtube"></i> Watch VOD</a>`;
                    } else if (hasCustomPage) {
                        // Only show "View Details" button if you provided a custom page URL
                        buttonsHTML = `<a href="${t.links.pageUrl}" class="btn btn-secondary"><i class="fa-solid fa-scroll icon-info"></i> View Details</a>`;
                    }

                    // 2. FEATURED SHOWCASE
                    if (showcaseContainer && t.featured) {
                        let badgeText = t.tags && t.tags.length > 0 ? t.tags[0] : 'Featured Event';
                        let showcaseActionBtn = hasCustomPage 
                            ? `<div class="card-actions"><a href="${t.links.pageUrl}" class="btn btn-primary">ENTER ARENA <i class="fa-solid fa-arrow-right"></i></a></div>`
                            : (buttonsHTML ? `<div class="card-actions">${buttonsHTML}</div>` : '');

                        showcaseHTML += `
                            <div class="tournament-showcase">
                                <img src="${t.media.thumbnail}" alt="${t.title}" class="showcase-bg">
                                <div class="showcase-badge"><i class="fa-solid fa-star"></i> ${badgeText}</div>
                                ${coverLinkHTML}
                                <div class="showcase-overlay">
                                    <div class="hc-content-wrapper" style="max-width: 800px; width: 100%;">
                                        <h3 class="showcase-content">${t.title}</h3>
                                        <div class="showcase-hover-content">
                                            <div class="showcase-hover-inner">
                                                <div class="showcase-meta">
                                                    <span><i class="fa-solid fa-trophy"></i> ${t.format}</span>
                                                    <span><i class="fa-solid fa-calendar-days"></i> ${t.dates.display}</span>
                                                </div>
                                                <p class="showcase-desc">${t.media.description}</p>
                                                ${showcaseActionBtn}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>`;
                    } 
                    
                    // 3. ARCHIVE GRID CARDS
                    if (gridContainer && !t.featured) {
                        let winnersBoxHTML = '';
                        if (t.status === 'completed') {
                            let winnersHTML = '';
                            if (t.winners && t.winners.length > 0) {
                                winnersHTML = t.winners.map(w => {
                                    if (w.region && w.region !== 'Global') {
                                        return `<div class="sc-winner-row"><span class="sc-region">${w.region}</span><span class="sc-team"><i class="fa-solid fa-crown"></i> ${w.team}</span></div>`;
                                    } else {
                                        return `<div class="sc-winner-row justify-center"><span class="sc-team"><i class="fa-solid fa-crown"></i> ${w.team}</span></div>`;
                                    }
                                }).join('');
                            } else {
                                winnersHTML = `<div class="sc-winner-row justify-center"><span class="sc-team" style="color:#888;">RESULTS PENDING</span></div>`;
                            }

                            winnersBoxHTML = `
                                <div class="sc-winners-box">
                                    <div class="sc-winners-label">CHAMPIONS</div>
                                    ${winnersHTML}
                                </div>`;
                        }

                        gridHTML += `
                            <div class="stats-card">
                                <div class="sc-image">
                                    <img src="${t.media.thumbnail}" alt="${t.title}">
                                    ${coverLinkHTML}
                                </div>
                                <div class="sc-content">
                                    <h4 class="sc-title">${t.title}</h4>
                                    <div class="sc-meta">
                                        <span><i class="fa-regular fa-calendar"></i> ${t.dates.display}</span>
                                        <span><i class="fa-solid fa-gamepad"></i> ${t.format}</span>
                                    </div>
                                    ${winnersBoxHTML}
                                    <p class="hc-desc" style="margin-bottom: 1rem; flex-grow: 1;">${t.media.description}</p>
                                    ${buttonsHTML ? `<div class="sc-actions">${buttonsHTML}</div>` : ''}
                                </div>
                            </div>`;
                    }

                });

                if (showcaseContainer) showcaseContainer.innerHTML = showcaseHTML;
                if (gridContainer) gridContainer.innerHTML = gridHTML;

                this.initPageTransitions();
            })
            .catch(error => console.error("Error loading tournaments:", error));
    },

    /**
     * Initializes the mobile navigation (hamburger) menu and dropdown logic.
     */
    initMobileNav() {
        const navToggle = document.querySelector('.mobile-nav-toggle');
        const primaryNav = document.querySelector('.nav-links');

        if (!navToggle || !primaryNav) return;

        navToggle.addEventListener('click', () => {
            const isVisible = primaryNav.getAttribute('data-visible') === 'true';
            primaryNav.setAttribute('data-visible', !isVisible);
            navToggle.setAttribute('aria-expanded', !isVisible);
            document.body.classList.toggle('nav-open');
        });

        const dropdowns = primaryNav.querySelectorAll('.dropdown');
        dropdowns.forEach(dropdown => {
            const dropBtn = dropdown.querySelector('.dropbtn');
            if (dropBtn) {
                dropBtn.addEventListener('click', (e) => {
                    // Only activate dropdown toggle on mobile view.
                    if (window.getComputedStyle(navToggle).display !== 'none') {
                        e.preventDefault();
                        dropdown.classList.toggle('active');
                    }
                });
            }
        });
    },

    /**
     * Initializes smooth page transitions (fade out) for internal links.
     */
    initPageTransitions() {
        const allLinks = document.querySelectorAll(
            'a[href]:not([href^="#"]):not([href^="mailto:"]):not([target="_blank"])'
        );

        allLinks.forEach(link => {
            // This runs again after the tournament cards render, so skip links already wired up.
            if (link.dataset.transitionBound) return;
            link.dataset.transitionBound = 'true';

            link.addEventListener('click', function(event) {
                // Prevent transition logic for mobile dropdown toggles.
                if (window.getComputedStyle(document.querySelector('.mobile-nav-toggle')).display !== 'none' && this.matches('.dropbtn')) {
                    return;
                }
                
                event.preventDefault();
                document.body.classList.add('is-leaving');

                setTimeout(() => {
                    window.location.href = this.href;
                }, 500); // Duration should match the CSS transition.
            });
        });
    },

    /**
     * Fixes an issue where the 'is-leaving' class persists when using browser back/forward buttons.
     */
    initBfCacheFix() {
        window.addEventListener('pageshow', (event) => {
            if (event.persisted && document.body.classList.contains('is-leaving')) {
                document.body.classList.remove('is-leaving');
            }
        });
    }
};

// Start the application once the DOM is ready.
document.addEventListener('DOMContentLoaded', () => {
    App.init();
});