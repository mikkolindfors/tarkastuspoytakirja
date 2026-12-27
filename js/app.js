(() => {
  const form = document.getElementById("protocol");
  const button = document.getElementById("pdf-button");
  const statusEl = document.getElementById("pdf-status");
  const imageInput = document.getElementById("image-input");
  const imageList = document.getElementById("image-list");
  const images = [];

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
      img.alt = image.name;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Poista";
      remove.addEventListener("click", () => {
        images.splice(index, 1);
        renderImages();
      });
      item.append(img, remove);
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
      images.push({ name: file.name, dataUrl });
    }
    imageInput.value = "";
    renderImages();
  });

  function fieldValue(el) {
    if (el.type === "checkbox") return el.checked ? "kyllä" : "";
    return (el.value || "").trim();
  }

  function labelFor(el, context) {
    const parts = [];
    if (context) parts.push(context);
    if (el.getAttribute("aria-label")) parts.push(el.getAttribute("aria-label"));
    else {
      const field = el.closest(".field");
      const check = el.closest(".check");
      const span = (field || check) && (field || check).querySelector("span");
      if (span && span.textContent.trim()) parts.push(span.textContent.trim());
    }
    return parts.join(", ");
  }

  function collectSection(section) {
    const lines = [];
    let heading = "";
    let itemTitle = "";
    const walk = (node) => {
      if (node.nodeType !== 1) return;
      if (node.matches("h3")) heading = node.textContent.trim();
      if (node.matches(".item-title")) itemTitle = node.textContent.replace(/\s+/g, " ").trim();
      if (node.matches("input, textarea")) {
        if (node.type === "file" || node.type === "button") return;
        const value = fieldValue(node);
        if (!value) return;
        const context = node.closest(".item") ? itemTitle : heading;
        const label = labelFor(node, context);
        if (node.type === "checkbox") lines.push(label || "Valittu");
        else lines.push(label ? `${label}: ${value}` : value);
        return;
      }
      Array.from(node.children).forEach(walk);
    };
    walk(section);
    return lines;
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
    paragraphs.forEach((paragraph) => {
      const words = paragraph.split(/\s+/).filter(Boolean);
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
    let page = pdf.addPage(pageSize);
    let y = pageSize[1] - margin;

    function newPage() {
      page = pdf.addPage(pageSize);
      y = pageSize[1] - margin;
    }

    function ensure(height) {
      if (y - height < margin) newPage();
    }

    function drawLines(text, font, size, color) {
      const lines = wrapText(text, font, size, maxWidth);
      lines.forEach((line) => {
        ensure(size + 4);
        page.drawText(line, { x: margin, y: y - size, size, font, color });
        y -= size + 4;
      });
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

    drawLines("Käyttöönottotarkastuspöytäkirja", bold, 16, rgb(0.1, 0.14, 0.18));
    drawLines("ST 51.21.05", regular, 10, rgb(0.3, 0.35, 0.4));
    y -= 8;

    const sections = Array.from(form.querySelectorAll("section[data-section]"));
    const closing = sections.find((section) => section.getAttribute("data-section") === "Havaitut puutteet");

    function drawSection(section) {
      const title = section.getAttribute("data-section");
      const lines = collectSection(section);
      if (!lines.length) return;
      y -= 6;
      drawLines(title, bold, 12, rgb(0.08, 0.35, 0.33));
      lines.forEach((line) => drawLines(line, regular, 10, rgb(0.1, 0.12, 0.15)));
    }

    sections.forEach((section) => {
      const title = section.getAttribute("data-section");
      if (title === "Kuvat" || title === "Havaitut puutteet") return;
      drawSection(section);
    });

    if (images.length) {
      y -= 8;
      drawLines("Kuvat", bold, 12, rgb(0.08, 0.35, 0.33));
      for (const image of images) {
        const png = await pdf.embedPng(await pngBytesFromSrc(image.dataUrl));
        const maxImgWidth = maxWidth;
        const maxImgHeight = 320;
        let width = png.width;
        let height = png.height;
        const scale = Math.min(maxImgWidth / width, maxImgHeight / height, 1);
        width *= scale;
        height *= scale;
        ensure(height + 18);
        if (image.name) drawLines(image.name, regular, 9, rgb(0.3, 0.35, 0.4));
        page.drawImage(png, { x: margin, y: y - height, width, height });
        y -= height + 12;
      }
    }

    if (closing) drawSection(closing);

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
