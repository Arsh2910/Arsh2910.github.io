(() => {
  const page = document.querySelector(".page");
  const launch = document.querySelector(".sticker-editor-launch");
  const panel = document.querySelector(".sticker-editor");
  const search = panel.querySelector(".sticker-search");
  const instructions = panel.querySelector(".sticker-instructions");
  const catalogGrid = panel.querySelector(".sticker-catalog");
  const catalogStatus = panel.querySelector(".sticker-catalog-status");
  const draftStatus = panel.querySelector(".sticker-draft-status");
  const controls = panel.querySelector(".sticker-controls");
  const sizeInput = panel.querySelector(".sticker-size");
  const rotationInput = panel.querySelector(".sticker-rotation");
  const save = panel.querySelector(".sticker-save");
  const areas = new Map([
    ["page", page],
    ["header", page.querySelector("header")],
    ...Array.from(page.querySelectorAll("main .paper-note[id], main [data-sticker-area]"), card => [
      card.dataset.stickerArea ?? card.id, card,
    ]),
    ["footer", page.querySelector("footer")],
  ]);
  const canEdit = location.protocol === "file:"
    || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
    || new URLSearchParams(location.search).has("edit-stickers");
  const storageKey = `portfolio-stickers:${location.pathname}`;
  const entries = new Map();
  const catalog = new Map();
  const compactScreen = matchMedia("(max-width: 1440px)");
  const phoneScreen = matchMedia("(max-width: 700px)");
  let catalogLoading = false;
  let editing = false;
  let selected = null;
  let drag = null;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function readPosition(value) {
    if (!value || !areas.has(value.area)) return null;
    const { area, x, y, top, size, rotation } = value;
    if (![x, size, rotation].every(Number.isFinite)) return null;
    if (!Number.isFinite(top) && !Number.isFinite(y)) return null;
    return {
      area, x: clamp(x, 0, 1),
      ...(Number.isFinite(top) ? { top: Math.max(top, 0) } : { y: clamp(y, 0, 1) }),
      size: clamp(size, 32, 280), rotation: clamp(rotation, -180, 180),
    };
  }

  function readLayout(value) {
    if (!Array.isArray(value)) return [];
    const layout = [];
    for (const item of value) {
      const position = readPosition(item);
      if (!position || typeof item.sticker !== "string" || !/^[a-z0-9-]+$/.test(item.sticker)) continue;
      const entry = { sticker: item.sticker, ...position };
      for (const mode of ["compact", "phone"]) {
        const variant = readPosition(item[mode]);
        if (variant) entry[mode] = variant;
      }
      layout.push(entry);
    }
    return layout;
  }

  const published = readLayout(window.portfolioStickerLayout);
  const baseline = JSON.stringify(published);
  const desktopLayout = published.map(({ compact, phone, ...desktop }) => desktop);
  let placements = published;
  if (canEdit) {
    try {
      const draft = JSON.parse(localStorage.getItem(storageKey));
      if (draft?.baseline === baseline) {
        placements = readLayout(draft.placements);
      } else if (draft?.baseline === JSON.stringify(desktopLayout)) {
        // Carry the new responsive defaults into existing desktop-only drafts.
        const defaults = new Map(desktopLayout.map((item, index) => [JSON.stringify(item), published[index]]));
        placements = readLayout(draft.placements).map(item => defaults.get(JSON.stringify(item)) ?? item);
      }
    } catch {
      // File previews can have browser storage disabled.
    }
  }

  const layers = new Map();
  for (const [name, area] of areas) {
    const layer = document.createElement("div");
    layer.className = "sticker-layer";
    area.append(layer);
    layers.set(name, layer);
  }
  const pageLayer = layers.get("page");

  function artwork(id, size = 256, loading = "eager") {
    const image = new Image(size, size);
    image.alt = "";
    image.decoding = "async";
    image.draggable = false;
    image.loading = loading;
    image.src = `assets/stickers/${id}.svg`;
    return image;
  }

  function nameOf(id) {
    return catalog.get(id)?.name ?? id.replaceAll("-", " ");
  }

  function layoutMode() {
    return phoneScreen.matches ? "phone" : compactScreen.matches ? "compact" : "desktop";
  }

  function editPosition(item) {
    const mode = layoutMode();
    if (mode === "desktop") return item;
    return item[mode] ??= readPosition(item);
  }

  function position(item) {
    const target = entries.get(item);
    const mode = layoutMode();
    const placement = item[mode] ?? item;
    const layer = layers.get(placement.area);
    if (target.parentElement !== layer) layer.append(target);
    target.style.left = `${placement.x * 100}%`;
    target.style.top = placement.top === undefined ? `${placement.y * 100}%` : `${placement.top}px`;
    target.style.setProperty("--sticker-size", `${placement.size}px`);
    const referenceWidth = mode === "phone" && item.phone ? 360 : mode === "compact" && item.compact ? 850 : 1560;
    target.style.setProperty("--sticker-fluid-size", `calc(100vw * ${placement.size / referenceWidth})`);
    target.style.setProperty("--sticker-rotation", `${placement.rotation}deg`);
  }

  function render() {
    if (drag && page.hasPointerCapture(drag.pointerId)) page.releasePointerCapture(drag.pointerId);
    drag = null;
    if (instructions) instructions.textContent = `Editing the ${layoutMode()} layout. Pick a sticker, then drag it into place.`;
    for (const layer of layers.values()) {
      layer.setAttribute("aria-hidden", String(!editing));
      layer.replaceChildren();
    }
    entries.clear();
    for (const item of placements) {
      const element = document.createElement(editing ? "button" : "span");
      element.className = "portfolio-sticker";
      if (editing) {
        element.type = "button";
        element.setAttribute("aria-label", `Select ${nameOf(item.sticker)} sticker`);
        element.addEventListener("click", () => select(item));
        element.addEventListener("pointerdown", event => startDrag(event, item));
        element.addEventListener("keydown", event => moveWithKeyboard(event, item));
      }
      element.append(artwork(item.sticker));
      entries.set(item, element);
      position(item);
    }
    select(selected);
  }

  compactScreen.addEventListener("change", render);
  phoneScreen.addEventListener("change", render);

  function spot(x, y) {
    const bounds = pageLayer.getBoundingClientRect();
    const pageX = clamp(x, bounds.left, bounds.right);
    const pageY = clamp(y, bounds.top, bounds.bottom);
    let area = "page";
    let anchor = bounds;
    for (const [name, element] of areas) {
      if (name === "page") continue;
      const card = element.getBoundingClientRect();
      if (pageX < card.left || pageX > card.right || pageY < card.top || pageY > card.bottom) continue;
      area = name;
      anchor = layers.get(name).getBoundingClientRect();
      break;
    }
    return {
      area,
      x: clamp((pageX - anchor.left) / anchor.width, 0, 1),
      y: clamp((pageY - anchor.top) / anchor.height, 0, 1),
    };
  }

  function select(item) {
    selected = item;
    if (!editing) return;
    for (const [entry, element] of entries) {
      element.setAttribute("aria-pressed", String(entry === item));
    }
    controls.disabled = !item;
    controls.querySelector("legend").textContent = item ? nameOf(item.sticker) : "Select a sticker on the page";
    if (!item) return;
    const placement = item[layoutMode()] ?? item;
    sizeInput.value = placement.size;
    rotationInput.value = placement.rotation;
    showDimensions();
  }

  function showDimensions() {
    controls.querySelector(".sticker-size-value").value = `${sizeInput.value}px`;
    controls.querySelector(".sticker-rotation-value").value = `${rotationInput.value}°`;
  }

  function remember() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ baseline, placements }));
      draftStatus.textContent = "Draft saved in this browser.";
    } catch {
      draftStatus.textContent = "Browser storage is unavailable. Save a layout file to keep your changes.";
    }
  }

  function add(sticker) {
    const bounds = pageLayer.getBoundingClientRect();
    const picker = panel.getBoundingClientRect();
    const left = Math.max(0, bounds.left);
    const pickerBesidePage = !phoneScreen.matches;
    const right = Math.min(bounds.right, pickerBesidePage ? picker.left : innerWidth);
    const height = pickerBesidePage ? innerHeight : picker.top;
    const item = { sticker, ...spot((left + right) / 2, height * 0.46), size: 112, rotation: 0 };
    const mode = layoutMode();
    if (mode !== "desktop") editPosition(item).size = mode === "phone" ? 56 : 88;
    placements = [...placements, item];
    selected = item;
    render();
    entries.get(item).focus({ preventScroll: true });
    remember();
  }

  function startDrag(event, item) {
    if (drag || event.button !== 0 || !event.isPrimary) return;
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    drag = {
      item, pointerId: event.pointerId,
      startX: event.clientX, startY: event.clientY,
      offsetX: event.clientX - (rect.left + rect.width / 2),
      offsetY: event.clientY - (rect.top + rect.height / 2),
      moved: false,
    };
    select(item);
    page.setPointerCapture(event.pointerId);
  }

  page.addEventListener("pointermove", event => {
    if (drag?.pointerId !== event.pointerId) return;
    const { item, startX, startY, offsetX, offsetY } = drag;
    const target = entries.get(item);
    if (!drag.moved) {
      if (Math.hypot(event.clientX - startX, event.clientY - startY) < 3) return;
      // Keep the sticker under the pointer as it crosses between moving cards.
      pageLayer.append(target);
      drag.moved = true;
    }
    const bounds = pageLayer.getBoundingClientRect();
    target.style.left = `${clamp(event.clientX - offsetX - bounds.left, 0, bounds.width)}px`;
    target.style.top = `${clamp(event.clientY - offsetY - bounds.top, 0, bounds.height)}px`;
  });

  function finishDrag(event) {
    if (drag?.pointerId !== event.pointerId) return;
    const { item, moved, offsetX, offsetY } = drag;
    drag = null;
    if (!moved) return;
    if (event.type === "pointerup") {
      moveSticker(item, event.clientX - offsetX, event.clientY - offsetY);
      remember();
    }
    position(item);
    entries.get(item).focus({ preventScroll: true });
  }

  page.addEventListener("pointerup", finishDrag);
  page.addEventListener("pointercancel", finishDrag);
  page.addEventListener("lostpointercapture", finishDrag);

  function moveSticker(item, x, y) {
    const placement = editPosition(item);
    delete placement.top;
    Object.assign(placement, spot(x, y));
  }

  function moveWithKeyboard(event, item) {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    select(item);
    const rect = event.currentTarget.getBoundingClientRect();
    const step = event.shiftKey ? 15 : 3;
    const x = rect.left + rect.width / 2 + direction[0] * step;
    const y = rect.top + rect.height / 2 + direction[1] * step;
    moveSticker(item, x, y);
    position(item);
    event.currentTarget.focus({ preventScroll: true });
    remember();
  }

  function showCatalog() {
    const words = search.value.toLowerCase().trim().split(/\s+/);
    const matches = Array.from(catalog.values()).filter(sticker => words.every(word => sticker.search.includes(word)));
    catalogStatus.textContent = matches.length ? "" : "No matching stickers.";
    catalogStatus.hidden = matches.length > 0;
    const buttons = matches.map(sticker => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.sticker = sticker.id;
      button.append(artwork(sticker.id, 54, "lazy"), sticker.name);
      return button;
    });
    catalogGrid.replaceChildren(...buttons);
    catalogGrid.scrollTop = 0;
  }

  function loadCatalog() {
    if (catalog.size || catalogLoading) return;
    catalogLoading = true;
    catalogStatus.hidden = false;
    catalogStatus.textContent = "Loading Trazo stickers…";
    const script = document.createElement("script");
    script.src = "assets/stickers/catalog.js";
    script.onload = () => {
      for (const [id, name, search] of window.portfolioStickerCatalog) catalog.set(id, { id, name, search });
      catalogLoading = false;
      showCatalog();
      for (const [item, element] of entries) {
        if (editing) element.setAttribute("aria-label", `Select ${nameOf(item.sticker)} sticker`);
      }
      select(selected);
    };
    script.onerror = () => {
      catalogLoading = false;
      catalogStatus.textContent = "Could not load the Trazo catalog. Close the editor and reopen it to retry.";
      script.remove();
    };
    document.head.append(script);
  }

  function openEditor() {
    editing = true;
    launch.hidden = true;
    panel.hidden = false;
    render();
    loadCatalog();
    const pickerHidden = panel.querySelector(".sticker-editor-body").hidden;
    const focusTarget = pickerHidden ? panel.querySelector(".sticker-minimize") : search;
    focusTarget.focus({ preventScroll: true });
  }

  function closeEditor() {
    editing = false;
    selected = null;
    panel.hidden = true;
    launch.hidden = false;
    render();
    launch.focus({ preventScroll: true });
  }

  async function saveFile() {
    const filename = "stickers-layout.js";
    const source = `window.portfolioStickerLayout = ${JSON.stringify(placements, null, 2)};\n`;
    if (typeof window.showSaveFilePicker === "function") {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [{ description: "Portfolio sticker layout", accept: { "text/javascript": [".js"] } }],
        });
        const file = await handle.createWritable();
        await file.write(source);
        await file.close();
        draftStatus.textContent = `Saved ${handle.name}.`;
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    const download = document.createElement("a");
    download.href = url;
    download.download = filename;
    download.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    draftStatus.textContent = `Replace ${filename} in the portfolio folder with the downloaded file.`;
  }

  if (canEdit) {
    launch.hidden = false;
    launch.addEventListener("click", openEditor);
    panel.querySelector(".sticker-editor-close").addEventListener("click", closeEditor);
    panel.querySelector(".sticker-minimize").addEventListener("click", event => {
      const body = panel.querySelector(".sticker-editor-body");
      body.hidden = !body.hidden;
      event.currentTarget.setAttribute("aria-expanded", String(!body.hidden));
      event.currentTarget.textContent = body.hidden ? "Show picker" : "Minimize";
    });
    search.addEventListener("input", () => { if (catalog.size) showCatalog(); });
    catalogGrid.addEventListener("click", event => {
      const button = event.target.closest("button[data-sticker]");
      if (button) add(button.dataset.sticker);
    });
    controls.addEventListener("input", () => {
      if (!selected) return;
      const placement = editPosition(selected);
      placement.size = sizeInput.valueAsNumber;
      placement.rotation = rotationInput.valueAsNumber;
      showDimensions();
      position(selected);
    });
    controls.addEventListener("change", remember);
    panel.querySelector(".sticker-remove").addEventListener("click", () => {
      placements = placements.filter(item => item !== selected);
      selected = null;
      render();
      search.focus({ preventScroll: true });
      remember();
    });
    save.addEventListener("click", async () => {
      save.disabled = true;
      try {
        await saveFile();
      } finally {
        save.disabled = false;
      }
    });
  }
  render();
})();
