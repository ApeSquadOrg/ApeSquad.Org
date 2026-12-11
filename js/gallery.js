// js/gallery.js - Bento photo grid + lightbox for collection pages (/gallery/...)
//
// A collection page only needs:
//     <div class="bento" data-gallery="tgm26"></div>
// The photo list comes from /gallery/tgm26.json and the images from /images/tgm26/.
// In the json, "size" can be "feature" (gets a row to itself, so it shows big) or "" (normal).

(function () {
    const grid = document.querySelector('.bento[data-gallery]');
    if (!grid) return;

    const collection = grid.dataset.gallery;
    const imageBase = `/images/${collection}/`;
    const webBase = `${imageBase}web/`;
    let photos = [];
    let current = -1;
    let lastFocused = null;

    const el = (tag, className, html) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (html) node.innerHTML = html;
        return node;
    };

    const src = (photo, size) => `${webBase}${photo.slug}-${size}.webp`;

    // ------------------------------------------------------------------
    // GRID
    // The page is split into a few columns of different widths. Each column
    // is a stack of rows, and each row holds 1, 2 or 3 photos scaled to the
    // same height. Photos are never cropped: every tile has its photo's own
    // shape. Column widths are then solved so all columns end level.
    //
    // "pattern" = how many photos go in each row of that column, repeating.
    // A photo marked "feature" in the json always gets a row to itself.
    // ------------------------------------------------------------------
    const LAYOUTS = [
        { min: 1100, cols: [
            { share: 0.30, pattern: [2, 3, 2, 1] },
            { share: 0.20, pattern: [1, 2, 1, 1, 2] },
            { share: 0.28, pattern: [2, 1, 3, 2] },
            { share: 0.22, pattern: [1, 2, 2, 1] } ] },
        { min: 700, cols: [
            { share: 0.42, pattern: [2, 3, 2] },
            { share: 0.25, pattern: [1, 2, 1] },
            { share: 0.33, pattern: [2, 1, 2, 3] } ] },
        { min: 0, cols: [
            { share: 1, pattern: [2, 3, 2, 2, 1] } ] }
    ];

    const aspect = (photo) => photo.w / photo.h;
    const pickLayout = () => LAYOUTS.find((l) => window.innerWidth >= l.min);
    const gridGap = () => parseFloat(getComputedStyle(grid).getPropertyValue('--gap')) || 10;
    let activeLayout = null;
    let columns = [];

    // Decide which photos share a row, and which column each row goes in
    function planColumns(layout, width, gap) {
        const inner = width - gap * (layout.cols.length - 1);
        const cols = layout.cols.map((c) => ({ share: c.share, pattern: c.pattern, step: 0, width: c.share * inner, height: 0, rows: [] }));
        let k = 0;

        while (k < photos.length) {
            const lowest = Math.min(...cols.map((c) => c.height));
            let col;
            let count = 1;

            if (photos[k].size === 'feature') {
                // Big photos go to the widest column that isn't already running long
                const open = cols.filter((c) => c.height <= lowest + 0.5 * c.width / aspect(photos[k]));
                col = open.reduce((best, c) => (c.share > best.share ? c : best));
            } else {
                col = cols.find((c) => c.height === lowest);
                const want = col.pattern[col.step++ % col.pattern.length];
                // A landscape photo counts as two, so portraits beside it never get squeezed
                let used = aspect(photos[k]) > 1.2 ? 2 : 1;
                while (k + count < photos.length && photos[k + count].size !== 'feature') {
                    const next = aspect(photos[k + count]) > 1.2 ? 2 : 1;
                    if (used + next > want) break;
                    used += next;
                    count++;
                }
                // Don't leave a single photo stranded at the very end
                if (photos.length - (k + count) === 1 && count < 3 && photos[k + count].size !== 'feature') count++;
            }

            const row = photos.slice(k, k + count).map((photo, i) => ({ photo, index: k + i }));
            const ratioSum = row.reduce((sum, item) => sum + aspect(item.photo), 0);
            col.rows.push({ items: row, ratioSum });
            col.height += (col.width - gap * (count - 1)) / ratioSum + gap;
            k += count;
        }
        return cols.filter((c) => c.rows.length);
    }

    // Work out the exact column widths that make every column the same height
    function solveWidths(cols, width, gap) {
        const inner = width - gap * (cols.length - 1);
        cols.forEach((c) => {
            c.k = c.rows.reduce((sum, r) => sum + 1 / r.ratioSum, 0);
            c.c = gap * (c.rows.length - 1) - gap * c.rows.reduce((sum, r) => sum + (r.items.length - 1) / r.ratioSum, 0);
        });
        const height = (inner + cols.reduce((s, c) => s + c.c / c.k, 0)) / cols.reduce((s, c) => s + 1 / c.k, 0);
        cols.forEach((c) => { c.width = (height - c.c) / c.k; });
    }

    function renderGrid() {
        const layout = pickLayout();
        const width = grid.clientWidth;
        const gap = gridGap();
        activeLayout = layout;
        columns = planColumns(layout, width, gap);
        solveWidths(columns, width, gap);

        const frag = document.createDocumentFragment();
        columns.forEach((col) => {
            const colEl = el('div', 'bento-col');
            col.el = colEl;
            colEl.style.flex = `0 0 ${col.width}px`;
            let top = 0;

            col.rows.forEach((row) => {
                const rowEl = el('div', 'bento-row');
                const rowWidth = col.width - gap * (row.items.length - 1);
                const rowHeight = rowWidth / row.ratioSum;

                row.items.forEach(({ photo, index }) => {
                    const tileWidth = rowHeight * aspect(photo);
                    const tile = el('button', 'bento-tile');
                    tile.type = 'button';
                    tile.dataset.index = index;
                    tile.style.flex = `${(aspect(photo) * 100).toFixed(2)} 1 0%`;   // wider photos take a bigger share of the row
                    tile.style.aspectRatio = `${photo.w} / ${photo.h}`;
                    tile.setAttribute('aria-label', `View photo: ${photo.name}`);
                    if (tileWidth >= 330) tile.classList.add('is-large');
                    if (tileWidth < 170) tile.classList.add('is-small');

                    const img = document.createElement('img');
                    img.alt = photo.alt || photo.name;
                    img.decoding = 'async';
                    if (top > window.innerHeight) img.loading = 'lazy';
                    img.sizes = `${Math.ceil(tileWidth)}px`;
                    const fullWidth = photo.w >= photo.h ? Math.min(2000, photo.w) : Math.round(Math.min(2000, photo.h) * photo.w / photo.h);
                    img.srcset = `${src(photo, 480)} 480w, ${src(photo, 960)} 960w, ${src(photo, 2000)} ${fullWidth}w`;
                    img.src = src(photo, 480);
                    const ready = () => img.classList.add('is-ready');
                    if (img.complete) ready(); else { img.addEventListener('load', ready); img.addEventListener('error', ready); }

                    const name = el('span', 'bento-name');
                    name.textContent = photo.name;

                    tile.append(img, name, el('span', 'bento-expand', '<i class="fa-solid fa-expand" aria-hidden="true"></i>'));
                    rowEl.appendChild(tile);
                });

                colEl.appendChild(rowEl);
                top += rowHeight + gap;
            });
            frag.appendChild(colEl);
        });

        grid.innerHTML = '';
        grid.appendChild(frag);
    }

    // On resize: re-plan if the number of columns changes, otherwise just re-fit the widths
    function refitGrid() {
        if (!photos.length) return;
        if (pickLayout() !== activeLayout) { renderGrid(); return; }
        const gap = gridGap();
        solveWidths(columns, grid.clientWidth, gap);
        columns.forEach((col) => { col.el.style.flex = `0 0 ${col.width}px`; });
    }

    grid.addEventListener('click', (e) => {
        const tile = e.target.closest('.bento-tile');
        if (tile) open(Number(tile.dataset.index), tile);
    });

    function renderEnd() {
        const end = el('div', 'bento-end');
        const count = el('strong');
        count.textContent = `${photos.length} photos`;
        const back = el('a', 'btn btn-secondary btn-sm', '<i class="fa-solid fa-arrow-up" aria-hidden="true"></i> Back to top');
        back.href = '#';
        back.addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
        end.append(count, back);
        grid.parentNode.appendChild(end);
    }

    // ------------------------------------------------------------------
    // LIGHTBOX
    // ------------------------------------------------------------------
    const box = el('div', 'lightbox');
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Photo viewer');
    box.innerHTML = `
        <button type="button" class="lightbox-btn lightbox-close" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
        <button type="button" class="lightbox-btn lightbox-prev" aria-label="Previous photo"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
        <div class="lightbox-stage"><img alt=""></div>
        <button type="button" class="lightbox-btn lightbox-next" aria-label="Next photo"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
        <div class="lightbox-bar">
            <span class="lightbox-name"></span>
            <span class="lightbox-meta">
                <span class="lightbox-count"></span>
                <a class="lightbox-original" target="_blank" rel="noopener"><i class="fa-solid fa-up-right-from-square" aria-hidden="true"></i> Full resolution</a>
            </span>
        </div>`;
    document.body.appendChild(box);

    const stage = box.querySelector('.lightbox-stage');
    const bigImg = stage.querySelector('img');
    const nameEl = box.querySelector('.lightbox-name');
    const countEl = box.querySelector('.lightbox-count');
    const originalEl = box.querySelector('.lightbox-original');
    const closeBtn = box.querySelector('.lightbox-close');

    function show(index) {
        current = (index + photos.length) % photos.length;
        const photo = photos[current];

        // Show the grid-size image straight away (already cached), then swap in the large one
        const large = src(photo, 2000);
        bigImg.alt = photo.alt || photo.name;
        bigImg.src = src(photo, 960);
        const loader = new Image();
        loader.onload = () => { if (photos[current] === photo) bigImg.src = large; };
        loader.src = large;

        nameEl.textContent = photo.name;
        countEl.textContent = `${current + 1} / ${photos.length}`;
        originalEl.href = imageBase + encodeURIComponent(photo.file);
        history.replaceState(null, '', `#${photo.slug}`);

        // Warm up the neighbours so next/previous feel instant
        [current + 1, current - 1].forEach((i) => {
            const neighbour = photos[(i + photos.length) % photos.length];
            new Image().src = src(neighbour, 2000);
        });
    }

    function open(index, trigger) {
        lastFocused = trigger || document.activeElement;
        box.hidden = false;
        document.body.classList.add('lightbox-open');
        show(index);
        requestAnimationFrame(() => box.classList.add('is-open'));
        closeBtn.focus();
    }

    function close() {
        box.classList.remove('is-open');
        box.hidden = true;
        document.body.classList.remove('lightbox-open');
        history.replaceState(null, '', location.pathname + location.search);
        if (lastFocused && lastFocused.focus) lastFocused.focus();
        current = -1;
    }

    box.querySelector('.lightbox-prev').addEventListener('click', () => show(current - 1));
    box.querySelector('.lightbox-next').addEventListener('click', () => show(current + 1));
    closeBtn.addEventListener('click', close);
    stage.addEventListener('click', (e) => { if (e.target === stage) close(); });

    document.addEventListener('keydown', (e) => {
        if (box.hidden) return;
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowRight') show(current + 1);
        else if (e.key === 'ArrowLeft') show(current - 1);
        else if (e.key === 'Tab') {
            // Keep keyboard focus inside the viewer
            const items = [...box.querySelectorAll('button, a[href]')];
            const first = items[0];
            const last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
    });

    // Swipe left / right on touch screens
    let touchX = null;
    let touchY = null;
    stage.addEventListener('touchstart', (e) => {
        touchX = e.changedTouches[0].clientX;
        touchY = e.changedTouches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        const dy = e.changedTouches[0].clientY - touchY;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(current + (dx < 0 ? 1 : -1));
        touchX = null;
    }, { passive: true });

    // ------------------------------------------------------------------
    // START
    // ------------------------------------------------------------------
    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(refitGrid, 120);
    });

    fetch(`/gallery/${collection}.json`)
        .then((response) => {
            if (!response.ok) throw new Error(`Could not load /gallery/${collection}.json`);
            return response.json();
        })
        .then((data) => {
            photos = data.photos || [];
            renderGrid();
            renderEnd();

            // A link like /gallery/tgm26#tonyquartz2 opens straight to that photo
            const wanted = location.hash.slice(1);
            const index = photos.findIndex((p) => p.slug === wanted);
            if (wanted && index !== -1) open(index, grid.querySelector(`[data-index="${index}"]`));
        })
        .catch((error) => {
            console.error(error);
            grid.innerHTML = '<p class="bento-status">These photos could not be loaded. Refresh the page to try again.</p>';
        });
})();
