import fs from "node:fs";
import path from "node:path";
const [id, title, source, note, tags = "", image] = process.argv.slice(2);
if (!/^[a-z0-9][a-z0-9-]*$/.test(id) || !title || !source || !note)
  throw Error(
    "用法 pnpm collect <id> <标题> <来源> <亮点> [逗号分隔标签] [图片文件]",
  );
const dir = "inspirations";
fs.mkdirSync(dir, { recursive: true });
const entry = {
  id,
  title,
  source,
  note,
  tags: tags
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean),
  date: new Date().toLocaleDateString("sv-SE"),
  component: null,
  image: undefined as string | undefined,
};
const target = path.join(dir, id + ".json");
if (fs.existsSync(target)) throw Error("该灵感已存在 " + id);
let copiedImage: string | null = null;
try {
  if (image) {
    const ext = path.extname(image).toLowerCase();
    if (![".png", ".webp", ".jpg", ".jpeg"].includes(ext))
      throw Error("支持 PNG、WebP、JPEG");
    entry.image = id + ext;
    copiedImage = path.join(dir, entry.image);
    fs.copyFileSync(image, copiedImage, fs.constants.COPYFILE_EXCL);
  }
  fs.writeFileSync(target, JSON.stringify(entry, null, 2) + "\n", {
    flag: "wx",
  });
} catch (error) {
  if (copiedImage && fs.existsSync(copiedImage)) {
    try {
      fs.unlinkSync(copiedImage);
    } catch {}
  }
  throw error;
}
console.log("已收录", target);
