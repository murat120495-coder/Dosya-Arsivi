// Programın sayfa klasörünü (ui/) web sürümünden hazırlar: kütüphaneler ve yazı tipi içine kopyalanır,
// böylece program internet olmadan çalışır. "npm start" ve "npm run dist" bunu kendiliğinden çalıştırır.
const fs = require("fs"), path = require("path");

const HERE = __dirname, UI = path.join(HERE, "ui"), NM = path.join(HERE, "node_modules");
const WEB = path.join(HERE, "..", "web", "index.html");

let s = fs.readFileSync(WEB, "utf8");
function rep(a, b) {
  const n = s.split(a).length - 1;
  if (n !== 1) throw new Error(`Sayfada beklenen yer ${n} kez bulundu: ${a.slice(0, 80)}`);
  s = s.replace(a, b);
}
rep('CDN = "https://cdnjs.cloudflare.com/ajax/libs/"', 'CDN = "vendor/"');
rep('<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Nunito:wght@400..900&display=swap">',
    '<link rel="stylesheet" href="fonts/nunito.css">');
s = s.replace(/<script type="application\/json" id="claude-artifacts-manifest">[\s\S]*?<\/script>\n/, "");
rep("<title>Dosya Arşivi</title>", '<title>Dosya Arşivi</title>\n<script src="yerel.js"></script>');
if (/googleapis|cdnjs/.test(s)) throw new Error("Sayfada hâlâ dışarıdan yüklenen bir adres var.");

fs.rmSync(UI, {recursive: true, force: true});
fs.mkdirSync(path.join(UI, "fonts"), {recursive: true});
fs.writeFileSync(path.join(UI, "index.html"), s);
fs.copyFileSync(path.join(HERE, "yerel.js"), path.join(UI, "yerel.js"));

const LIBS = {
  "jszip/3.10.1/jszip.min.js": "jszip/dist/jszip.min.js",
  "pdf.js/3.11.174/pdf.min.js": "pdfjs-dist/build/pdf.min.js",
  "pdf.js/3.11.174/pdf.worker.min.js": "pdfjs-dist/build/pdf.worker.min.js",
  "mammoth/1.13.0/mammoth.browser.min.js": "mammoth/mammoth.browser.min.js",
  "xlsx/0.18.5/xlsx.full.min.js": "xlsx/dist/xlsx.full.min.js",
  "pdf-lib/1.17.1/pdf-lib.min.js": "pdf-lib/dist/pdf-lib.min.js",
};
for (const [rel, src] of Object.entries(LIBS)) {
  const out = path.join(UI, "vendor", rel);
  fs.mkdirSync(path.dirname(out), {recursive: true});
  fs.copyFileSync(path.join(NM, src), out);
}

// Nunito yazı tipi: yalnızca latin ve latin-ext (Türkçe harfler latin-ext'te)
const FONT = path.join(NM, "@fontsource-variable", "nunito");
const css = fs.readFileSync(path.join(FONT, "wght.css"), "utf8");
const blocks = [...css.matchAll(/\/\* nunito-(latin(?:-ext)?)-wght-normal \*\/\s*(@font-face\s*\{[^}]*\})/g)];
if (blocks.length !== 2) throw new Error(`Yazı tipi tanımı bulunamadı (${blocks.length})`);
const faces = blocks.map(([, name, face]) => {
  const file = `nunito-${name}-wght-normal.woff2`;
  fs.copyFileSync(path.join(FONT, "files", file), path.join(UI, "fonts", file));
  return face.replace(/['"]Nunito Variable['"]/g, "'Nunito'").replace(/url\(\.\/files\/(nunito-[a-z-]+-wght-normal\.woff2)\)/g, "url($1)");
});
fs.writeFileSync(path.join(UI, "fonts", "nunito.css"), faces.join("\n") + "\n");

let count = 0;
(function walk(d) { for (const e of fs.readdirSync(d, {withFileTypes: true})) e.isDirectory() ? walk(path.join(d, e.name)) : count++; })(UI);
console.log(`ui/ hazır: ${count} dosya`);
