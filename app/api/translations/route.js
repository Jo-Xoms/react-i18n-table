import fs from "fs";
import path from "path";

const i18nDir = path.resolve("src/assets/i18n"); 

export async function GET() {
  try {
    const files = fs.readdirSync(i18nDir).filter((f) => f.endsWith(".json"));

    const translations = {};

    for (const file of files) {
      const lang = file.replace(".json", "");
      const filePath = path.join(i18nDir, file);
      const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));

      Object.entries(data).forEach(([key, value]) => {
        if (!translations[key]) translations[key] = { id: key };
        translations[key][lang] = value;
      });
    }

    const result = Object.values(translations);

    return new Response(JSON.stringify(result), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("API error:", error.message);
    return new Response(
      JSON.stringify({ error: "Ошибка сервера: " + error.message }),
      { status: 500 }
    );
  }
}
