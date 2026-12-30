(() => {
  const form = document.getElementById("protocol");
  const button = document.getElementById("pdf-button");
  const clearButton = document.getElementById("clear-button");
  const saveButton = document.getElementById("save-button");
  const importButton = document.getElementById("import-button");
  const importInput = document.getElementById("import-input");
  const actionButtons = [clearButton, importButton, saveButton, button];
  const statusEl = document.getElementById("pdf-status");
  const imageInput = document.getElementById("image-input");
  const imageList = document.getElementById("image-list");
  const images = [];
  const coverInput = document.getElementById("cover-input");
  const coverPreview = document.getElementById("cover-preview");
  const coverImage = document.getElementById("cover-image");
  const coverClear = document.getElementById("cover-clear");
  let cover = null;
  const customerLogoInput = document.getElementById("customer-logo-input");
  const customerLogoPreview = document.getElementById("customer-logo-preview");
  const customerLogoImage = document.getElementById("customer-logo-image");
  const customerLogoClear = document.getElementById("customer-logo-clear");
  let customerLogo = null;
  const attachmentInput = document.getElementById("pdf-attachment-input");
  const attachmentList = document.getElementById("pdf-attachment-list");
  const attachments = [];
  const signaturePad = document.getElementById("signature-pad");
  const signatureClear = document.getElementById("signature-clear");
  const signatureCtx = signaturePad.getContext("2d");
  let signatureDrawn = false;
  let signatureDrawing = false;

  function helsinkiDate() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Helsinki",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).formatToParts(new Date());
    const value = (type) => parts.find((part) => part.type === type).value;
    return `${value("day")}.${value("month")}.${value("year")}`;
  }

  const BASIC_INFO_KEY = "tarkastuspoytakirja.perustiedot";
  const BASIC_INFO_FIELDS = [
    "tyonumero",
    "kohteen_nimi",
    "kohteen_osoite",
    "rakentajan_nimi",
    "rakentajan_osoite",
    "sahkotoiden_johtaja",
    "puhelinnumero",
    "sahkoposti",
  ];

  function isBasicInfoField(el) {
    return Boolean(el && BASIC_INFO_FIELDS.includes(el.name));
  }

  function readBasicInfo() {
    try {
      const raw = localStorage.getItem(BASIC_INFO_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function saveBasicInfo() {
    const data = {};
    BASIC_INFO_FIELDS.forEach((name) => {
      const el = form.elements[name];
      data[name] = el ? el.value : "";
    });
    try {
      localStorage.setItem(BASIC_INFO_KEY, JSON.stringify(data));
    } catch (error) {
      /* Private mode can block storage; the form still works for this visit. */
    }
  }

  function restoreBasicInfo() {
    const data = readBasicInfo();
    if (!data || typeof data !== "object") return false;
    BASIC_INFO_FIELDS.forEach((name) => {
      const el = form.elements[name];
      if (el && Object.prototype.hasOwnProperty.call(data, name)) {
        el.value = data[name] == null ? "" : String(data[name]);
      }
    });
    return true;
  }

  function prefillKnownFields(options) {
    const skipCompany = Boolean(options && options.skipCompany);
    const today = helsinkiDate();
    form.querySelectorAll("[data-prefill='date']").forEach((input) => {
      if (!input.value) input.value = today;
    });
    if (skipCompany) return;
    form.querySelectorAll("[data-prefill='company']").forEach((input) => {
      if (!input.value) input.value = "Top Service Sähköpalvelu";
    });
  }

  let signaturePadSize = null;
  /* Right edge of the ink in CSS pixels. */
  let signatureInkWidth = 0;

  /* Draws at the original size, or smaller only if the ink would not fit, so
     rotating the phone or changing device never distorts the signature. */
  function drawSignature(source, width, height, inkWidth) {
    const scale = Math.min(signaturePad.clientWidth / inkWidth, signaturePad.clientHeight / height, 1);
    signatureCtx.drawImage(source, 0, 0, width * scale, height * scale);
    signatureInkWidth = inkWidth * scale;
  }

  function resizeSignaturePad() {
    const width = signaturePad.clientWidth || 640;
    const height = signaturePad.clientHeight || 180;
    const previousSize = signaturePadSize;
    /* Phones fire resize whenever the address bar hides or shows. */
    if (previousSize && previousSize.width === width && previousSize.height === height) return;
    let previous = null;
    if (signatureDrawn) {
      previous = document.createElement("canvas");
      previous.width = signaturePad.width;
      previous.height = signaturePad.height;
      previous.getContext("2d").drawImage(signaturePad, 0, 0);
    }
    const ratio = Math.max(window.devicePixelRatio || 1, 2);
    signaturePad.width = Math.round(width * ratio);
    signaturePad.height = Math.round(height * ratio);
    signaturePadSize = { width, height };
    signatureCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    signatureCtx.lineWidth = 2;
    signatureCtx.lineCap = "round";
    signatureCtx.lineJoin = "round";
    signatureCtx.strokeStyle = "#1b2430";
    if (previous) drawSignature(previous, previousSize.width, previousSize.height, signatureInkWidth);
  }

  function signaturePoint(event) {
    const rect = signaturePad.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function trackSignatureInk(point) {
    signatureInkWidth = Math.min(signaturePad.clientWidth, Math.max(signatureInkWidth, point.x + signatureCtx.lineWidth));
  }

  signaturePad.addEventListener("pointerdown", (event) => {
    signaturePad.setPointerCapture(event.pointerId);
    signatureDrawing = true;
    const point = signaturePoint(event);
    trackSignatureInk(point);
    signatureCtx.beginPath();
    signatureCtx.moveTo(point.x, point.y);
  });
  signaturePad.addEventListener("pointermove", (event) => {
    if (!signatureDrawing) return;
    const point = signaturePoint(event);
    trackSignatureInk(point);
    signatureCtx.lineTo(point.x, point.y);
    signatureCtx.stroke();
    signatureDrawn = true;
  });
  function endSignature() {
    signatureDrawing = false;
  }
  signaturePad.addEventListener("pointerup", endSignature);
  signaturePad.addEventListener("pointercancel", endSignature);
  function clearSignature() {
    signatureCtx.clearRect(0, 0, signaturePad.width, signaturePad.height);
    signatureDrawn = false;
    signatureDrawing = false;
    signatureInkWidth = 0;
  }

  signatureClear.addEventListener("click", clearSignature);
  window.addEventListener("resize", resizeSignaturePad);
  resizeSignaturePad();
  const restoredBasicInfo = restoreBasicInfo();
  prefillKnownFields({ skipCompany: restoredBasicInfo });
  saveBasicInfo();
  BASIC_INFO_FIELDS.forEach((name) => {
    const el = form.elements[name];
    if (!el) return;
    el.addEventListener("input", saveBasicInfo);
    el.addEventListener("change", saveBasicInfo);
  });

  let statusTimer = 0;

  function setStatus(message, isError, options) {
    clearTimeout(statusTimer);
    if (message && options && options.temporary) statusTimer = setTimeout(() => setStatus("", false), 8000);
    statusEl.hidden = !message;
    statusEl.textContent = message || "";
    statusEl.classList.toggle("error", Boolean(isError));
  }

  function renderImages() {
    imageList.innerHTML = "";
    images.forEach((image, index) => {
      const item = document.createElement("li");
      const img = document.createElement("img");
      img.src = image.dataUrl;
      img.alt = image.name || image.fileName;
      const nameField = document.createElement("label");
      nameField.className = "field";
      const nameLabel = document.createElement("span");
      nameLabel.textContent = "Nimi";
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.value = image.name;
      nameInput.setAttribute("aria-label", "Kuvan nimi");
      nameInput.addEventListener("input", () => {
        image.name = nameInput.value;
        img.alt = image.name.trim() || image.fileName;
      });
      nameField.append(nameLabel, nameInput);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Poista";
      remove.addEventListener("click", () => {
        images.splice(index, 1);
        renderImages();
      });
      item.append(img, nameField, remove);
      imageList.append(item);
    });
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  imageInput.addEventListener("change", async () => {
    const files = Array.from(imageInput.files || []);
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await readFile(file);
      images.push({ fileName: file.name, name: "", dataUrl });
    }
    imageInput.value = "";
    renderImages();
  });

  function renderCover() {
    const hasCover = Boolean(cover);
    coverPreview.hidden = !hasCover;
    coverImage.src = hasCover ? cover.dataUrl : "";
    coverImage.alt = hasCover ? (cover.fileName || "Kansikuva") : "Kansikuva";
  }

  coverInput.addEventListener("change", async () => {
    const file = (coverInput.files || [])[0];
    coverInput.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("Kansikuvaksi voi lisätä vain kuvan.", true);
      return;
    }
    try {
      cover = { fileName: file.name, dataUrl: await readFile(file) };
      renderCover();
      setStatus("", false);
    } catch (error) {
      console.error(error);
      cover = null;
      renderCover();
      setStatus("Kansikuvaa ei voitu lukea.", true);
    }
  });

  coverClear.addEventListener("click", () => {
    cover = null;
    renderCover();
  });

  function renderCustomerLogo() {
    const hasLogo = Boolean(customerLogo);
    customerLogoPreview.hidden = !hasLogo;
    customerLogoImage.src = hasLogo ? customerLogo.dataUrl : "";
    customerLogoImage.alt = hasLogo ? (customerLogo.fileName || "Asiakkaan logo") : "Asiakkaan logo";
  }

  customerLogoInput.addEventListener("change", async () => {
    const file = (customerLogoInput.files || [])[0];
    customerLogoInput.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("Asiakkaan logoksi voi lisätä vain kuvan.", true);
      return;
    }
    try {
      customerLogo = { fileName: file.name, dataUrl: await readFile(file) };
      renderCustomerLogo();
      setStatus("", false);
    } catch (error) {
      console.error(error);
      customerLogo = null;
      renderCustomerLogo();
      setStatus("Asiakkaan logoa ei voitu lukea.", true);
    }
  });

  customerLogoClear.addEventListener("click", () => {
    customerLogo = null;
    renderCustomerLogo();
  });

  function renderAttachments() {
    attachmentList.innerHTML = "";
    attachments.forEach((attachment, index) => {
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = attachment.fileName;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Poista";
      remove.setAttribute("aria-label", `Poista liite ${attachment.fileName}`);
      remove.addEventListener("click", () => {
        attachments.splice(index, 1);
        renderAttachments();
      });
      item.append(name, remove);
      attachmentList.append(item);
    });
  }

  function readAttachment(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(file);
    });
  }

  attachmentInput.addEventListener("change", async () => {
    const files = Array.from(attachmentInput.files || []);
    attachmentInput.value = "";
    if (!files.length) return;
    let rejected = false;
    let failed = false;
    for (const file of files) {
      const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
      if (!isPdf) {
        rejected = true;
        continue;
      }
      try {
        attachments.push({ fileName: file.name, bytes: await readAttachment(file) });
      } catch (error) {
        console.error(error);
        failed = true;
      }
    }
    renderAttachments();
    if (failed) setStatus("PDF-liitettä ei voitu lukea.", true);
    else if (rejected) setStatus("Liitteeksi voi lisätä vain PDF-tiedoston.", true);
    else setStatus("", false);
  });

  function fieldValue(el) {
    if (el.type === "checkbox") return el.checked ? "kyllä" : "";
    return (el.value || "").trim();
  }

  function namedValue(name) {
    const el = form.elements[name];
    return el ? fieldValue(el) : "";
  }

  function fieldLabel(el) {
    if (el.getAttribute("aria-label")) return el.getAttribute("aria-label");
    const field = el.closest(".field");
    const check = el.closest(".check");
    const span = (field || check) && (field || check).querySelector("span");
    if (span && span.textContent.trim()) return span.textContent.trim();
    return "";
  }

  const PDF_LABELS = {
    tyyppi_mika: "Muu, mikä?",
  };

  function cleanLabel(label) {
    return String(label || "").replace(/\s+/g, " ").trim().replace(/:+$/, "");
  }

  function labelOf(name) {
    const el = form.elements[name];
    return el ? cleanLabel(fieldLabel(el)) : "";
  }

  function textBlock(text, indent) {
    return { type: "text", text, indent: indent || 0 };
  }

  function headingBlock(text, indent) {
    return { type: "heading", text: cleanLabel(text), indent: indent || 0 };
  }

  function checkBlock(text, indent, options) {
    const opts = options || {};
    return {
      type: "check",
      text,
      indent: indent || 0,
      checked: opts.checked !== false,
      bold: Boolean(opts.bold),
    };
  }

  function choiceBlock(boxes) {
    return {
      type: "choice",
      items: boxes.map((box) => ({ text: cleanLabel(fieldLabel(box)), checked: box.checked })),
    };
  }

  function fieldBlock(label, value, indent) {
    return { type: "field", label: cleanLabel(label), value, indent: indent || 0 };
  }

  function filledTable(headers, rows, options) {
    const kept = rows.filter((row) => row.some((cell) => cell));
    if (!kept.length) return null;
    return { type: "table", headers, rows: kept, ...(options || {}) };
  }

  function pushCheck(blocks, name, indent) {
    if (namedValue(name)) blocks.push(checkBlock(labelOf(name), indent));
  }

  function pushField(blocks, name, indent) {
    const value = namedValue(name);
    if (value) blocks.push(fieldBlock(labelOf(name), value, indent));
  }

  /* Fields that share a label inside one grid (e.g. three "Liite" boxes) get the
     preceding field's label as a prefix so each value says what it belongs to. */
  function disambiguatedLabel(node, label) {
    const grid = node.closest(".grid");
    if (!grid || !label) return label;
    const fields = Array.from(grid.querySelectorAll("input, textarea"));
    const labels = fields.map((field) => cleanLabel(fieldLabel(field)));
    if (labels.filter((other) => other === label).length < 2) return label;
    for (let i = fields.indexOf(node) - 1; i >= 0; i -= 1) {
      if (labels[i] && labels[i] !== label) return `${labels[i]} – ${label}`;
    }
    return label;
  }

  function collectGeneric(section) {
    const blocks = [];
    const sectionTitle = cleanLabel(section.getAttribute("data-section"));
    let item = null;
    let heading = null;

    const push = (block) => {
      if (item && !item.printed) {
        blocks.push(headingBlock(item.text));
        item.printed = true;
      }
      if (heading && !heading.printed) {
        blocks.push(headingBlock(heading.text, item ? 1 : 0));
        heading.printed = true;
      }
      block.indent = item || heading ? 1 : 0;
      blocks.push(block);
    };

    const walk = (node) => {
      if (node.nodeType !== 1) return;
      if (node.matches(".item")) {
        const title = node.querySelector(".item-title");
        item = { text: title ? title.textContent.replace(/\s+/g, " ").trim() : "", printed: false };
        heading = null;
        Array.from(node.children).forEach(walk);
        item = null;
        heading = null;
        return;
      }
      if (node.matches(".item-head .checks")) {
        const filled = Array.from(node.closest(".item").querySelectorAll("input, textarea")).some(fieldValue);
        if (filled) push(choiceBlock(Array.from(node.querySelectorAll("input"))));
        return;
      }
      if (node.matches("h3")) {
        heading = { text: node.textContent.trim(), printed: false };
        return;
      }
      if (node.matches("p:not(.hint):not(.item-title)") && node.nextElementSibling && node.nextElementSibling.matches(".checks")) {
        heading = { text: node.textContent.trim(), printed: false };
        return;
      }
      if (node.matches("input, textarea")) {
        if (node.type === "file" || node.type === "button") return;
        const value = fieldValue(node);
        if (!value) return;
        if (node.type === "checkbox") {
          push(checkBlock(cleanLabel(fieldLabel(node)) || "Valittu"));
          return;
        }
        const label = disambiguatedLabel(node, cleanLabel(PDF_LABELS[node.name] || fieldLabel(node)));
        if (!label || label === sectionTitle) push(textBlock(value));
        else push(fieldBlock(label, value));
        return;
      }
      Array.from(node.children).forEach(walk);
    };
    walk(section);
    return blocks;
  }

  function collectContinuity() {
    const blocks = [];
    pushCheck(blocks, "jatkuvuus_todettu");
    const table = filledTable(
      ["Suurin resistanssi", "Ω, ryhmässä / kohde"],
      [[namedValue("jatkuvuus_resistanssi"), namedValue("jatkuvuus_ryhma")]]
    );
    if (table) blocks.push(table);
    pushCheck(blocks, "jatkuvuus_vaatimukset");
    pushField(blocks, "jatkuvuus_liitteet");
    return blocks;
  }

  function insulationRows(prefix) {
    const rows = [];
    for (let i = 1; i <= 10; i += 1) {
      rows.push([
        namedValue(`${prefix}_${i}_kohde`),
        namedValue(`${prefix}_${i}_ryhma`),
        namedValue(`${prefix}_${i}_re`),
        namedValue(`${prefix}_${i}_huom`),
      ]);
    }
    return rows;
  }

  function collectInsulation() {
    const blocks = [];
    const table = filledTable(
      ["Kohde", "Ryhmä nro", "Re/MΩ", "Huom"],
      [...insulationRows("eristys_a"), ...insulationRows("eristys_b")],
      { widths: [2.2, 1, 1, 2] }
    );
    if (table) blocks.push(table);
    pushCheck(blocks, "eristys_vaatimukset");
    pushField(blocks, "eristys_erikois");
    pushField(blocks, "eristys_liitteet");
    return blocks;
  }

  function rcdRows(prefix) {
    const rows = [];
    for (let i = 1; i <= 3; i += 1) {
      rows.push([
        namedValue(`${prefix}_${i}_tyyppi`),
        namedValue(`${prefix}_${i}_ryhma`),
        namedValue(`${prefix}_${i}_t`),
        namedValue(`${prefix}_${i}_idn`),
        namedValue(`${prefix}_${i}_painike`),
      ]);
    }
    return rows;
  }

  function collectDisconnection() {
    const blocks = [];
    const supplyData = [
      [namedValue("syotto_keskus_sarake"), namedValue("syotto_keskus_ik"), namedValue("syotto_keskus_zk"), namedValue("syotto_keskus_suojalaite"), namedValue("syotto_keskus_in")],
      [namedValue("syotto_p04_sarake"), namedValue("syotto_p04_ik"), namedValue("syotto_p04_zk"), namedValue("syotto_p04_suojalaite"), namedValue("syotto_p04_in")],
      [namedValue("syotto_p50_sarake"), namedValue("syotto_p50_ik"), namedValue("syotto_p50_zk"), namedValue("syotto_p50_suojalaite"), namedValue("syotto_p50_in")],
    ];
    if (supplyData.some((row) => row.some((cell) => cell))) {
      blocks.push({
        type: "table",
        headers: ["", "", "Ik/A", "Zk/Ω", "Suojalaite", "In/A (suojalaitteet)"],
        rows: [
          ["Keskus", ...supplyData[0]],
          ["Epäedullisin piste (0,4 s)", ...supplyData[1]],
          ["Epäedullisin piste (5,0 s)", ...supplyData[2]],
        ],
        widths: [2.4, 1, 1, 1, 1.3, 1.6],
        rowHeaders: true,
      });
    }
    pushCheck(blocks, "syotto_mitattu");
    pushCheck(blocks, "syotto_laskettu");
    pushCheck(blocks, "syotto_vaatimukset");
    pushField(blocks, "syotto_liitteet");

    const rcd = filledTable(
      ["Tyyppi ja käyttötarkoitus", "Ryhmä nro", "t/ms", "IΔn", "Painiketestaus"],
      [...rcdRows("vika_a"), ...rcdRows("vika_b")],
      { widths: [2.2, 1, 0.9, 0.9, 1.3] }
    );
    if (rcd || namedValue("vika_vaatimukset") || namedValue("vika_liitteet")) {
      blocks.push(headingBlock("Vikavirtasuojat"));
    }
    if (rcd) blocks.push(rcd);
    pushCheck(blocks, "vika_vaatimukset");
    pushField(blocks, "vika_liitteet");
    return blocks;
  }

  /* Accepts "2022", "22", "/2022" and "SFS 600/2022"; returns "" for anything else. */
  function standardYear(value) {
    const match = /^(?:(?:SFS\s*)?600)?\s*[/:]?\s*((?:19|20)\d{2}|\d{2})$/i.exec(String(value).trim());
    if (!match) return "";
    return match[1].length === 2 ? `20${match[1]}` : match[1];
  }

  /* Before version 2 section 10 had two free-text fields. The first year found
     becomes the year field; anything else moves to "muuta, mitä?". */
  function migrateFields(fields) {
    if (Object.prototype.hasOwnProperty.call(fields, "standardi_vuosi")) return fields;
    const others = [];
    let year = "";
    [fields.standardi_1, fields.standardi_2].forEach((raw) => {
      const value = String(raw == null ? "" : raw).trim();
      if (!value) return;
      const found = standardYear(value);
      if (found && !year) year = found;
      else if (!found) others.push(value);
      else if (found !== year) others.push(`SFS 600/${found}`);
    });
    return {
      ...fields,
      standardi_vuosi: year,
      standardi_muuta: [fields.standardi_muuta, ...others].filter(Boolean).join("\n"),
    };
  }

  function collectStandards() {
    const blocks = [];
    const typedYear = namedValue("standardi_vuosi");
    const year = standardYear(typedYear) || typedYear;
    const extra = namedValue("standardi_muuta");
    if (year || extra || namedValue("standardi_todettu")) {
      blocks.push(textBlock(`Toteutuksessa on käytetty standardikäsikirjaa SFS 600${year ? `/${year}` : ""}`));
    }
    if (extra) blocks.push(fieldBlock("muuta, mitä?", extra));
    pushCheck(blocks, "standardi_todettu");
    return blocks;
  }

  /* Dates are prefilled, so only the signature field tells whether an inspector
     exists. Numbering follows the printed order, not the form column. */
  function collectInspectors() {
    const blocks = [];
    [1, 2].filter((n) => namedValue(`tekija${n}_nimi`)).forEach((n, index) => {
      const fields = [`tekija${n}_pvm`, `tekija${n}_nimi`];
      blocks.push(headingBlock(`Tekijä ${index + 1}`), {
        type: "pair",
        indent: 1,
        items: fields.map((name) => ({ label: labelOf(name), value: namedValue(name) })),
      });
    });
    pushField(blocks, "mittalaitteet");
    return blocks;
  }

  function trainingDate() {
    const day = namedValue("opastus_pv");
    const month = namedValue("opastus_kk");
    const year = namedValue("opastus_vv");
    if (!day && !month && !year) return "";
    const fullYear = year && year.length <= 2 ? `20${year.padStart(2, "0")}` : year;
    return `${day}.${month}.${fullYear}`;
  }

  function collectHandover(section) {
    const blocks = [];
    const leads = Array.from(section.querySelectorAll(":scope > p")).map((p) => cleanLabel(p.textContent));

    const notice = [];
    pushCheck(notice, "luovutus_verkko", 1);
    pushCheck(notice, "luovutus_tukes", 1);
    pushField(notice, "luovutus_verkkoyhtio", 1);
    if (notice.length) blocks.push(headingBlock(leads[0]), ...notice);

    const group = (lead, checkName, contents) => {
      const checked = Boolean(namedValue(checkName));
      if (!checked && !contents.length) return;
      blocks.push(checkBlock(lead, 0, { checked, bold: true }), ...contents);
    };

    const training = [];
    const date = trainingDate();
    if (date) {
      const dateLabel = section.querySelector(".date-row > span");
      training.push(fieldBlock(dateLabel ? dateLabel.textContent : "pvm", date, 1));
    }
    group(leads[1], "luovutus_opastus", training);

    const handedOver = [];
    pushField(handedOver, "luovutus_liitteet", 1);
    group(leads[2], "luovutus_poytakirja", handedOver);

    const drawings = [];
    pushField(drawings, "luovutus_luettelo", 1);
    group(leads[3], "luovutus_piirustukset", drawings);

    pushField(blocks, "luovutus_lisatietoja");
    /* The date is prefilled, so on its own it does not make a handover entry. */
    if (blocks.length || namedValue("luovutus_nimi")) pushField(blocks, "luovutus_pvm");
    pushField(blocks, "luovutus_nimi");
    return blocks;
  }

  function collectAcknowledgement(section) {
    if (!namedValue("tilaaja_nimi")) return [];
    const statement = section.querySelector(":scope > p").textContent.trim();
    return [textBlock(statement), ...collectGeneric(section)];
  }

  function collectSectionContent(section) {
    const title = section.getAttribute("data-section") || "";
    if (title.startsWith("2. ")) return collectContinuity();
    if (title.startsWith("3. ")) return collectInsulation();
    if (title.startsWith("4. ")) return collectDisconnection();
    if (title.startsWith("10. ")) return collectStandards();
    if (title.startsWith("12. ")) return collectInspectors();
    if (title.startsWith("13. ")) return collectHandover(section);
    if (title.startsWith("14. ")) return collectAcknowledgement(section);
    return collectGeneric(section);
  }

  async function bytesFromUrl(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Tiedoston lataus epäonnistui");
    return new Uint8Array(await response.arrayBuffer());
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Kuvaa ei voitu lukea"));
      img.src = src;
    });
  }

  async function pngBytesFromSrc(src) {
    const img = await loadImage(src);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    return new Uint8Array(await blob.arrayBuffer());
  }

  function wrapText(text, font, size, maxWidth) {
    const paragraphs = String(text).split(/\n/);
    const lines = [];

    function breakLongWord(word) {
      if (font.widthOfTextAtSize(word, size) <= maxWidth) return [word];
      const parts = [];
      let current = "";
      for (const char of word) {
        const next = current + char;
        if (current && font.widthOfTextAtSize(next, size) > maxWidth) {
          parts.push(current);
          current = char;
        } else {
          current = next;
        }
      }
      if (current) parts.push(current);
      return parts;
    }

    paragraphs.forEach((paragraph) => {
      const words = paragraph.split(/\s+/).filter(Boolean).flatMap(breakLongWord);
      if (!words.length) {
        lines.push("");
        return;
      }
      let current = words[0];
      for (let i = 1; i < words.length; i += 1) {
        const next = `${current} ${words[i]}`;
        if (font.widthOfTextAtSize(next, size) <= maxWidth) current = next;
        else {
          lines.push(current);
          current = words[i];
        }
      }
      lines.push(current);
    });
    return lines;
  }

  async function generatePdf() {
    const { PDFDocument, rgb } = PDFLib;
    const pdf = await PDFDocument.create();
    pdf.registerFontkit(fontkit);
    const regular = await pdf.embedFont(await bytesFromUrl("fonts/LiberationSans-Regular.ttf"), { subset: true });
    const bold = await pdf.embedFont(await bytesFromUrl("fonts/LiberationSans-Bold.ttf"), { subset: true });
    const logo = await pdf.embedPng(await pngBytesFromSrc("assets/topservice-sahkopalvelu-logo.png"));

    const companyName = "Top Service Sähköpalvelu";
    const documentTitle = "Käyttöönottotarkastuspöytäkirja";
    const formCode = "ST 51.21.05";
    const protocolNumber = (form.elements.poytakirjan_nro.value || "").trim();
    const siteName = (form.elements.kohteen_nimi.value || "").trim();
    const siteAddress = (form.elements.kohteen_osoite.value || "").trim();

    const colors = {
      ink: rgb(0.11, 0.13, 0.16),
      muted: rgb(0.4, 0.45, 0.5),
      accent: rgb(0.06, 0.36, 0.34),
      band: rgb(0.925, 0.957, 0.953),
      rule: rgb(0.78, 0.84, 0.84),
      hairline: rgb(0.88, 0.91, 0.91),
      zebra: rgb(0.975, 0.98, 0.98),
      white: rgb(1, 1, 1),
    };

    const pageSize = [595.28, 841.89];
    const margin = 42;
    const maxWidth = pageSize[0] - margin * 2;
    const headerLogoHeight = 26;
    const headerRuleY = pageSize[1] - 28 - headerLogoHeight - 9;
    const footerRuleY = 40;
    const contentTop = headerRuleY - 16;
    const contentBottom = footerRuleY + 14;

    const bodySize = 9.5;
    const labelSize = 8.5;
    const titleSize = 11;
    const boxPadX = 10;
    const boxPadY = 8;
    const boxGap = 12;
    const indentStep = 12;
    const labelColumn = 165;
    const checkGutter = 14;
    const innerWidth = maxWidth - boxPadX * 2;

    function lineHeight(size) {
      return Math.round(size * 1.42 * 10) / 10;
    }

    const protocolPages = [];
    let page = null;
    let y = contentTop;

    /* Page split: top third for the logo and texts, the next half for the cover
       image, the last sixth for the customer logo. */
    if (cover || customerLogo) {
      const coverPage = pdf.addPage(pageSize);
      const [coverPageWidth, coverPageHeight] = pageSize;
      const coverMargin = 36;
      const imageTop = coverPageHeight * (2 / 3);
      const imageBottom = coverPageHeight / 6;
      const titleArea = coverPageHeight - imageTop;

      const coverTexts = [siteName, siteAddress].filter(Boolean);

      const titleLayout = (scale) => {
        const logoWidth = 300 * scale;
        const logoHeight = logoWidth * (logo.height / logo.width);
        const lines = [];
        let offset = logoHeight;
        const size = 14 * scale;
        coverTexts.forEach((text, textIndex) => {
          offset += (textIndex === 0 ? 18 : 7) * scale;
          wrapText(text, regular, size, coverPageWidth - coverMargin * 2).forEach((line, index) => {
            offset += size * (index === 0 ? 0.73 : 1.35);
            lines.push({ line, offset });
          });
          offset += size * 0.21;
        });
        return { logoWidth, logoHeight, size, lines, height: offset };
      };

      /* Very long names or addresses shrink instead of running into the image. */
      let scale = 1;
      let title = titleLayout(scale);
      while (title.height > titleArea - coverMargin * 2 && scale > 0.3) {
        scale -= 0.05;
        title = titleLayout(scale);
      }

      const titleTop = coverPageHeight - (titleArea - title.height) / 2;
      coverPage.drawImage(logo, {
        x: (coverPageWidth - title.logoWidth) / 2,
        y: titleTop - title.logoHeight,
        width: title.logoWidth,
        height: title.logoHeight,
      });
      title.lines.forEach(({ line, offset }) => {
        coverPage.drawText(line, {
          x: (coverPageWidth - regular.widthOfTextAtSize(line, title.size)) / 2,
          y: titleTop - offset,
          size: title.size,
          font: regular,
          color: colors.ink,
        });
      });

      if (cover) {
        const coverPng = await pdf.embedPng(await pngBytesFromSrc(cover.dataUrl));
        /* No side margins: a 4:3 landscape photo fills the band only at full page width. */
        const coverScale = Math.min((imageTop - imageBottom) / coverPng.height, coverPageWidth / coverPng.width);
        const coverWidth = coverPng.width * coverScale;
        const coverHeight = coverPng.height * coverScale;
        coverPage.drawImage(coverPng, {
          x: (coverPageWidth - coverWidth) / 2,
          y: (imageTop + imageBottom - coverHeight) / 2,
          width: coverWidth,
          height: coverHeight,
        });
      }
      if (customerLogo) {
        const customerPng = await pdf.embedPng(await pngBytesFromSrc(customerLogo.dataUrl));
        const customerScale = Math.min(150 / customerPng.width, 72 / customerPng.height, 1);
        const customerWidth = customerPng.width * customerScale;
        const customerHeight = customerPng.height * customerScale;
        coverPage.drawImage(customerPng, {
          x: coverPageWidth - coverMargin - customerWidth,
          y: (imageBottom - customerHeight) / 2,
          width: customerWidth,
          height: customerHeight,
        });
      }
    }

    function newPage() {
      page = pdf.addPage(pageSize);
      protocolPages.push(page);
      y = contentTop;
    }

    function fitText(text, font, size, width) {
      if (font.widthOfTextAtSize(text, size) <= width) return text;
      let shortened = text;
      while (shortened.length > 1 && font.widthOfTextAtSize(`${shortened}…`, size) > width) {
        shortened = shortened.slice(0, -1);
      }
      return `${shortened.trimEnd()}…`;
    }

    function drawRunningHeader(target) {
      const logoWidth = headerLogoHeight * (logo.width / logo.height);
      target.drawImage(logo, {
        x: margin,
        y: headerRuleY + 9,
        width: logoWidth,
        height: headerLogoHeight,
      });
      const right = margin + maxWidth;
      const titleWidth = bold.widthOfTextAtSize(documentTitle, 9.5);
      target.drawText(documentTitle, {
        x: right - titleWidth,
        y: headerRuleY + 9 + headerLogoHeight - 11,
        size: 9.5,
        font: bold,
        color: colors.ink,
      });
      const meta = protocolNumber ? `${formCode}  ·  Pöytäkirjan nro ${protocolNumber}` : formCode;
      const metaText = fitText(meta, regular, 8, maxWidth - logoWidth - 24);
      target.drawText(metaText, {
        x: right - regular.widthOfTextAtSize(metaText, 8),
        y: headerRuleY + 12,
        size: 8,
        font: regular,
        color: colors.muted,
      });
      target.drawLine({
        start: { x: margin, y: headerRuleY },
        end: { x: right, y: headerRuleY },
        thickness: 0.8,
        color: colors.accent,
      });
    }

    function drawRunningFooter(target, number, total) {
      const right = margin + maxWidth;
      target.drawLine({
        start: { x: margin, y: footerRuleY },
        end: { x: right, y: footerRuleY },
        thickness: 0.5,
        color: colors.rule,
      });
      const pageLabel = `Sivu ${number} / ${total}`;
      const pageLabelWidth = regular.widthOfTextAtSize(pageLabel, 8);
      target.drawText(pageLabel, {
        x: right - pageLabelWidth,
        y: footerRuleY - 13,
        size: 8,
        font: regular,
        color: colors.muted,
      });
      const left = fitText(siteName ? `${companyName}  ·  ${siteName}` : companyName, regular, 8, maxWidth - pageLabelWidth - 24);
      target.drawText(left, {
        x: margin,
        y: footerRuleY - 13,
        size: 8,
        font: regular,
        color: colors.muted,
      });
    }

    function blockX(block) {
      return margin + boxPadX + (block.indent || 0) * indentStep;
    }

    function blockWidth(block) {
      return innerWidth - (block.indent || 0) * indentStep;
    }

    function textFont(block) {
      return block.bold ? bold : regular;
    }

    function fieldLayout(block) {
      const width = blockWidth(block);
      const labelWidth = labelColumn - (block.indent || 0) * indentStep;
      const labelLines = wrapText(block.label, regular, labelSize, labelWidth - 10);
      const valueLines = wrapText(block.value, regular, bodySize, width - labelWidth);
      return { labelWidth, labelLines, valueLines, count: Math.max(labelLines.length, valueLines.length) };
    }

    function pairLayout(block) {
      const gap = 16;
      const width = blockWidth(block) - gap;
      const widths = [width * 0.3, width * 0.7];
      const columns = block.items.map((item, index) => ({
        x: blockX(block) + (index ? widths[0] + gap : 0),
        labelLines: wrapText(item.label, regular, labelSize, widths[index]),
        valueLines: wrapText(item.value, regular, bodySize, widths[index]),
      }));
      const labelHeight = Math.max(...columns.map((column) => column.labelLines.length)) * lineHeight(labelSize);
      const valueHeight = Math.max(...columns.map((column) => column.valueLines.length)) * lineHeight(bodySize);
      return { columns, labelHeight, total: labelHeight + valueHeight + 3 };
    }

    function tableLayout(block) {
      const size = 8;
      const padX = 4;
      const padY = 4;
      const lh = lineHeight(size);
      const width = innerWidth;
      const weights = block.widths || block.headers.map(() => 1);
      const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
      const cols = weights.map((weight) => (width * weight) / totalWeight);
      const fontFor = (header, index) => (header || (block.rowHeaders && index === 0) ? bold : regular);
      const cellLines = (cells, header) => cells.map((cell, index) =>
        wrapText(cell || "", fontFor(header, index), size, cols[index] - padX * 2));
      const heightOf = (lines) => padY * 2 + size + (Math.max(1, ...lines.map((cell) => cell.length)) - 1) * lh;
      const headerLines = cellLines(block.headers, true);
      const rowLines = block.rows.map((row) => cellLines(row, false));
      const headerHeight = heightOf(headerLines);
      const rowHeights = rowLines.map(heightOf);
      const total = headerHeight + rowHeights.reduce((sum, height) => sum + height, 0) + 8;
      return { size, padX, padY, lh, cols, fontFor, headerLines, rowLines, headerHeight, rowHeights, total };
    }

    function blockHeight(block) {
      if (block.type === "image") {
        const captionHeight = block.caption
          ? wrapText(block.caption, regular, labelSize, innerWidth).length * lineHeight(labelSize) + 4
          : 0;
        return captionHeight + block.height + 8;
      }
      if (block.type === "table") return tableLayout(block).total;
      if (block.type === "pair") return pairLayout(block).total;
      if (block.type === "field") return fieldLayout(block).count * lineHeight(bodySize) + 2;
      if (block.type === "heading") {
        return 5 + wrapText(block.text, bold, bodySize, blockWidth(block)).length * lineHeight(bodySize) + 1;
      }
      if (block.type === "choice") return lineHeight(bodySize) + 1;
      if (block.type === "check") {
        return wrapText(block.text, textFont(block), bodySize, blockWidth(block) - checkGutter).length * lineHeight(bodySize) + 1;
      }
      return wrapText(block.text, regular, bodySize, blockWidth(block)).length * lineHeight(bodySize) + 2;
    }

    function drawCheckbox(x, baseline, checked) {
      const boxSize = 8;
      const bottom = baseline - 0.8;
      if (checked) {
        page.drawRectangle({ x, y: bottom, width: boxSize, height: boxSize, color: colors.accent });
        page.drawLine({ start: { x: x + 1.8, y: bottom + 4.3 }, end: { x: x + 3.4, y: bottom + 2.4 }, thickness: 1.3, color: colors.white });
        page.drawLine({ start: { x: x + 3.4, y: bottom + 2.4 }, end: { x: x + 6.4, y: bottom + 6.1 }, thickness: 1.3, color: colors.white });
      } else {
        page.drawRectangle({ x, y: bottom, width: boxSize, height: boxSize, borderColor: colors.muted, borderWidth: 0.8 });
      }
    }

    function drawTableRow(cells, lines, layout, header, rowIndex, height) {
      const top = y;
      let x = margin + boxPadX;
      cells.forEach((cell, index) => {
        const width = layout.cols[index];
        const fill = header ? colors.band : (rowIndex % 2 === 1 ? colors.zebra : null);
        if (fill) page.drawRectangle({ x, y: top - height, width, height, color: fill });
        page.drawRectangle({ x, y: top - height, width, height, borderColor: colors.rule, borderWidth: 0.5 });
        lines[index].forEach((line, lineIndex) => {
          page.drawText(line, {
            x: x + layout.padX,
            y: top - layout.padY - layout.size * 0.85 - lineIndex * layout.lh,
            size: layout.size,
            font: layout.fontFor(header, index),
            color: header ? colors.accent : colors.ink,
          });
        });
        x += width;
      });
      y -= height;
    }

    function drawBoxedSection(title, blocks) {
      if (!blocks.length) return;

      const usableHeight = contentTop - contentBottom;
      const titleLh = lineHeight(titleSize);

      function titleLines(label) {
        return wrapText(label, bold, titleSize, innerWidth - 6);
      }

      function bandHeight(label) {
        return titleLines(label).length * titleLh + 10;
      }

      const fullHeight = bandHeight(title) + boxPadY * 2 + blocks.reduce((sum, block) => sum + blockHeight(block), 0);
      if (fullHeight <= usableHeight && y - fullHeight < contentBottom) newPage();
      if (fullHeight > usableHeight && y - 150 < contentBottom) newPage();

      let continuation = false;
      let fragmentTop = y;
      let open = false;
      let lastIndent = 0;

      function openFragment() {
        const label = continuation && title !== "1. Aistinvarainen tarkastus"
          ? (title.includes("jatkuu") ? title : `${title} (jatkuu)`)
          : title;
        const band = bandHeight(label);
        if (y - (band + boxPadY * 2 + lineHeight(bodySize) * 2) < contentBottom) newPage();
        fragmentTop = y;
        page.drawRectangle({ x: margin, y: y - band, width: maxWidth, height: band, color: colors.band });
        page.drawRectangle({ x: margin, y: y - band, width: 3, height: band, color: colors.accent });
        let lineY = y - 5;
        titleLines(label).forEach((line) => {
          page.drawText(line, {
            x: margin + boxPadX,
            y: lineY - titleSize * 0.95,
            size: titleSize,
            font: bold,
            color: colors.accent,
          });
          lineY -= titleLh;
        });
        page.drawLine({
          start: { x: margin, y: y - band },
          end: { x: margin + maxWidth, y: y - band },
          thickness: 0.5,
          color: colors.rule,
        });
        y -= band + boxPadY;
        lastIndent = 0;
        open = true;
      }

      function closeFragment() {
        if (!open) return;
        const bottom = y - boxPadY + 2;
        page.drawRectangle({
          x: margin,
          y: bottom,
          width: maxWidth,
          height: fragmentTop - bottom,
          borderColor: colors.rule,
          borderWidth: 0.8,
        });
        y = bottom - boxGap;
        open = false;
      }

      function ensureBlock(height) {
        const needed = height + boxPadY;
        if (y - needed >= contentBottom) return;
        closeFragment();
        continuation = true;
        newPage();
        openFragment();
      }

      function drawLines(lines, x, font, size, color) {
        const lh = lineHeight(size);
        lines.forEach((line, index) => {
          ensureBlock(index === 0 ? Math.min(lines.length, 2) * lh : lh);
          page.drawText(line, { x, y: y - size, size, font, color });
          y -= lh;
        });
      }

      openFragment();
      blocks.forEach((block, blockIndex) => {
        const indent = block.indent || 0;
        if (indent < lastIndent && block.type !== "heading") y -= 3;
        lastIndent = indent;

        if (block.type === "table") {
          const layout = tableLayout(block);
          y -= 2;
          ensureBlock(layout.headerHeight + (layout.rowHeights[0] || 0) + 6);
          const drawHeader = () => drawTableRow(block.headers, layout.headerLines, layout, true, 0, layout.headerHeight);
          drawHeader();
          block.rows.forEach((row, rowIndex) => {
            const rowHeight = layout.rowHeights[rowIndex];
            if (y - rowHeight < contentBottom + boxPadY) {
              closeFragment();
              continuation = true;
              newPage();
              openFragment();
              drawHeader();
            }
            drawTableRow(row, layout.rowLines[rowIndex], layout, false, rowIndex, rowHeight);
          });
          y -= 6;
          return;
        }

        if (block.type === "image") {
          ensureBlock(blockHeight(block));
          page.drawImage(block.png, {
            x: margin + boxPadX,
            y: y - block.height,
            width: block.width,
            height: block.height,
          });
          y -= block.height + 4;
          if (block.caption) {
            wrapText(block.caption, regular, labelSize, innerWidth).forEach((line) => {
              page.drawText(line, {
                x: margin + boxPadX,
                y: y - labelSize,
                size: labelSize,
                font: regular,
                color: colors.muted,
              });
              y -= lineHeight(labelSize);
            });
            y -= 4;
          }
          y -= 4;
          return;
        }

        if (block.type === "heading") {
          const next = blocks[blockIndex + 1];
          let nextLine = next && next.type !== "table" ? lineHeight(bodySize) : 0;
          if (next && (next.type === "pair" || next.type === "choice")) nextLine = blockHeight(next) + 1;
          if (blockIndex > 0) y -= 5;
          const lines = wrapText(block.text, bold, bodySize, blockWidth(block));
          ensureBlock(lines.length * lineHeight(bodySize) + nextLine);
          drawLines(lines, blockX(block), bold, bodySize, colors.ink);
          y -= 1;
          return;
        }

        if (block.type === "choice") {
          ensureBlock(blockHeight(block));
          let x = blockX(block);
          block.items.forEach(({ text, checked }) => {
            drawCheckbox(x, y - bodySize, checked);
            page.drawText(text, { x: x + checkGutter, y: y - bodySize, size: bodySize, font: regular, color: colors.ink });
            x += checkGutter + regular.widthOfTextAtSize(text, bodySize) + 24;
          });
          y -= blockHeight(block);
          return;
        }

        if (block.type === "check") {
          const font = textFont(block);
          const lines = wrapText(block.text, font, bodySize, blockWidth(block) - checkGutter);
          const x = blockX(block);
          lines.forEach((line, index) => {
            ensureBlock(lineHeight(bodySize));
            if (index === 0) drawCheckbox(x, y - bodySize, block.checked);
            page.drawText(line, { x: x + checkGutter, y: y - bodySize, size: bodySize, font, color: colors.ink });
            y -= lineHeight(bodySize);
          });
          y -= 1;
          return;
        }

        if (block.type === "pair") {
          const layout = pairLayout(block);
          ensureBlock(layout.total);
          layout.columns.forEach(({ x, labelLines, valueLines }) => {
            labelLines.forEach((line, index) => {
              page.drawText(line, { x, y: y - labelSize - index * lineHeight(labelSize), size: labelSize, font: regular, color: colors.muted });
            });
            valueLines.forEach((line, index) => {
              page.drawText(line, { x, y: y - layout.labelHeight - bodySize - index * lineHeight(bodySize), size: bodySize, font: regular, color: colors.ink });
            });
          });
          y -= layout.total;
          return;
        }

        if (block.type === "field") {
          const layout = fieldLayout(block);
          const x = blockX(block);
          const lh = lineHeight(bodySize);
          for (let i = 0; i < layout.count; i += 1) {
            ensureBlock(i === 0 ? Math.min(layout.count, 2) * lh : lh);
            if (layout.labelLines[i]) {
              page.drawText(layout.labelLines[i], { x, y: y - bodySize, size: labelSize, font: regular, color: colors.muted });
            }
            if (layout.valueLines[i]) {
              page.drawText(layout.valueLines[i], { x: x + layout.labelWidth, y: y - bodySize, size: bodySize, font: regular, color: colors.ink });
            }
            y -= lh;
          }
          y -= 2;
          return;
        }

        drawLines(wrapText(block.text, regular, bodySize, blockWidth(block)), blockX(block), regular, bodySize, colors.ink);
        y -= 2;
      });
      closeFragment();
    }

    newPage();
    page.drawText(documentTitle, { x: margin, y: y - 18, size: 18, font: bold, color: colors.ink });
    y -= 26;
    page.drawText(formCode, { x: margin, y: y - 9.5, size: 9.5, font: regular, color: colors.muted });
    y -= 26;

    const sections = Array.from(form.querySelectorAll("section[data-section]"));
    const closing = sections.find((section) => section.getAttribute("data-section") === "Havaitut puutteet");

    sections.forEach((section) => {
      const title = section.getAttribute("data-section");
      if (title === "Kansikuva" || title === "Kuvat" || title === "Liite" || title === "Havaitut puutteet" || title === "Allekirjoitus") return;
      drawBoxedSection(title, collectSectionContent(section));
    });

    if (images.length) {
      const imageBlocks = [];
      for (const image of images) {
        const png = await pdf.embedPng(await pngBytesFromSrc(image.dataUrl));
        const maxImgWidth = innerWidth;
        const maxImgHeight = 300;
        let width = png.width;
        let height = png.height;
        const scale = Math.min(maxImgWidth / width, maxImgHeight / height, 1);
        width *= scale;
        height *= scale;
        imageBlocks.push({
          type: "image",
          png,
          width,
          height,
          caption: (image.name || "").trim(),
        });
      }
      drawBoxedSection("Kuvat", imageBlocks);
    }

    if (closing) drawBoxedSection("Havaitut puutteet", collectSectionContent(closing));

    if (signatureDrawn) {
      const png = await pdf.embedPng(await pngBytesFromSrc(signaturePad.toDataURL("image/png")));
      const maxImgWidth = innerWidth;
      const maxImgHeight = 140;
      let width = png.width;
      let height = png.height;
      const scale = Math.min(maxImgWidth / width, maxImgHeight / height, 1);
      drawBoxedSection("Allekirjoitus", [{
        type: "image",
        png,
        width: width * scale,
        height: height * scale,
        caption: "",
      }]);
    }

    protocolPages.forEach((protocolPage, index) => {
      drawRunningHeader(protocolPage);
      drawRunningFooter(protocolPage, index + 1, protocolPages.length);
    });

    for (const attachment of attachments) {
      let attached;
      try {
        attached = await PDFDocument.load(attachment.bytes.slice());
      } catch (error) {
        throw new Error("PDF-liitettä ei voitu avata");
      }
      const copied = await pdf.copyPages(attached, attached.getPageIndices());
      copied.forEach((copiedPage) => pdf.addPage(copiedPage));
    }

    const number = (form.elements.poytakirjan_nro.value || "").trim();
    const filename = number
      ? `kayttoonottotarkastuspoytakirja-${number}.pdf`
      : "kayttoonottotarkastuspoytakirja.pdf";
    await ProtocolSnapshot.attachToPdf(pdf, await collectSnapshot());
    const bytes = await pdf.save();
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function dataUrlType(dataUrl) {
    return dataUrl.slice(5, dataUrl.search(/[;,]/));
  }

  async function storedFile(file, extra) {
    const response = await fetch(file.dataUrl);
    return {
      fileName: file.fileName,
      type: dataUrlType(file.dataUrl),
      bytes: new Uint8Array(await response.arrayBuffer()),
      ...(extra || {}),
    };
  }

  function namedFields() {
    return Array.from(form.elements).filter((el) => el.name);
  }

  async function collectSnapshot() {
    const fields = {};
    namedFields().forEach((el) => {
      fields[el.name] = el.type === "checkbox" ? el.checked : el.value;
    });
    const signature = signatureDrawn
      ? {
        ...(await storedFile({ fileName: "allekirjoitus.png", dataUrl: signaturePad.toDataURL("image/png") })),
        width: signaturePad.clientWidth,
        height: signaturePad.clientHeight,
        inkWidth: signatureInkWidth,
      }
      : null;
    return {
      version: ProtocolSnapshot.VERSION,
      savedAt: new Date().toISOString(),
      fields,
      cover: cover && await storedFile(cover),
      customerLogo: customerLogo && await storedFile(customerLogo),
      images: await Promise.all(images.map((image) => storedFile(image, { name: image.name }))),
      signature,
      attachments: attachments.map(({ fileName, bytes }) => ({ fileName, bytes })),
    };
  }

  async function restoredImage(file) {
    if (!(file.bytes instanceof Uint8Array) || !String(file.type).startsWith("image/")) {
      throw new Error("Tallennettu kuva on viallinen");
    }
    return {
      fileName: String(file.fileName || ""),
      dataUrl: await readFile(new Blob([file.bytes], { type: file.type })),
    };
  }

  /* Everything is decoded before the form is touched, so a damaged snapshot
     cannot leave the form half replaced. */
  async function applySnapshot(snapshot, options) {
    const keepBasicInfo = Boolean(options && options.keepBasicInfo);
    const fields = migrateFields(snapshot.fields || {});
    const nextCover = snapshot.cover ? await restoredImage(snapshot.cover) : null;
    const nextLogo = snapshot.customerLogo ? await restoredImage(snapshot.customerLogo) : null;
    const nextImages = await Promise.all((snapshot.images || []).map(async (image) => ({
      ...(await restoredImage(image)),
      name: String(image.name || ""),
    })));
    const nextAttachments = (snapshot.attachments || []).map(({ fileName, bytes }) => {
      if (!(bytes instanceof Uint8Array)) throw new Error("Tallennettu liite on viallinen");
      return { fileName: String(fileName || "liite.pdf"), bytes };
    });
    const signatureImage = snapshot.signature
      ? await loadImage((await restoredImage(snapshot.signature)).dataUrl)
      : null;

    namedFields().forEach((el) => {
      if (keepBasicInfo && isBasicInfoField(el)) return;
      const value = Object.prototype.hasOwnProperty.call(fields, el.name) ? fields[el.name] : "";
      if (el.type === "checkbox") el.checked = value === true;
      else el.value = value == null ? "" : String(value);
    });
    cover = nextCover;
    customerLogo = nextLogo;
    images.splice(0, images.length, ...nextImages);
    attachments.splice(0, attachments.length, ...nextAttachments);
    renderCover();
    renderCustomerLogo();
    renderImages();
    renderAttachments();
    clearSignature();
    if (signatureImage) {
      const { width, height, inkWidth } = snapshot.signature;
      drawSignature(signatureImage, width, height, inkWidth);
      signatureDrawn = true;
    }
    saveBasicInfo();
  }

  function hasContentToLose() {
    return Boolean(cover || customerLogo || images.length || attachments.length || signatureDrawn)
      || namedFields().some((el) => !isBasicInfoField(el) && !el.dataset.prefill && fieldValue(el));
  }

  function clearForm() {
    form.querySelectorAll("input, textarea, select").forEach((el) => {
      if (isBasicInfoField(el)) return;
      if (el.type === "checkbox" || el.type === "radio") el.checked = false;
      else if (el.type !== "button" && el.type !== "submit" && el.type !== "reset") el.value = "";
    });
    coverInput.value = "";
    customerLogoInput.value = "";
    imageInput.value = "";
    attachmentInput.value = "";
    cover = null;
    customerLogo = null;
    images.length = 0;
    attachments.length = 0;
    renderCover();
    renderCustomerLogo();
    renderImages();
    renderAttachments();
    clearSignature();
    prefillKnownFields({ skipCompany: true });
    saveBasicInfo();
    setStatus("", false);
  }

  function setBusy(busy) {
    actionButtons.forEach((action) => { action.disabled = busy; });
  }

  let hasSavedSnapshot = false;

  async function saveSnapshot() {
    const snapshot = await collectSnapshot();
    await ProtocolSnapshot.save(snapshot);
    hasSavedSnapshot = true;
    /* Asks the browser not to evict the data when disk space runs low. */
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  async function deleteSnapshot() {
    await ProtocolSnapshot.remove();
    hasSavedSnapshot = false;
  }

  function saveErrorMessage(error) {
    return error && error.name === "QuotaExceededError"
      ? "Tallennus epäonnistui: selaimen tallennustila ei riitä. Luo PDF, niin tiedot säilyvät siinä."
      : "Tallennus selaimeen epäonnistui. Luo PDF, niin tiedot säilyvät siinä.";
  }

  function formatSavedAt(savedAt) {
    const date = new Date(savedAt);
    if (Number.isNaN(date.getTime())) return "";
    return ` (tallennettu ${new Intl.DateTimeFormat("fi-FI", {
      timeZone: "Europe/Helsinki",
      dateStyle: "short",
      timeStyle: "short",
    }).format(date)})`;
  }

  async function restoreSavedSnapshot() {
    form.inert = true;
    setBusy(true);
    try {
      const snapshot = await ProtocolSnapshot.load();
      if (!snapshot) return;
      hasSavedSnapshot = true;
      await applySnapshot(snapshot, { keepBasicInfo: restoredBasicInfo });
      setStatus(`Tallennettu lomake palautettiin${formatSavedAt(snapshot.savedAt)}.`, false, { temporary: true });
    } catch (error) {
      console.error(error);
      setStatus("Selaimeen tallennettua lomaketta ei voitu palauttaa.", true);
    } finally {
      form.inert = false;
      setBusy(false);
    }
  }

  async function importPdf(file) {
    let snapshot;
    try {
      snapshot = await ProtocolSnapshot.readFromPdf(await readAttachment(file));
    } catch (error) {
      console.error(error);
      setStatus("Tiedostoa ei voitu lukea. Valitse tällä sovelluksella luotu PDF.", true);
      return;
    }
    if (!snapshot) {
      setStatus("Tässä PDF:ssä ei ole lomakkeen tietoja, joten sitä ei voi tuoda. Tuo toimii vain PDF:llä, joka on luotu tällä sovelluksella Tuo-toiminnon julkaisun jälkeen.", true);
      return;
    }
    if (snapshot.version > ProtocolSnapshot.VERSION) {
      setStatus("PDF on luotu sovelluksen uudemmalla versiolla. Päivitä sivu ja yritä uudelleen.", true);
      return;
    }
    if ((hasSavedSnapshot || hasContentToLose())
      && !window.confirm("Tuonti korvaa lomakkeen nykyiset tiedot ja selaimeen tallennetun lomakkeen. Jatketaanko?")) {
      setStatus("", false);
      return;
    }
    try {
      await applySnapshot(snapshot);
    } catch (error) {
      console.error(error);
      setStatus("PDF:n lomaketiedot ovat vialliset, eikä niitä voitu tuoda.", true);
      return;
    }
    /* Perustiedot are stored as they change, so leaving an older snapshot in
       place would mix two protocols together on the next reload. */
    try {
      await saveSnapshot();
      setStatus("Tiedot tuotiin PDF:stä ja tallennettiin selaimeen.", false, { temporary: true });
    } catch (error) {
      console.error(error);
      await deleteSnapshot().catch(() => {});
      setStatus(`Tiedot tuotiin PDF:stä. ${saveErrorMessage(error)}`, true);
    }
  }

  clearButton.addEventListener("click", async () => {
    const confirmed = window.confirm("Oletko varma, että haluat tyhjentää muut kentät? Myös selaimeen tallennettu lomake poistetaan. Perustiedot säilyvät.");
    if (!confirmed) return;
    clearForm();
    setBusy(true);
    try {
      await deleteSnapshot();
    } catch (error) {
      console.error(error);
      setStatus("Selaimeen tallennettua lomaketta ei voitu poistaa.", true);
    } finally {
      setBusy(false);
    }
  });

  saveButton.addEventListener("click", async () => {
    setBusy(true);
    setStatus("Tallennetaan…", false);
    try {
      await saveSnapshot();
      setStatus("Lomake tallennettiin tähän selaimeen.", false, { temporary: true });
    } catch (error) {
      console.error(error);
      setStatus(saveErrorMessage(error), true);
    } finally {
      setBusy(false);
    }
  });

  importButton.addEventListener("click", () => importInput.click());

  importInput.addEventListener("change", async () => {
    const file = (importInput.files || [])[0];
    if (!file) return;
    setBusy(true);
    setStatus("Tuodaan tietoja PDF:stä…", false);
    try {
      await importPdf(file);
    } finally {
      importInput.value = "";
      setBusy(false);
    }
  });

  button.addEventListener("click", async () => {
    setBusy(true);
    setStatus("Luodaan PDF…", false);
    try {
      await generatePdf();
      setStatus("PDF ladattiin.", false, { temporary: true });
    } catch (error) {
      console.error(error);
      setStatus("PDF:n luonti epäonnistui.", true);
    } finally {
      setBusy(false);
    }
  });

  restoreSavedSnapshot();
})();
