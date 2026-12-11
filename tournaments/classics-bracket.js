// ========================================================
// SCRIPT 1: DRAG TO SCROLL (DESKTOP)
// ========================================================
const slider = document.getElementById('bracket-scroll-area');
let isDown = false;
let startX;
let scrollLeft;

slider.addEventListener('mousedown', (e) => {
    isDown = true;
    slider.style.cursor = 'grabbing';
    startX = e.pageX - slider.offsetLeft;
    scrollLeft = slider.scrollLeft;
});

slider.addEventListener('mouseleave', () => { isDown = false; slider.style.cursor = 'grab'; });
slider.addEventListener('mouseup', () => { isDown = false; slider.style.cursor = 'grab'; });

slider.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    e.preventDefault();
    const x = e.pageX - slider.offsetLeft;
    const walk = (x - startX) * 1.5; 
    slider.scrollLeft = scrollLeft - walk;
});


// ========================================================
// SCRIPT 2: BRACKET DRAWING (FLEXBOX ADAPTIVE)
// ========================================================

function debounce(func, wait = 50) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

function drawAllBrackets() {
    const winnersRules = [{ from: 0, to: 1, type: '2-to-1' }, { from: 1, to: 2, type: '2-to-1' }];
    const losersRules = [{ from: 0, to: 1, type: '1-to-1' }, { from: 1, to: 2, type: '2-to-1' }, { from: 2, to: 3, type: '1-to-1' }];

    drawBracket('winners-rounds', winnersRules);
    drawBracket('losers-rounds', losersRules);
}

function drawBracket(containerId, rules) {
    const container = document.getElementById(containerId);
    if (!container) return;

    let svg = container.querySelector('.bk-svg');
    if (svg) {
        svg.innerHTML = '';
    } else {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.classList.add('bk-svg');
        container.prepend(svg);
    }

    const containerRect = container.getBoundingClientRect();
    const rounds = Array.from(container.querySelectorAll('.bk-round'));

    rules.forEach(rule => {
        const fromRoundEl = rounds[rule.from];
        const toRoundEl = rounds[rule.to];
        if (!fromRoundEl || !toRoundEl) return;

        const fromMatches = Array.from(fromRoundEl.querySelectorAll('.bk-matchup'));
        const toMatches = Array.from(toRoundEl.querySelectorAll('.bk-matchup'));

        if (rule.type === '2-to-1') {
            for (let i = 0; i < toMatches.length; i++) draw2to1Connection(svg, fromMatches[i * 2], fromMatches[i * 2 + 1], toMatches[i], containerRect);
        } else if (rule.type === '1-to-1') {
            for (let i = 0; i < toMatches.length; i++) if (fromMatches[i] && toMatches[i]) draw1to1Connection(svg, fromMatches[i], toMatches[i], containerRect);
        }
    });
}

function draw2to1Connection(svg, source1, source2, target, containerRect) {
    if(!source1 || !source2 || !target) return;
    const s1Rect = source1.getBoundingClientRect();
    const s2Rect = source2.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();

    const s1_x = s1Rect.right - containerRect.left;
    const s1_y = s1Rect.top + s1Rect.height / 2 - containerRect.top;
    const s2_y = s2Rect.top + s2Rect.height / 2 - containerRect.top;
    const t_x = tRect.left - containerRect.left;
    const t_y = tRect.top + tRect.height / 2 - containerRect.top;
    const midX = s1_x + (t_x - s1_x) / 2;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const d = `M ${s1_x} ${s1_y} L ${midX} ${s1_y} L ${midX} ${s2_y} L ${s1_x} ${s2_y} M ${midX} ${t_y} L ${t_x} ${t_y}`;
    path.setAttribute('d', d); path.setAttribute('stroke', 'var(--bk-connector-color)'); path.setAttribute('stroke-width', '2'); path.setAttribute('fill', 'none');
    svg.appendChild(path);
}

function draw1to1Connection(svg, source, target, containerRect) {
    if(!source || !target) return;
    const sRect = source.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    const s_x = sRect.right - containerRect.left;
    const s_y = sRect.top + sRect.height / 2 - containerRect.top;
    const t_x = tRect.left - containerRect.left;
    const t_y = tRect.top + tRect.height / 2 - containerRect.top;

    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', s_x); line.setAttribute('y1', s_y); line.setAttribute('x2', t_x); line.setAttribute('y2', t_y);
    line.setAttribute('stroke', 'var(--bk-connector-color)'); line.setAttribute('stroke-width', '2');
    svg.appendChild(line);
}

// ========================================================
// SCRIPT 3: GOOGLE SHEETS API INTEGRATION
// ========================================================

function adjustFontSizes() {
    const elementsToAdjust = document.querySelectorAll('.bk-name, .bk-pod-name, .bk-champ-name');
    elementsToAdjust.forEach(el => {
        el.style.fontSize = '';
        const originalWhiteSpace = el.style.whiteSpace;
        el.style.whiteSpace = 'nowrap';
        
        let container = el.parentElement;
        let availableWidth;

        if (el.classList.contains('bk-name') && !container.classList.contains('bk-lobby-info')) {
            const scoreEl = container.querySelector('.bk-score');
            const containerStyles = getComputedStyle(container);
            const containerPadding = parseFloat(containerStyles.paddingLeft) + parseFloat(containerStyles.paddingRight);
            availableWidth = container.clientWidth - scoreEl.offsetWidth - containerPadding - 10; 
        } else {
            const containerStyles = getComputedStyle(container);
            const containerPadding = parseFloat(containerStyles.paddingLeft) + parseFloat(containerStyles.paddingRight);
            availableWidth = container.clientWidth - containerPadding;
        }

        if (el.scrollWidth > availableWidth) {
            let currentSize = parseFloat(window.getComputedStyle(el).fontSize);
            while (el.scrollWidth > availableWidth && currentSize > 8) {
                currentSize -= 1;
                el.style.fontSize = currentSize + 'px';
            }
        }
        el.style.whiteSpace = originalWhiteSpace;
    });
}

// UPDATE THESE WITH YOUR SHEET INFO
const SPREADSHEET_ID = '10ZmWteGljWdAu4TIMMkKkt23jFSuuKlTtqc-bxpVvN4';
// Each bracket page sets its own Google Sheet tab via data-sheet-gid on #bracket-scroll-area
const SHEET_GID = document.getElementById('bracket-scroll-area').dataset.sheetGid;
const API_URL = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:json&gid=${SHEET_GID}`;

async function updateBracketData() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        
        const text = await response.text();
        const json = JSON.parse(text.substring(47, text.length - 2));
        const rows = json.table.rows;

        const getVal = (exRow, colIndex) => {
            const r = rows[exRow - 2]; 
            if (!r || !r.c || !r.c[colIndex]) return '';
            const val = r.c[colIndex].v;
            if (val === null || val === undefined || val === "Blank" || val === "x" || val.toString().trim().toLowerCase() === "tbd") return '';
            return val.toString();
        };

        const winnersMatchups = document.querySelectorAll('.bk-winners .bk-matchup');
        const losersMatchups = document.querySelectorAll('.bk-losers .bk-matchup');
        
        // 1. WINNERS MAPPING
        const w_Map = [
            [{r1: 2, c: 0}, {r2: 3, c: 0}], [{r1: 4, c: 0}, {r2: 5, c: 0}], [{r1: 6, c: 0}, {r2: 7, c: 0}], [{r1: 8, c: 0}, {r2: 9, c: 0}],
            [{r1: 10, c: 0}, {r2: 11, c: 0}], [{r1: 12, c: 0}, {r2: 13, c: 0}], [{r1: 14, c: 0}, {r2: 15, c: 0}], [{r1: 16, c: 0}, {r2: 17, c: 0}],
            [{r1: 3, c: 3}, {r2: 5, c: 3}], [{r1: 7, c: 3}, {r2: 9, c: 3}], [{r1: 11, c: 3}, {r2: 13, c: 3}], [{r1: 15, c: 3}, {r2: 17, c: 3}],
            [{r1: 4, c: 6}, {r2: 8, c: 6}], [{r1: 12, c: 6}, {r2: 16, c: 6}]
        ];

        w_Map.forEach((coords, idx) => {
            if(!winnersMatchups[idx]) return;
            const t1Name = getVal(coords[0].r1, coords[0].c) || 'TBD';
            const t1Score = getVal(coords[0].r1, coords[0].c + 1) || '0';
            const t2Name = getVal(coords[1].r2, coords[1].c) || 'TBD';
            const t2Score = getVal(coords[1].r2, coords[1].c + 1) || '0';

            const domTeams = winnersMatchups[idx].querySelectorAll('.bk-team');
            domTeams[0].querySelector('.bk-name').textContent = t1Name;
            domTeams[0].querySelector('.bk-score').textContent = t1Score;
            domTeams[1].querySelector('.bk-name').textContent = t2Name;
            domTeams[1].querySelector('.bk-score').textContent = t2Score;

            domTeams[0].classList.remove('bk-winner');
            domTeams[1].classList.remove('bk-winner');
            if (t1Score === '2') domTeams[0].classList.add('bk-winner');
            if (t2Score === '2') domTeams[1].classList.add('bk-winner');
        });

        // 2. LOSERS MAPPING
        const l_Map = [
            [{r1: 20, c: 0}, {r2: 21, c: 0}], [{r1: 22, c: 0}, {r2: 23, c: 0}], [{r1: 24, c: 0}, {r2: 25, c: 0}], [{r1: 26, c: 0}, {r2: 27, c: 0}],
            [{r1: 20, c: 3}, {r2: 21, c: 3}], [{r1: 22, c: 3}, {r2: 23, c: 3}], [{r1: 24, c: 3}, {r2: 25, c: 3}], [{r1: 26, c: 3}, {r2: 27, c: 3}],
            [{r1: 21, c: 6}, {r2: 22, c: 6}], [{r1: 25, c: 6}, {r2: 26, c: 6}],
            [{r1: 21, c: 9}, {r2: 22, c: 9}], [{r1: 25, c: 9}, {r2: 26, c: 9}]
        ];

        l_Map.forEach((coords, idx) => {
            if(!losersMatchups[idx]) return;
            const t1Name = getVal(coords[0].r1, coords[0].c) || 'TBD';
            const t1Score = getVal(coords[0].r1, coords[0].c + 1) || '0';
            const t2Name = getVal(coords[1].r2, coords[1].c) || 'TBD';
            const t2Score = getVal(coords[1].r2, coords[1].c + 1) || '0';

            const domTeams = losersMatchups[idx].querySelectorAll('.bk-team');
            domTeams[0].querySelector('.bk-name').textContent = t1Name;
            domTeams[0].querySelector('.bk-score').textContent = t1Score;
            domTeams[1].querySelector('.bk-name').textContent = t2Name;
            domTeams[1].querySelector('.bk-score').textContent = t2Score;

            domTeams[0].classList.remove('bk-winner');
            domTeams[1].classList.remove('bk-winner');
            if (t1Score === '2') domTeams[0].classList.add('bk-winner');
            if (t2Score === '2') domTeams[1].classList.add('bk-winner');
        });

        // 3. FINAL 4 LOBBY MAPPING
        const lobbyRows = document.querySelectorAll('.bk-lobby-row');
        for(let i=0; i<4; i++) {
            let rowIdx = 30 + i;
            let tName = getVal(rowIdx, 0);
            let rowDom = lobbyRows[i];

            rowDom.querySelector('.bk-name').textContent = tName || 'TBD';

            rowDom.querySelector('.bk-start-pts').textContent = getVal(rowIdx, 1) || '-';
            rowDom.querySelector('.bk-g1-rank').textContent = getVal(rowIdx, 2) || '-';
            rowDom.querySelector('.bk-g2-rank').textContent = getVal(rowIdx, 3) || '-';
            rowDom.querySelector('.bk-g3-rank').textContent = getVal(rowIdx, 4) || '-';
            rowDom.querySelector('.bk-total-pts').textContent = getVal(rowIdx, 5) || '0';
        }

        // 4. GRAND FINAL & CHAMPION MAPPING
        const gfLeftTeamPod = document.querySelector('.bk-left-team');
        const gfRightTeamPod = document.querySelector('.bk-right-team');
        const gfScores = document.querySelectorAll('.bk-centerpiece .bk-score-large');
        const tournamentWinnerSection = document.querySelector('.bk-champ');

        let gfT1Name = getVal(30, 7);
        let gfT1Score = getVal(30, 8);
        let gfT2Name = getVal(32, 7);
        let gfT2Score = getVal(32, 8);
        let champ = getVal(31, 9);

        gfLeftTeamPod.querySelector('.bk-pod-name').textContent = gfT1Name || 'TBD';
        gfRightTeamPod.querySelector('.bk-pod-name').textContent = gfT2Name || 'TBD';
        gfScores[0].textContent = gfT1Score || '0';
        gfScores[1].textContent = gfT2Score || '0';

        gfLeftTeamPod.classList.remove('bk-winner');
        gfRightTeamPod.classList.remove('bk-winner');

        if (gfT1Score === "2") gfLeftTeamPod.classList.add('bk-winner');
        if (gfT2Score === "2") gfRightTeamPod.classList.add('bk-winner');

        if (champ && champ !== "") {
            tournamentWinnerSection.querySelector('.bk-champ-name').textContent = champ;
        } else {
            tournamentWinnerSection.querySelector('.bk-champ-name').textContent = "TBD";
        }

        adjustFontSizes();
        requestAnimationFrame(drawAllBrackets);
    } catch (error) {
        console.error("Error fetching or updating bracket data:", error);
    }
}

// ========================================================
// SCRIPT 4: INTRO ANIMATION & INITIALIZATION
// ========================================================

function createParticleSystem() {
    const particleCount = 50;
    const container = document.getElementById('bracket-scroll-area');
    for (let i = 0; i < particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'bk-particle';
        particle.style.left = Math.random() * 2000 + 'px';
        particle.style.top = Math.random() * window.innerHeight + 'px';
        const duration = 3 + Math.random() * 4;
        const delay = Math.random() * 2;
        particle.style.animation = `particleFloat ${duration}s ${delay}s ease-in-out infinite`;
        container.appendChild(particle);
        setTimeout(() => { if (particle.parentNode) particle.parentNode.removeChild(particle); }, (duration + delay) * 1000);
    }
}
const particleCSS = `@keyframes particleFloat { 0% { transform: translateY(0) scale(0); opacity: 0; } 10% { opacity: 1; transform: scale(1); } 90% { opacity: 1; } 100% { transform: translateY(-200px) scale(0); opacity: 0; } }`;
const style = document.createElement('style'); style.textContent = particleCSS; document.head.appendChild(style);

document.addEventListener('DOMContentLoaded', () => {
    
    // Draw empty bracket lines immediately so they are there for the fade in
    drawAllBrackets();

    setTimeout(() => {
        updateBracketData();
        setInterval(updateBracketData, 5000);
    }, 500);
    
    createParticleSystem();

    document.fonts.ready.then(() => {
        setTimeout(() => {
            document.getElementById('bracket-scroll-area').classList.add('animate-in'); 
        }, 100); 

        setTimeout(() => {
            requestAnimationFrame(() => {
                drawAllBrackets();
                document.querySelectorAll('.bk-svg').forEach(svg => { svg.style.opacity = '1'; });
            });
        }, 1500); // Wait for CSS transforms to finish before fading lines in
    });
});

// Re-draw lines continuously during window resize to keep them attached perfectly
window.addEventListener('resize', debounce(() => { 
    requestAnimationFrame(drawAllBrackets); 
}, 10));
