'use strict';
// Document entry always starts at the hero; sections are selected within the page.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const $ = (selector, root = document) => root.querySelector(selector);
const isolate = text => text.replace(/[A-Za-z][A-Za-z0-9 ×&.\-]*/g, value => '\u2066' + value.trimEnd() + '\u2069' + (value.endsWith(' ') ? ' ' : ''));
const escapeHTML = text => String(text).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let content, currentCategory, categoryObserver, lightboxImages = [], lightboxIndex = 0, returnFocus;
let navigationVersion = 0;
const writingLoads = new WeakMap();
const dialog = $('#lightbox');
// Keep stacked mobile navigation aligned when fonts or viewport size change.
const workNavigationObserver = new ResizeObserver(entries => {
  entries.forEach(({target}) => {
    document.documentElement.style.setProperty(`--${target.id}-height`, `${target.getBoundingClientRect().height}px`);
  });
});
['category-nav', 'project-nav'].forEach(id => workNavigationObserver.observe(document.getElementById(id)));
function imageMarkup(item, title, index) {
  const ratio = item.width / item.height;
  return `<figure class="art" style="--art-ratio:${ratio}"><button type="button" data-image="${escapeHTML(item.src)}" aria-label="הגדלת ${escapeHTML(isolate(title))}, תמונה ${index + 1}"><img src="${escapeHTML(item.src)}" width="${item.width}" height="${item.height}" alt="${escapeHTML(isolate(title))} · תמונה ${index + 1}" loading="lazy" decoding="async"></button></figure>`;
}
function mediaMarkup(item, project, index) {
  if (item.type === 'image') return imageMarkup(item, project.title, index);
  if (item.type === 'video') return `<figure class="art video-art"><video src="${escapeHTML(item.src)}" ${item.poster ? `poster="${escapeHTML(item.poster)}"` : ''} controls playsinline preload="none" aria-label="${escapeHTML(isolate(project.title))}, סרטון ${index + 1}"></video><figcaption>${escapeHTML(isolate(project.title))} · סרטון ${index + 1}</figcaption></figure>`;
  return `<div class="writing" data-text="${escapeHTML(item.src)}"><div class="writing-toolbar"><span>המחזה המלא</span><a href="${escapeHTML(item.src)}" download="הכאב שבשקט.txt">שמירת עותק לקריאה</a></div><pre>טוען את המחזה…</pre></div>`;
}
function galleryMarkup(project) {
  if (project.layout === 'masonry' || project.layout === 'comic') {
    return `<div class="gallery gallery--${project.layout}">${project.items.map((item, index) => mediaMarkup(item, project, index)).join('')}</div>`;
  }
  // Keep campaign order. Each image row shares a height without cropping,
  // and odd runs end in a complete row of three rather than an empty cell.
  let rows = [], images = [];
  function flushImages() {
    while (images.length) {
      const count = images.length % 2 === 1 && images.length >= 3 ? 3 : Math.min(2, images.length);
      const row = images.splice(0, count);
      rows.push(`<div class="image-row${count === 1 ? ' image-row--single' : ''}">${row.map(({item, index}) => mediaMarkup(item, project, index)).join('')}</div>`);
    }
  }
  project.items.forEach((item, index) => {
    if (item.type === 'image') images.push({item, index});
    else { flushImages(); rows.push(mediaMarkup(item, project, index)); }
  });
  flushImages();
  return `<div class="gallery gallery--balanced">${rows.join('')}</div>`;
}
function projectMarkup(project) {
  return `<article class="project" id="project-${project.id}" aria-labelledby="title-${project.id}"><div class="project-heading"><div>${project.context ? `<p class="project-context">${escapeHTML(isolate(project.context))}</p>` : ''}<h3 id="title-${project.id}">${escapeHTML(isolate(project.title))}</h3>${project.description ? `<p class="project-description">${escapeHTML(isolate(project.description))}</p>` : ''}</div><span class="project-quantity">${project.items.length} ${project.items.length === 1 ? 'יצירה' : 'יצירות'}</span></div>${project.intro ? `<div class="project-story"><p>${escapeHTML(isolate(project.intro))}</p><p class="project-contribution"><strong>מה עשיתי</strong> ${escapeHTML(isolate(project.contribution))}</p></div>` : ''}${galleryMarkup(project)}</article>`;
}
function selectCategory(id, scroll = false) {
  const category = content.categories.find(category => category.id === id) || content.categories[0];
  if (currentCategory === category.id) { if (scroll) $('#work').scrollIntoView(); return; }
  document.querySelectorAll('video').forEach(video => video.pause());
  categoryObserver?.disconnect();
  currentCategory = category.id;
  document.querySelectorAll('[data-category]').forEach(link => { if (link.dataset.category === category.id) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); });
  const selectedLink = $(`[data-category="${category.id}"]`);
  if (scroll) selectedLink.scrollIntoView({block:'nearest', inline:'center', behavior:'instant'});
  $('#category-heading').innerHTML = `<h2>${escapeHTML(isolate(category.title))}</h2><p>${escapeHTML(isolate(category.intro))}</p>`;
  $('#project-nav').innerHTML = '<span>תבחרו עבודה</span>' + category.projects.map(project => `<a href="#${category.id}/${project.id}">${escapeHTML(isolate(project.title))}</a>`).join('');
  $('#projects').innerHTML = category.projects.map(projectMarkup).join('');
  $('#projects').querySelectorAll('video').forEach(video => video.addEventListener('play', () => document.querySelectorAll('video').forEach(other => { if (other !== video) other.pause(); })));
  categoryObserver = new IntersectionObserver(entries => entries.forEach(entry => { if (!entry.isIntersecting) return; categoryObserver.unobserve(entry.target); loadWriting(entry.target); }), {rootMargin:'700px'});
  document.querySelectorAll('[data-text]').forEach(element => categoryObserver.observe(element));
  if (scroll) $('#work').scrollIntoView({behavior:'instant'});
}
function loadWriting(element) {
  if (!writingLoads.has(element)) {
    writingLoads.set(element, (async () => {
      try { const response = await fetch(element.dataset.text); if (!response.ok) throw new Error('Text load failed'); $('pre', element).textContent = isolate(await response.text()); }
      catch { $('pre', element).textContent = 'לא הצלחנו לטעון את הטקסט. אפשר לפתוח אותו דרך הקישור לשמירת עותק.'; }
    })());
  }
  return writingLoads.get(element);
}
async function route() {
  const version = ++navigationVersion;
  const [id, project] = (location.hash.slice(1) || 'home').split('/');
  if (content.categories.some(category => category.id === id)) { selectCategory(id, true); if (project) document.getElementById(`project-${project}`)?.scrollIntoView({behavior:'instant'}); return; }
  if (!['home', 'work', 'about', 'contact', 'main'].includes(id)) return;
  // Loading a long play above these sections changes their position. Finish
  // that layout change before calculating the destination, including on reload.
  if (id === 'about' || id === 'contact') {
    await Promise.all(Array.from(document.querySelectorAll('[data-text]'), loadWriting));
  }
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(resolve));
  if (version !== navigationVersion) return;
  const target = document.getElementById(id);
  if (target) window.scrollTo({top: id === 'home' || id === 'main' ? 0 : target.getBoundingClientRect().top + window.scrollY, behavior:'auto'});
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  if (content) route();
});
function showLightbox() {
  const image = lightboxImages[lightboxIndex];
  $('#full-image').src = image.src;
  $('#full-image').alt = image.alt;
  $('#image-count').textContent = `${lightboxIndex + 1} / ${lightboxImages.length}`;
  $('.previous', dialog).disabled = lightboxIndex === 0;
  $('.next', dialog).disabled = lightboxIndex === lightboxImages.length - 1;
}
$('#projects').addEventListener('click', event => {
  const button = event.target.closest('[data-image]');
  if (!button) return;
  returnFocus = button;
  const project = button.closest('.project');
  lightboxImages = Array.from(project.querySelectorAll('.art button img'));
  lightboxIndex = lightboxImages.indexOf($('img', button));
  $('#lightbox-title').textContent = $('h3', project).textContent;
  showLightbox(); dialog.showModal(); document.body.classList.add('modal-open');
});
$('.close', dialog).addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog || event.target.classList.contains('lightbox-content')) dialog.close(); });
dialog.addEventListener('close', () => { document.body.classList.remove('modal-open'); $('#full-image').removeAttribute('src'); returnFocus?.focus({preventScroll:true}); });
$('.previous', dialog).addEventListener('click', () => { lightboxIndex = Math.max(0, lightboxIndex - 1); showLightbox(); });
$('.next', dialog).addEventListener('click', () => { lightboxIndex = Math.min(lightboxImages.length - 1, lightboxIndex + 1); showLightbox(); });
dialog.addEventListener('keydown', event => { if (event.key === 'ArrowLeft') $('.next', dialog).click(); if (event.key === 'ArrowRight') $('.previous', dialog).click(); });
window.addEventListener('hashchange', () => { if (content) route(); });
async function init() {
  try {
    const responses = await Promise.all([fetch('content.json?v=category-titles-23'), fetch('project-notes.json')]);
    if (responses.some(response => !response.ok)) throw new Error('Content load failed');
    const [data, notes] = await Promise.all(responses.map(response => response.json()));
    content = data;
    content.categories.forEach(category => category.projects.forEach(project => Object.assign(project, notes[project.id] || {})));
    $('#category-nav').innerHTML = content.categories.map(category => `<a href="#${category.id}" data-category="${category.id}">${escapeHTML(isolate(category.title))}<span class="count">${category.projects.length}</span></a>`).join('');
    const selected = [
      ['copy', 'apropo', .55, 30, -9],
      ['design', 'golda-kawiaii-chaos', .75, -10, 7],
      ['copy', 'marvel-one-in-nine', .95, -42, -5],
      ['design', 'oreo-swatch', 1.2, -12, 5],
      ['characters', 'adobe-brand-character', 1.45, 38, -6],
      ['design', 'oreo', 1.75, 0, 4]
    ];
    $('#selected-wave').innerHTML = selected.map(([categoryId, projectId, size, lift, turn], index) => {
      const project = content.categories.find(category => category.id === categoryId).projects.find(project => project.id === projectId);
      // The square campaign cover keeps the complete mark legible in the wave.
      const item = projectId === 'marvel-one-in-nine'
        ? {src:'assets/f0d4a0bf020762be.webp', width:1254, height:1254}
        : project.items.find(item => item.type === 'image');
      return `<a class="wave-card" href="#${categoryId}/${projectId}" aria-label="פתיחת ${escapeHTML(isolate(project.title))}" style="--size:${size};--lift:${lift}px;--turn:${turn}deg;--delay:${index * -.8}s"><figure><img src="${escapeHTML(item.src)}" alt="${escapeHTML(isolate(project.title))}" width="${item.width}" height="${item.height}" ${index === selected.length - 1 ? 'fetchpriority="high"' : ''} decoding="async"><figcaption>${escapeHTML(isolate(project.title))}</figcaption></figure></a>`;
    }).join('');
    $('#portrait').src = content.portrait;
    selectCategory('copy');
    // Do not restore a section from a previous visit or a bookmarked fragment.
    window.scrollTo({top:0, behavior:'auto'});
    $('#year').textContent = new Date().getFullYear();
  } catch (error) { $('#projects').innerHTML = '<p class="error-message">העבודות לא נטענו. כדאי לרענן את העמוד. אפשר גם ליצור איתי קשר במייל.</p>'; console.error(error); }
}
init();
