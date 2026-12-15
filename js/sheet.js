// js/sheet.js - index lists, pinned scrolling and section reveals. Page addresses stay clean (no #fragments).
// Pinned sheets: on desktop, scrolling steps through the tabs while the sheet stays in place
const pinnedMode = window.matchMedia('(min-width: 961px) and (min-height: 560px)');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll('[data-tabs]').forEach((list) => {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const scrolly = list.closest('[data-scrolly]');
    const steps = scrolly ? [...scrolly.querySelectorAll('.scrolly-steps > span')] : [];
    const pinned = () => scrolly && pinnedMode.matches && steps.length === tabs.length;
    let current = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');

    const show = (tab, focus) => {
        const idx = tabs.indexOf(tab);
        if (idx === current && !focus) return;
        current = idx;
        tabs.forEach((t) => {
            const on = t === tab;
            t.setAttribute('aria-selected', on ? 'true' : 'false');
            t.tabIndex = on ? 0 : -1;
            const panel = document.getElementById(t.getAttribute('aria-controls'));
            if (!panel) return;
            panel.hidden = !on;
            // Embeds only load while their panel is showing, and stop when it closes
            panel.querySelectorAll('iframe').forEach((frame) => {
                if (on && !frame.getAttribute('src') && frame.dataset.src) frame.src = frame.dataset.src;
                if (!on && frame.getAttribute('src')) { frame.dataset.src = frame.src; frame.removeAttribute('src'); }
            });
        });
        // Anything marked data-tab-for="<panel id>" (e.g. the creator caption on Partner Creators) follows the selected tab
        const scope = list.closest('section') || document;
        const activeId = tab.getAttribute('aria-controls');
        scope.querySelectorAll('[data-tab-for]').forEach((el) => { el.hidden = el.dataset.tabFor !== activeId; });
        if (focus) tab.focus();
    };

    // In pinned mode a tab is chosen by scrolling to its step
    const goTo = (i, smooth) => {
        if (pinned()) {
            const top = steps[i].getBoundingClientRect().top + window.scrollY - 85;
            window.scrollTo({ top, behavior: smooth && !reduceMotion.matches ? 'smooth' : 'auto' });
        }
        show(tabs[i]);
    };

    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => {
            goTo(i, true);
        });
        tab.addEventListener('keydown', (e) => {
            let j = null;
            if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % tabs.length;
            if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
            if (j !== null) { e.preventDefault(); goTo(j, true); tabs[j].focus(); }
        });
    });

    // Autoplay (homepage Media): move to the next item when the progress line under the current one fills.
    // It only waits while the section is off screen.
    if (list.hasAttribute('data-autoplay') && !reduceMotion.matches) {
        const root = list.closest('section') || list.parentElement;
        list.classList.add('is-auto');
        list.addEventListener('animationend', (e) => {
            if (!e.target.classList.contains('bar')) return;
            show(tabs[(current + 1) % tabs.length]);
        });
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(([e]) => root.classList.toggle('is-offscreen', !e.isIntersecting), { threshold: 0.25 }).observe(root);
        }
    }

    // Whichever step crosses the middle of the screen picks the tab
    if (steps.length === tabs.length && 'IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((e) => {
                if (e.isIntersecting && pinned()) show(tabs[steps.indexOf(e.target)]);
            });
        }, { rootMargin: '-50% 0px -50% 0px' });
        steps.forEach((s) => io.observe(s));
    }

    const fromHash = () => {
        const id = location.hash.slice(1);
        const i = tabs.findIndex((t) => t.getAttribute('aria-controls') === id);
        if (i === -1) return;
        if (pinned()) goTo(i, false);
        else { show(tabs[i]); window.scrollTo(0, 0); }
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
});

// Sheets: reveal each section as it scrolls in, and show dots on multi-section pages
(() => {
    const sheets = [...document.querySelectorAll('.sheet')];
    if (!sheets.length || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('js-sheets');

    let dots = [];
    if (sheets.length > 1) {
        const nav = document.createElement('nav');
        nav.className = 'sheet-dots';
        nav.setAttribute('aria-label', 'Sections on this page');
        sheets.forEach((sheet, i) => {
            if (!sheet.id) sheet.id = 'section-' + (i + 1);
            const label = sheet.getAttribute('data-label') || 'Section ' + (i + 1);
            const a = document.createElement('a');
            a.href = '#' + sheet.id;
            a.setAttribute('aria-label', label);
            a.title = label;
            nav.appendChild(a);
        });
        document.body.appendChild(nav);
        dots = [...nav.children];
    }

    const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
            if (!e.isIntersecting) return;
            e.target.classList.add('is-in');
            const i = sheets.indexOf(e.target);
            dots.forEach((d, k) => d.setAttribute('aria-current', k === i ? 'true' : 'false'));
        });
    }, { rootMargin: '-30% 0px -30% 0px' });
    sheets.forEach((s) => io.observe(s));
})();

// Documents: build the side index from the section headings and mark the one in view
(() => {
    const list = document.querySelector('[data-doc-toc]');
    if (!list) return;
    const heads = [...document.querySelectorAll('.doc-body h2')];
    const links = heads.map((h, i) => {
        if (!h.id) h.id = (h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) || 'section-' + (i + 1);
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = h.textContent.trim();
        li.appendChild(a);
        list.appendChild(li);
        return a;
    });
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
            if (!e.isIntersecting) return;
            const i = heads.indexOf(e.target);
            links.forEach((a, k) => a.classList.toggle('is-on', k === i));
        });
    }, { rootMargin: '-20% 0px -70% 0px' });
    heads.forEach((h) => io.observe(h));
})();

// Clean URLs: links within a page scroll there without adding #something to the address bar
(() => {
    const smooth = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (!a || e.defaultPrevented || a.getAttribute('href').length < 2) return;
        const target = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
        if (!target) return;
        e.preventDefault();
        const tab = document.querySelector('[role="tab"][aria-controls="' + target.id + '"]');
        if (tab) { tab.click(); return; }
        target.scrollIntoView({ behavior: smooth() ? 'smooth' : 'auto', block: 'start' });
    });
    // Old links that still carry a #fragment open in the right place, then the address goes back to the clean page URL
    if (location.hash) {
        window.addEventListener('load', () => history.replaceState(null, '', location.pathname + location.search), { once: true });
    }
})();

// Media and Events filters: show one kind of item at a time.
// Uses one click listener per group, so it also works for items built after the page loads.
document.querySelectorAll('[data-filters]').forEach((group) => {
    group.addEventListener('click', (e) => {
        const b = e.target.closest('[data-filter]');
        if (!b) return;
        const f = b.dataset.filter;
        group.querySelectorAll('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
        const scope = group.closest('.work-layout') || document;
        scope.querySelectorAll('[data-type]').forEach((it) => { it.hidden = !(f === 'all' || it.dataset.type === f); });
    });
});

// Our Work: collections. Start on the collection tiles; picking a collection (tile or left list) shows what is in it.
// The page address does not change.
document.querySelectorAll('[data-collections]').forEach((root) => {
    const title = root.querySelector('[data-coll-title]');
    const show = (c) => {
        root.dataset.view = c;
        root.querySelectorAll('button[data-show]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.show === c ? 'true' : 'false'));
        root.querySelectorAll('.work-grid [data-type]').forEach((it) => { it.hidden = c === 'all' || it.dataset.type !== c; });
        const labelled = root.querySelector('[data-show="' + c + '"][data-label]');
        if (title && labelled) title.textContent = labelled.dataset.label;
    };
    root.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-show]');
        if (!b) return;
        show(b.dataset.show);
        const top = root.getBoundingClientRect().top;
        if (top < 0) root.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    show(root.dataset.view || 'all');
});

/* Artwork viewer: <a data-art href="full-size.webp" data-caption="Title"> opens the image over the page. Without JS the link opens the image. */
(() => {
    if (!document.querySelector('a[data-art]')) return;
    const box = document.createElement('dialog');
    box.className = 'art-box';
    box.setAttribute('aria-label', 'Artwork');
    box.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure><button type="button" class="art-close" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>';
    document.body.appendChild(box);
    const img = box.querySelector('img');
    const cap = box.querySelector('figcaption');
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[data-art]');
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        img.src = a.getAttribute('href');
        img.alt = a.dataset.caption || '';
        cap.textContent = a.dataset.caption || '';
        box.showModal();
    });
    box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('.art-close')) box.close(); });
    box.addEventListener('close', () => img.removeAttribute('src'));
})();
