/* Storage and transport for a whole-form snapshot. A snapshot is a plain object
   whose binary parts (images, signature, PDF attachments) are Uint8Arrays. */
window.ProtocolSnapshot = (() => {
  const VERSION = 2;

  const DB_NAME = "tarkastuspoytakirja";
  const STORE = "lomake";
  const RECORD_KEY = "tallennettu";

  const PAYLOAD_NAME = "tarkastuspoytakirja-lomaketiedot.bin";
  const MAGIC = "TPK1";

  function openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function withStore(mode, run) {
    const db = await openDatabase();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = run(transaction.objectStore(STORE));
        transaction.oncomplete = () => resolve(request.result);
        transaction.onerror = () => reject(transaction.error || request.error);
        transaction.onabort = () => reject(transaction.error || request.error);
      });
    } finally {
      db.close();
    }
  }

  const save = (snapshot) => withStore("readwrite", (store) => store.put(snapshot, RECORD_KEY));
  const load = () => withStore("readonly", (store) => store.get(RECORD_KEY));
  const remove = () => withStore("readwrite", (store) => store.delete(RECORD_KEY));

  /* Payload layout: magic (4 bytes), JSON length (uint32 LE), JSON, binary parts.
     In the JSON each Uint8Array is replaced by { $bin: [offset, length] }. */
  function encode(snapshot) {
    const parts = [];
    let binaryLength = 0;
    const json = new TextEncoder().encode(JSON.stringify(snapshot, (key, value) => {
      if (!(value instanceof Uint8Array)) return value;
      const reference = { $bin: [binaryLength, value.length] };
      parts.push(value);
      binaryLength += value.length;
      return reference;
    }));
    const out = new Uint8Array(8 + json.length + binaryLength);
    out.set(new TextEncoder().encode(MAGIC), 0);
    new DataView(out.buffer).setUint32(4, json.length, true);
    out.set(json, 8);
    let offset = 8 + json.length;
    parts.forEach((part) => {
      out.set(part, offset);
      offset += part.length;
    });
    return out;
  }

  function decode(bytes) {
    if (bytes.length < 8 || new TextDecoder().decode(bytes.subarray(0, 4)) !== MAGIC) {
      throw new Error("Tuntematon lomaketietojen muoto");
    }
    const jsonLength = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true);
    const binaryStart = 8 + jsonLength;
    return JSON.parse(new TextDecoder().decode(bytes.subarray(8, binaryStart)), (key, value) => {
      if (!value || !Array.isArray(value.$bin)) return value;
      const start = binaryStart + value.$bin[0];
      const end = start + value.$bin[1];
      if (!(start >= binaryStart && end >= start && end <= bytes.length)) {
        throw new Error("Lomaketiedot ovat vajaat");
      }
      return bytes.slice(start, end);
    });
  }

  function attachToPdf(pdf, snapshot) {
    return pdf.attach(encode(snapshot), PAYLOAD_NAME, {
      mimeType: "application/octet-stream",
      description: "Lomakkeen tiedot Tuo-toimintoa varten",
      afRelationship: PDFLib.AFRelationship.Data,
    });
  }

  /* pdf-lib can write embedded files but has no reader for them, so walk the
     EmbeddedFiles name tree. Other tools may have split it into Kids nodes. */
  function findFileSpec(node, visited) {
    const { PDFName, PDFDict, PDFArray } = PDFLib;
    if (!(node instanceof PDFDict) || visited.has(node)) return null;
    visited.add(node);
    const names = node.lookup(PDFName.of("Names"));
    if (names instanceof PDFArray) {
      for (let i = 0; i + 1 < names.size(); i += 2) {
        const name = names.lookup(i);
        const spec = names.lookup(i + 1);
        if (name && name.decodeText && name.decodeText() === PAYLOAD_NAME && spec instanceof PDFDict) return spec;
      }
    }
    const kids = node.lookup(PDFName.of("Kids"));
    if (kids instanceof PDFArray) {
      for (let i = 0; i < kids.size(); i += 1) {
        const found = findFileSpec(kids.lookup(i), visited);
        if (found) return found;
      }
    }
    return null;
  }

  /* Returns null when the PDF carries no form data; throws when the file is not
     a readable PDF or its form data is damaged. */
  async function readFromPdf(bytes) {
    const { PDFDocument, PDFName, PDFDict, PDFRawStream, decodePDFRawStream } = PDFLib;
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
    const names = pdf.catalog.lookup(PDFName.of("Names"));
    if (!(names instanceof PDFDict)) return null;
    const spec = findFileSpec(names.lookup(PDFName.of("EmbeddedFiles")), new Set());
    if (!spec) return null;
    const files = spec.lookup(PDFName.of("EF"));
    const stream = files instanceof PDFDict
      ? files.lookup(PDFName.of("F")) || files.lookup(PDFName.of("UF"))
      : null;
    if (!(stream instanceof PDFRawStream)) return null;
    return decode(decodePDFRawStream(stream).decode());
  }

  return { VERSION, save, load, remove, attachToPdf, readFromPdf };
})();
