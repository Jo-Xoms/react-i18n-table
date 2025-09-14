import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import chalk from "chalk";
import fetch from "node-fetch";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let configPath = path.resolve(__dirname, "../i18n.config.json");
if (!fs.existsSync(configPath)) {
  configPath = path.resolve(__dirname, "i18n.config.json");
}

if (!fs.existsSync(configPath)) {
  console.error(chalk.red("❌ Файл i18n.config.json не найден!"));
  process.exit(1);
}

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));

const projectRoot = path.resolve(__dirname, "..");
const i18nDir = path.resolve(projectRoot, config.dir);

const masterLang = config.masterLang || "en";
const langs = config.langs;

const masterFile = path.join(i18nDir, `${masterLang}.json`);
let masterData;

try {
  masterData = JSON.parse(fs.readFileSync(masterFile, "utf8"));
} catch (err) {
  console.error(chalk.red(`❌ Ошибка при чтении файла ${masterLang}.json:`), err.message);
  process.exit(1);
}


const endpoints = [
  "https://translate.flossboxin.org.in",
  "https://lt.blitzw.in",
  "https://libretranslate.com"
];

async function translateText(text, targetLang) {
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(`${endpoint}/translate`, {
        method: "POST",
        body: JSON.stringify({
          q: text,
          source: "en",
          target: targetLang,
          format: "text",
        }),
        headers: { "Content-Type": "application/json" },
      });

      if (res.status === 429) {
        console.error(chalk.red(`⏳ ${endpoint} вернул 429 (Too Many Requests)`));
        await new Promise(r => setTimeout(r, 2000));
        continue;
      }

      if (!res.ok) {
        console.error(chalk.red(`❌ ${endpoint} вернул статус ${res.status}`));
        continue;
      }

      const data = await res.json();
      if (data.error) {
        console.error(chalk.red(`❌ Ошибка API на ${endpoint}: ${data.error}`));
        continue;
      }

      
      await new Promise(r => setTimeout(r, 1200));

      return data.translatedText;
    } catch (err) {
      console.error(chalk.red(`⚠️ ${endpoint} недоступен: ${err.message}`));
      continue;
    }
  }


  return text;
}

const findMissingKeys = (target, source, prefix = "") => {
  let missing = [];
  for (const key in source) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof source[key] === "object" && !Array.isArray(source[key])) {
      missing = missing.concat(findMissingKeys(target[key] || {}, source[key], fullKey));
    } else {
      if (!(key in target)) {
        missing.push(fullKey);
      }
    }
  }
  return missing;
};

const findExtraKeys = (target, source, prefix = "") => {
  let extra = [];
  for (const key in target) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (!(key in source)) {
      extra.push(fullKey);
    } else if (typeof target[key] === "object" && !Array.isArray(target[key])) {
      extra = extra.concat(findExtraKeys(target[key], source[key], fullKey));
    }
  }
  return extra;
};

const sortObject = (obj) =>
  Object.keys(obj)
    .sort()
    .reduce((acc, key) => {
      acc[key] =
        typeof obj[key] === "object" && !Array.isArray(obj[key])
          ? sortObject(obj[key])
          : obj[key];
      return acc;
    }, {});

const args = process.argv.slice(2);
const isCheck = args.includes("--check");
const isFix = args.includes("--fix");

if (!isCheck && !isFix) {
  console.error(chalk.red("❌ Укажи режим: --check или --fix"));
  process.exit(1);
}

let report = [];

async function fillMissingKeys(target, source, lang) {
  for (const key in source) {
    if (typeof source[key] === "object" && !Array.isArray(source[key])) {
      if (!target[key]) target[key] = {};
      await fillMissingKeys(target[key], source[key], lang);
    } else {
      if (!(key in target)) {
        const translated = await translateText(source[key], lang);
        target[key] = translated;
        console.log(chalk.blue(`🌍 ${lang}: "${source[key]}" → "${translated}"`));
      }
    }
  }
}

(async () => {
  for (const lang of langs) {
    if (lang === masterLang) continue;

    const filePath = path.join(i18nDir, `${lang}.json`);
    let data = {};

    try {
      if (fs.existsSync(filePath)) {
        data = JSON.parse(fs.readFileSync(filePath, "utf8"));
      } else {
        console.log(chalk.yellow(`⚠️ Файл ${lang}.json не найден, создаю новый...`));
      }

      const missing = findMissingKeys(data, masterData);
      const extra = findExtraKeys(data, masterData);

      if (isCheck) {
        if (missing.length || extra.length) {
          console.error(chalk.red(`❌ ${lang}.json не синхронизирован!`));
          if (missing.length) {
            console.log(chalk.yellow("   Недостающие ключи:"), missing);
          }
          if (extra.length) {
            console.log(chalk.gray("   Лишние ключи:"), extra);
          }
          process.exitCode = 1;
        } else {
          console.log(chalk.green(`✅ ${lang}.json в порядке`));
        }
      }

      if (isFix) {
        if (fs.existsSync(filePath)) {
          const backupDir = path.join(projectRoot, "backup_i18n");
          if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir);
          fs.copyFileSync(filePath, path.join(backupDir, `${lang}.json.bak`));
        }

        await fillMissingKeys(data, masterData, lang);

        fs.writeFileSync(filePath, JSON.stringify(sortObject(data), null, 2), "utf8");
        console.log(chalk.green(`✅ Синхронизирован и переведен: ${lang}.json`));
      }

      report.push({
        lang,
        missing: missing.length,
        extra: extra.length,
      });
    } catch (err) {
      console.error(chalk.red(`❌ Ошибка при синхронизации ${lang}.json:`), err.message);
    }
  }

  console.log("\n✨ Отчёт:");
  report.forEach((r) => {
    if (r.missing || r.extra) {
      console.log(
        `- ${r.lang}: ${r.missing ? chalk.yellow(`${r.missing} недостающих`) : ""} ${
          r.extra ? chalk.gray(`${r.extra} лишних`) : ""
        }`
      );
    } else {
      console.log(chalk.green(`- ${r.lang}: всё в порядке`));
    }
  });
})();
