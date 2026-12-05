// Puts the program's icon and name into "Dosya Arsivi.exe" (Windows shows them in Explorer and the taskbar).
const fs = require("fs"), path = require("path");
exports.default = async ctx => {
  if (ctx.electronPlatformName !== "win32") return;
  const R = await import("resedit");
  const exe = path.join(ctx.appOutDir, "Dosya Arsivi.exe");
  const bin = R.NtExecutable.from(fs.readFileSync(exe), {ignoreCert: true});
  const res = R.NtExecutableResource.from(bin);
  const ico = R.Data.IconFile.from(fs.readFileSync(path.join(__dirname, "build", "icon.ico")));
  const groups = R.Resource.IconGroupEntry.fromEntries(res.entries);
  const g = groups[0];
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g ? g.id : 1, g ? g.lang : 1033, ico.icons.map(i => i.data));
  const vi = R.Resource.VersionInfo.fromEntries(res.entries)[0] || R.Resource.VersionInfo.createEmpty();
  const langs = vi.getAllLanguagesForStringValues();
  const lang = langs[0] || {lang: 1033, codepage: 1200};
  vi.setStringValues(lang, {ProductName: "Dosya Arşivi", FileDescription: "Dosya Arşivi", CompanyName: "Dosya Arşivi", LegalCopyright: "Dosya Arşivi", OriginalFilename: "Dosya Arsivi.exe", InternalName: "Dosya Arsivi"});
  const [a, b, c] = ctx.packager.appInfo.version.split(".").map(n => +n || 0);
  vi.setFileVersion(a, b, c, 0, lang.lang); vi.setProductVersion(a, b, c, 0, lang.lang);
  vi.outputToResourceEntries(res.entries);
  res.outputResource(bin);
  fs.writeFileSync(exe, Buffer.from(bin.generate()));
  console.log("  • icon and name written into", path.basename(exe));
};
