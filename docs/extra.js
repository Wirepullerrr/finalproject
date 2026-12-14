/* Progressive enhancement: all original README content remains available without JS. */
(function () {
  function enhance() {
    const main = document.querySelector('main') || document.querySelector('.contents');
    if (!main || document.body.classList.contains('research-home')) return;
    const headings = Array.from(main.querySelectorAll('h2'));
    const overview = headings.find(h => /^project overview\b/i.test(h.textContent.trim()));
    const study1 = headings.find(h => /^study 1\s*:/i.test(h.textContent.trim()));
    const study2 = headings.find(h => /^study 2\s*:/i.test(h.textContent.trim()));
    if (!overview || !study1 || !study2) return;
    // pkgdown can wrap Markdown headings in sections; also handle flat HTML.
    function group(h) {
      const parent = h.parentElement;
      if (parent !== main && parent.matches('section, .section, .level2') &&
          parent.querySelectorAll('h2').length === 1) return [parent];
      const nodes = [h];
      for (let n = h.nextElementSibling; n; n = n.nextElementSibling) {
        if (n.matches('h1,h2') || n.querySelector('h2')) break;
        nodes.push(n);
      }
      return nodes;
    }
    const parts = [overview, study1, study2].map(group);
    if (parts.some(p => !p.length) || new Set(parts.flat()).size !== parts.flat().length) return;
    function el(tag, cls, text) {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text) node.textContent = text;
      return node;
    }
    const hero = el('header','research-hero');
    hero.append(el('p','research-eyebrow','BST260 · Final project · Fall 2026'),
      el('h1','','Data Quality and Health Patterns in U.S. Public Health'),
      el('p','research-byline','Zun Cao | Harvard University'));
    const intro = el('div','research-overview');
    hero.append(intro);
    parts[0][0].before(hero);
    parts[0].forEach(n => intro.append(n));
    const sectionTitle = el('h2','research-section-title','Research findings');
    const grid = el('div','research-grid');
    hero.after(sectionTitle, grid);
    const info = [
      ['Study 01 · NHANES','−0.42 mmHg','Adjusted SBP difference per additional hour of reported sleep'],
      ['Study 02 · CDC','0.29 → 1.33','Unadjusted mean ratio, before and after excluding the largest outbreak']
    ];
    [1,2].forEach((i) => {
      const card = el('article','research-study');
      const [tag,stat,note] = info[i-1];
      card.append(el('div','research-tag',tag),el('div','research-stat',stat),el('p','research-stat-note',note));
      parts[i].forEach(n => card.append(n));
      const link = Array.from(card.querySelectorAll('a')).find(a => /read study/i.test(a.textContent));
      if (link) link.classList.add('research-study-link');
      grid.append(card);
    });
    // Hide redundant package heading and metadata only after enhancement succeeds.
    const oldH1 = Array.from(main.querySelectorAll('h1')).find(h => !hero.contains(h) && /^finalproject\s*$/i.test(h.textContent.trim()));
    if (oldH1) (oldH1.closest('.page-header') || oldH1).classList.add('research-old-heading');
    Array.from(main.querySelectorAll('p')).forEach(p => {
      if (!hero.contains(p) && !grid.contains(p) && /BST260 Final Project/i.test(p.textContent) && /Data Quality and Health Patterns/i.test(p.textContent)) p.classList.add('research-old-meta');
    });
    document.body.classList.add('research-home');
    main.classList.add('research-main');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',enhance); else enhance();
})();
