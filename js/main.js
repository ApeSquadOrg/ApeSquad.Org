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
        // Events page: a filter list and event index on the left, an even grid of events on the right.
        const grid = document.querySelector('[data-events-grid]');
        const index = document.querySelector('[data-events-index]');
        const filters = document.querySelector('[data-events-filters]');
        if (!grid) return;

        fetch('/data/tournaments.csv')
            .then(response => {
                if (!response.ok) throw new Error("HTTP error fetching tournaments.csv");
                return response.text();
            })
            .then(csvText => {
                const tournaments = this.parseTournamentsCSV(csvText);
                const slug = (s) => (s || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                const ext = ' target="_blank" rel="noopener noreferrer"';

                const vodLinks = (t) => {
                    if (t.media.vods && t.media.vods.length > 0) {
                        return t.media.vods.map(v => `<a href="${v.url}" class="ec-link"${ext}><i class="fa-brands fa-youtube" aria-hidden="true"></i> ${v.label} VOD</a>`).join('');
                    }
                    if (t.media.watchLiveUrl) return `<a href="${t.media.watchLiveUrl}" class="ec-link"${ext}><i class="fa-solid fa-play" aria-hidden="true"></i> Watch live</a>`;
                    if (t.media.watchVodUrl) return `<a href="${t.media.watchVodUrl}" class="ec-link"${ext}><i class="fa-brands fa-youtube" aria-hidden="true"></i> Watch VOD</a>`;
                    return '';
                };
                const champions = (t) => (t.status === 'completed' && t.winners.length > 0)
                    ? t.winners.map(w => (w.region && w.region !== 'Global') ? `<span><em>${w.region}</em> ${w.team}</span>` : `<span>${w.team}</span>`).join('')
                    : '';

                let tiles = '';
                let list = '';
                const counts = {};
                tournaments.forEach((t, i) => {
                    const n = String(i + 1).padStart(2, '0');
                    // Filters group by kind of event: invitationals and championships count as tournaments.
                    // The exact format (e.g. "Invitational") still shows under each event.
                    const TOURNAMENT_KINDS = ['tournament', 'invitational', 'championship'];
                    let type = slug(t.format);
                    let label = t.format;
                    if (TOURNAMENT_KINDS.includes(type)) { type = 'tournament'; label = 'Tournament'; }
                    counts[type] = counts[type] || { label, n: 0 };
                    counts[type].n += 1;

                    const page = (t.links && t.links.pageUrl && t.links.pageUrl.trim() !== '') ? t.links.pageUrl : '';
                    const firstVod = (t.media.vods && t.media.vods[0]) ? t.media.vods[0].url : (t.media.watchVodUrl || t.media.watchLiveUrl || '');
                    const href = page || firstVod;
                    const hrefAttr = href ? `href="${href}"${page ? '' : ext}` : '';
                    const cta = page ? '<i class="fa-solid fa-trophy" aria-hidden="true"></i> View event' : '<i class="fa-brands fa-youtube" aria-hidden="true"></i> Watch VOD';
                    const champs = champions(t);
                    const img = `<img src="${t.media.thumbnail}" alt="${t.title}" loading="lazy" decoding="async">`;

                    tiles += `
                        <article class="tile tile--wide" data-type="${type}">
                            ${href ? `<a class="tile-img" ${hrefAttr} aria-label="${t.title}">${img}<span class="tile-cta">${cta}</span></a>` : `<div class="tile-img">${img}</div>`}
                            <div class="tile-cap">
                                <span class="n">${n}</span>
                                <h2>${page ? `<a href="${page}">${t.title}</a>` : t.title}</h2>
                                <span class="tile-meta">${t.format} &middot; ${t.dates.display}</span>
                                ${champs ? `<span class="ec-champs">${champs}</span>` : ''}
                                ${vodLinks(t) ? `<div class="ec-links-row">${vodLinks(t)}</div>` : ''}
                            </div>
                        </article>`;
                    list += `<li data-type="${type}"><a ${hrefAttr || ''}><span class="n">${n}</span>${t.title}</a></li>`;
                });

                grid.innerHTML = tiles;
                if (index) index.innerHTML = list;
                if (filters) {
                    filters.innerHTML = `<button type="button" data-filter="all" aria-pressed="true">All <span>${tournaments.length}</span></button>` +
                        Object.entries(counts).map(([k, v]) => `<button type="button" data-filter="${k}" aria-pressed="false">${v.label} <span>${v.n}</span></button>`).join('');
                }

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
            'a[href]:not([href^="#"]):not([href^="mailto:"]):not([target="_blank"]):not([data-art])'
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