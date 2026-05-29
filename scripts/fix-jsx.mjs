import fs from "fs";
import path from "path";

function walk(dir, files = []) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p, files);
    else if (p.endsWith(".tsx")) files.push(p);
  }
  return files;
}

const close = "</" + "motion.div>".slice(0, 1) + "div>";

for (const file of walk(path.join(process.cwd(), "src"))) {
  let t = fs.readFileSync(file, "utf8");
  if (!t.includes("motion.div") && !t.includes("</motion.div>")) continue;
  if (t.includes("framer-motion")) continue;
  t = t.replace(/<motion\.motion\.div/g, "<div");
  t = t.replace(/<motion\.div/g, "<div");
  t = t.replace(/<\/motion\.div>/g, close);
  fs.writeFileSync(file, t);
  console.log(file);
}
