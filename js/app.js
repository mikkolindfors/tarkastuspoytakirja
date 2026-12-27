(() => {
  const form = document.getElementById("protocol");
  const button = document.getElementById("pdf-button");
  const clearButton = document.getElementById("clear-button");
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

  function resizeSignaturePad() {
    const ratio = window.devicePixelRatio || 1;
    const width = signaturePad.clientWidth || 640;
    const height = signaturePad.clientHeight || 180;
    const previous = signatureDrawn ? signaturePad.toDataURL("image/png") : "";
    signaturePad.width = Math.round(width * ratio);
    signaturePad.height = Math.round(height * ratio);
    signatureCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
    signatureCtx.lineWidth = 2;
    signatureCtx.lineCap = "round";
    signatureCtx.lineJoin = "round";
    signatureCtx.strokeStyle = "#1b2430";
    if (previous) {
      const image = new Image();
      image.onload = () => signatureCtx.drawImage(image, 0, 0, width, height);
      image.src = previous;
    }
  }

  function signaturePoint(event) {
    const rect = signaturePad.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  signaturePad.addEventListener("pointerdown", (event) => {
    signaturePad.setPointerCapture(event.pointerId);
    signatureDrawing = true;
    const point = signaturePoint(event);
    signatureCtx.beginPath();
    signatureCtx.moveTo(point.x, point.y);
  });
  signaturePad.addEventListener("pointermove", (event) => {
    if (!signatureDrawing) return;
    const point = signaturePoint(event);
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

  function setStatus(message, isError) {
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

  function textBlock(text, bold) {
    return { type: "text", text, bold: Boolean(bold) };
  }

  function filledTable(headers, rows) {
    const kept = rows.filter((row) => row.some((cell) => cell));
    if (!kept.length) return null;
    return { type: "table", headers, rows: kept };
  }

  function collectGeneric(section) {
    const blocks = [];
    let heading = "";
    let headingPrinted = false;
    let itemTitle = "";
    let itemPrinted = false;
    const walk = (node) => {
      if (node.nodeType !== 1) return;
      if (node.matches("h3")) {
        heading = node.textContent.trim();
        headingPrinted = false;
      }
      if (node.matches(".item-title")) {
        itemTitle = node.textContent.replace(/\s+/g, " ").trim();
        itemPrinted = false;
      }
      if (node.matches("input, textarea")) {
        if (node.type === "file" || node.type === "button") return;
        const value = fieldValue(node);
        if (!value) return;
        const inItem = Boolean(node.closest(".item"));
        if (inItem) {
          if (itemTitle && !itemPrinted) {
            blocks.push(textBlock(itemTitle, true));
            itemPrinted = true;
          }
        } else if (heading && !headingPrinted) {
          blocks.push(textBlock(heading, true));
          headingPrinted = true;
        }
        const label = fieldLabel(node);
        if (node.type === "checkbox") blocks.push(textBlock(label || "Valittu"));
        else blocks.push(textBlock(label ? `${label}: ${value}` : value));
        return;
      }
      Array.from(node.children).forEach(walk);
    };
    walk(section);
    return blocks;
  }

  function collectContinuity() {
    const blocks = [];
    if (namedValue("jatkuvuus_todettu")) {
      blocks.push(textBlock("Todettu kaikista laitteista ja pistorasioista"));
    }
    const table = filledTable(
      ["Suurin resistanssi", "Ω, ryhmässä / kohde"],
      [[namedValue("jatkuvuus_resistanssi"), namedValue("jatkuvuus_ryhma")]]
    );
    if (table) blocks.push(table);
    if (namedValue("jatkuvuus_vaatimukset")) {
      blocks.push(textBlock("Jatkuvuus todettu vaatimusten mukaiseksi"));
    }
    const attachments = namedValue("jatkuvuus_liitteet");
    if (attachments) blocks.push(textBlock(`Liitteet: ${attachments}`));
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
    const headers = ["Kohde", "Ryhmä nro", "Re/MΩ", "Huom"];
    const left = filledTable(headers, insulationRows("eristys_a"));
    const right = filledTable(headers, insulationRows("eristys_b"));
    if (left) blocks.push(left);
    if (right) blocks.push(right);
    if (namedValue("eristys_vaatimukset")) {
      blocks.push(textBlock("Eristysresistanssit todettu vaatimusten mukaisiksi"));
    }
    const special = namedValue("eristys_erikois");
    if (special) blocks.push(textBlock(`Erikoistoimenpiteet mittausten suorittamisessa: ${special}`));
    const attachments = namedValue("eristys_liitteet");
    if (attachments) blocks.push(textBlock(`Liitteet: ${attachments}`));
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
        headers: ["", "", "Ik/A", "Zk/Ω", "Suojalaite", "In/A"],
        rows: [
          ["Keskus", ...supplyData[0]],
          ["Epäedullisin piste (0,4 s)", ...supplyData[1]],
          ["Epäedullisin piste (5,0 s)", ...supplyData[2]],
        ],
      });
    }
    if (namedValue("syotto_mitattu")) {
      blocks.push(textBlock("Oikosulkuvirta- ja silmukkaimpedanssiarvot saatu mittaamalla"));
    }
    if (namedValue("syotto_laskettu")) {
      blocks.push(textBlock("Oikosulkuvirta- ja silmukkaimpedanssiarvot saatu laskemalla"));
    }
    if (namedValue("syotto_vaatimukset")) {
      blocks.push(textBlock("Saadut arvot ovat standardin vaatimusten mukaiset"));
    }
    const supplyAttachments = namedValue("syotto_liitteet");
    if (supplyAttachments) blocks.push(textBlock(`Liitteet: ${supplyAttachments}`));

    const rcdHeaders = ["Tyyppi ja käyttötarkoitus", "Ryhmä nro", "t/ms", "IΔn", "Painiketestaus"];
    const left = filledTable(rcdHeaders, rcdRows("vika_a"));
    const right = filledTable(rcdHeaders, rcdRows("vika_b"));
    if (left || right || namedValue("vika_vaatimukset") || namedValue("vika_liitteet")) {
      blocks.push(textBlock("Vikavirtasuojat", true));
    }
    if (left) blocks.push(left);
    if (right) blocks.push(right);
    if (namedValue("vika_vaatimukset")) {
      blocks.push(textBlock("Toiminnat todettu standardien vaatimusten mukaisiksi"));
    }
    const rcdAttachments = namedValue("vika_liitteet");
    if (rcdAttachments) blocks.push(textBlock(`Liitteet: ${rcdAttachments}`));
    return blocks;
  }

  function collectStandards() {
    const blocks = [];
    const first = namedValue("standardi_1");
    const second = namedValue("standardi_2");
    const extra = namedValue("standardi_muuta");
    const confirmed = namedValue("standardi_todettu");
    if (first || second || extra || confirmed) {
      let sentence = "Toteutuksessa on käytetty standardikäsikirjaa SFS 600/20";
      if (first && second) sentence += `: ${first} ja ${second}`;
      else if (first || second) sentence += `: ${first || second}`;
      blocks.push(textBlock(sentence));
    }
    if (extra) blocks.push(textBlock(`muuta, mitä?: ${extra}`));
    if (confirmed) {
      blocks.push(textBlock("Kohde on todettu edellä mainittujen standardien vaatimusten mukaisesti toteutetuksi"));
    }
    return blocks;
  }

  function collectSectionContent(section) {
    const title = section.getAttribute("data-section") || "";
    if (title.startsWith("2. ")) return collectContinuity();
    if (title.startsWith("3. ")) return collectInsulation();
    if (title.startsWith("4. ")) return collectDisconnection();
    if (title.startsWith("10. ")) return collectStandards();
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

    const pageSize = [595.28, 841.89];
    const margin = 42;
    const maxWidth = pageSize[0] - margin * 2;
    const boxPadX = 8;
    const boxPadY = 8;
    const boxGap = 10;
    const innerWidth = maxWidth - boxPadX * 2;
    const pageBottom = margin;
    const pageTop = pageSize[1] - margin;
    const borderColor = rgb(0.12, 0.38, 0.36);
    let page = null;
    let y = pageTop;

    if (cover || customerLogo) {
      const coverPage = pdf.addPage(pageSize);
      const coverMargin = 36;
      const coverLogoWidth = 220;
      const coverLogoHeight = coverLogoWidth * (logo.height / logo.width);
      let coverY = pageSize[1] - coverMargin;
      coverPage.drawImage(logo, {
        x: coverMargin,
        y: coverY - coverLogoHeight,
        width: coverLogoWidth,
        height: coverLogoHeight,
      });
      coverY -= coverLogoHeight + 14;
      const companyName = "Top Service Sähköpalvelu";
      coverPage.drawText(companyName, {
        x: coverMargin,
        y: coverY - 16,
        size: 16,
        font: bold,
        color: rgb(0.08, 0.28, 0.32),
      });
      coverY -= 28;
      const siteName = (form.elements.kohteen_nimi.value || "").trim();
      if (siteName) {
        wrapText(siteName, regular, 13, pageSize[0] - coverMargin * 2).forEach((line) => {
          coverPage.drawText(line, {
            x: coverMargin,
            y: coverY - 13,
            size: 13,
            font: regular,
            color: rgb(0.1, 0.14, 0.18),
          });
          coverY -= 18;
        });
        coverY -= 8;
      }
      const customerReserve = customerLogo ? 92 : 0;
      if (cover) {
        const coverPng = await pdf.embedPng(await pngBytesFromSrc(cover.dataUrl));
        const maxCoverWidth = pageSize[0] - coverMargin * 2;
        const maxCoverHeight = coverY - coverMargin - customerReserve;
        const coverScale = Math.min(maxCoverWidth / coverPng.width, maxCoverHeight / coverPng.height);
        const coverWidth = coverPng.width * coverScale;
        const coverHeight = coverPng.height * coverScale;
        coverPage.drawImage(coverPng, {
          x: (pageSize[0] - coverWidth) / 2,
          y: coverMargin + customerReserve + Math.max(0, (maxCoverHeight - coverHeight) / 2),
          width: coverWidth,
          height: coverHeight,
        });
      }
      if (customerLogo) {
        const customerPng = await pdf.embedPng(await pngBytesFromSrc(customerLogo.dataUrl));
        const maxCustomerWidth = 150;
        const maxCustomerHeight = 72;
        const customerScale = Math.min(maxCustomerWidth / customerPng.width, maxCustomerHeight / customerPng.height, 1);
        const customerWidth = customerPng.width * customerScale;
        const customerHeight = customerPng.height * customerScale;
        coverPage.drawImage(customerPng, {
          x: pageSize[0] - coverMargin - customerWidth,
          y: coverMargin,
          width: customerWidth,
          height: customerHeight,
        });
      }
    }

    page = pdf.addPage(pageSize);

    function newPage() {
      page = pdf.addPage(pageSize);
      y = pageTop;
    }

    function drawHeaderLines(text, font, size, color) {
      const lines = wrapText(text, font, size, maxWidth);
      lines.forEach((line) => {
        if (y - (size + 4) < pageBottom) newPage();
        page.drawText(line, { x: margin, y: y - size, size, font, color });
        y -= size + 4;
      });
    }

    function lineHeight(size) {
      return size + 4;
    }

    function tableLayout(block) {
      const size = 8;
      const padX = 3;
      const padY = 3;
      const colCount = Math.max(block.headers.length, 1);
      const colWidth = innerWidth / colCount;

      function rowHeight(cells, font) {
        let maxLines = 1;
        cells.forEach((cell) => {
          const text = cell || " ";
          maxLines = Math.max(maxLines, wrapText(text, font, size, colWidth - padX * 2).length);
        });
        return maxLines * lineHeight(size) + padY;
      }

      const headerHeight = rowHeight(block.headers, bold);
      const rowHeights = block.rows.map((row) => rowHeight(row, regular));
      const total = headerHeight + rowHeights.reduce((sum, height) => sum + height, 0) + 6;
      return { size, padX, padY, colWidth, headerHeight, rowHeights, total };
    }

    function blockHeight(block) {
      if (block.type === "image") {
        const captionHeight = block.caption
          ? wrapText(block.caption, regular, 9, innerWidth).length * lineHeight(9) + 4
          : 0;
        return captionHeight + block.height + 8;
      }
      if (block.type === "table") return tableLayout(block).total;
      return wrapText(block.text, block.font, block.size, innerWidth).length * lineHeight(block.size);
    }

    function drawTableRow(cells, layout, font, fillHeader) {
      const top = y;
      const height = fillHeader
        ? layout.headerHeight
        : (() => {
            let maxLines = 1;
            cells.forEach((cell) => {
              maxLines = Math.max(maxLines, wrapText(cell || " ", font, layout.size, layout.colWidth - layout.padX * 2).length);
            });
            return maxLines * lineHeight(layout.size) + layout.padY;
          })();
      cells.forEach((cell, index) => {
        const x = margin + boxPadX + index * layout.colWidth;
        if (fillHeader) {
          page.drawRectangle({
            x,
            y: top - height,
            width: layout.colWidth,
            height,
            color: rgb(0.93, 0.96, 0.96),
          });
        }
        page.drawRectangle({
          x,
          y: top - height,
          width: layout.colWidth,
          height,
          borderColor,
          borderWidth: 0.7,
        });
        wrapText(cell || "", font, layout.size, layout.colWidth - layout.padX * 2).forEach((line, lineIndex) => {
          page.drawText(line, {
            x: x + layout.padX,
            y: top - layout.padY - layout.size - lineIndex * lineHeight(layout.size),
            size: layout.size,
            font,
            color: rgb(0.1, 0.12, 0.15),
          });
        });
      });
      y -= height;
    }

    function drawBoxedSection(title, blocks) {
      if (!blocks.length) return;

      const titleSize = 12;
      const titleColor = rgb(0.08, 0.35, 0.33);
      const usableHeight = pageTop - pageBottom;

      function titleLines(label) {
        return wrapText(label, bold, titleSize, innerWidth);
      }

      function fragmentHeight(label, fragmentBlocks) {
        let height = boxPadY * 2 + titleLines(label).length * lineHeight(titleSize) + 4;
        fragmentBlocks.forEach((block) => {
          height += blockHeight(block);
        });
        return height;
      }

      const fullHeight = fragmentHeight(title, blocks);
      if (fullHeight <= usableHeight && y - fullHeight < pageBottom) newPage();
      if (fullHeight > usableHeight && y - 150 < pageBottom) newPage();

      let continuation = false;
      let fragmentTop = y;
      let open = false;

      function openFragment() {
        if (y - (boxPadY * 2 + lineHeight(titleSize) + 14) < pageBottom) newPage();
        fragmentTop = y;
        y -= boxPadY;
        const label = continuation && title !== "1. Aistinvarainen tarkastus"
          ? (title.includes("jatkuu") ? title : `${title} (jatkuu)`)
          : title;
        titleLines(label).forEach((line) => {
          page.drawText(line, {
            x: margin + boxPadX,
            y: y - titleSize,
            size: titleSize,
            font: bold,
            color: titleColor,
          });
          y -= lineHeight(titleSize);
        });
        y -= 4;
        open = true;
      }

      function closeFragment() {
        if (!open) return;
        const bottom = y - boxPadY;
        page.drawRectangle({
          x: margin,
          y: bottom,
          width: maxWidth,
          height: fragmentTop - bottom,
          borderColor,
          borderWidth: 1.25,
        });
        y = bottom - boxGap;
        open = false;
      }

      function ensureBlock(height) {
        const needed = height + boxPadY;
        if (y - needed >= pageBottom) return;
        closeFragment();
        continuation = true;
        newPage();
        openFragment();
      }

      function rowKey(block) {
        if (!block || block.type !== "text") return "";
        const match = block.text.match(/rivi (\d+)/);
        return match ? match[0] + ":" + (block.text.includes("oikea") ? "oikea" : "vasen") : "";
      }

      openFragment();
      blocks.forEach((block, blockIndex) => {
        const key = rowKey(block);
        if (key && rowKey(blocks[blockIndex - 1]) !== key) {
          let groupHeight = 0;
          for (let i = blockIndex; i < blocks.length && rowKey(blocks[i]) === key; i += 1) {
            groupHeight += blockHeight(blocks[i]);
          }
          if (groupHeight + boxPadY < usableHeight) ensureBlock(groupHeight);
        }
        if (block.type === "table") {
          const layout = tableLayout(block);
          const firstChunk = layout.headerHeight + (layout.rowHeights[0] || 0) + 6;
          ensureBlock(Math.min(layout.total, firstChunk + boxPadY));
          const drawHeader = () => drawTableRow(block.headers, layout, bold, true);
          if (y - layout.headerHeight < pageBottom + boxPadY) {
            closeFragment();
            continuation = true;
            newPage();
            openFragment();
          }
          drawHeader();
          block.rows.forEach((row, rowIndex) => {
            const rowH = layout.rowHeights[rowIndex];
            if (y - rowH < pageBottom + boxPadY) {
              closeFragment();
              continuation = true;
              newPage();
              openFragment();
              drawHeader();
            }
            drawTableRow(row, layout, regular, false);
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
            wrapText(block.caption, regular, 9, innerWidth).forEach((line) => {
              page.drawText(line, {
                x: margin + boxPadX,
                y: y - 9,
                size: 9,
                font: regular,
                color: rgb(0.3, 0.35, 0.4),
              });
              y -= lineHeight(9);
            });
            y -= 4;
          }
          y -= 4;
          return;
        }

        const lines = wrapText(block.text, block.font, block.size, innerWidth);
        lines.forEach((line, index) => {
          const remaining = (lines.length - index) * lineHeight(block.size);
          const keepTogether = index === 0 ? Math.min(remaining, lineHeight(block.size) * 2) : lineHeight(block.size);
          ensureBlock(keepTogether);
          page.drawText(line, {
            x: margin + boxPadX,
            y: y - block.size,
            size: block.size,
            font: block.font,
            color: block.color,
          });
          y -= lineHeight(block.size);
        });
      });
      closeFragment();
    }

    const logoWidth = 210;
    const logoHeight = logoWidth * (logo.height / logo.width);
    page.drawImage(logo, {
      x: margin,
      y: y - logoHeight,
      width: logoWidth,
      height: logoHeight,
    });
    y -= logoHeight + 16;

    drawHeaderLines("Käyttöönottotarkastuspöytäkirja", bold, 16, rgb(0.1, 0.14, 0.18));
    drawHeaderLines("ST 51.21.05", regular, 10, rgb(0.3, 0.35, 0.4));
    y -= 8;

    const sections = Array.from(form.querySelectorAll("section[data-section]"));
    const closing = sections.find((section) => section.getAttribute("data-section") === "Havaitut puutteet");

    function sectionBlocks(section) {
      return collectSectionContent(section).map((item) => {
        if (item.type === "table") return item;
        return {
          type: "text",
          text: item.text,
          font: item.bold ? bold : regular,
          size: 10,
          color: rgb(0.1, 0.12, 0.15),
        };
      });
    }

    sections.forEach((section) => {
      const title = section.getAttribute("data-section");
      if (title === "Kansikuva" || title === "Kuvat" || title === "Liite" || title === "Havaitut puutteet" || title === "Allekirjoitus") return;
      drawBoxedSection(title, sectionBlocks(section));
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

    if (closing) drawBoxedSection("Havaitut puutteet", sectionBlocks(closing));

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

  clearButton.addEventListener("click", () => {
    const confirmed = window.confirm("Oletko varma, että haluat tyhjentää muut kentät? Perustiedot säilyvät.");
    if (!confirmed) return;
    clearForm();
  });

  button.addEventListener("click", async () => {
    button.disabled = true;
    setStatus("Luodaan PDF…", false);
    try {
      await generatePdf();
      setStatus("PDF ladattiin.", false);
    } catch (error) {
      console.error(error);
      setStatus("PDF:n luonti epäonnistui.", true);
    } finally {
      button.disabled = false;
    }
  });
})();
