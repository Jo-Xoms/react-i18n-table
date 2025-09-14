import express from "express"
import path from "path"
import { fileURLToPath } from "url"
import fs from "fs/promises"

const app = express()
const PORT = 3001

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

app.use(express.json()) 


app.get("/api/translations", async (req, res) => {
  try {
    const i18nDir = path.join(__dirname, "../src/assets/i18n")
    const files = await fs.readdir(i18nDir)

    const translations = {}

    for (const file of files) {
      if (file.endsWith(".json")) {
        const content = await fs.readFile(path.join(i18nDir, file), "utf-8")
        const lang = path.basename(file, ".json")
        const data = JSON.parse(content)
        Object.entries(data).forEach(([key, value]) => {
          if (!translations[key]) translations[key] = { id: key }
          translations[key][lang] = value
        })
      }
    }

    const result = Object.values(translations)
    res.json(result)
  } catch (err) {
    console.error("Ошибка при загрузке:", err)
    res.status(500).json({ error: "Ошибка при загрузке переводов" })
  }
})

app.put("/api/translations", async (req, res) => {
  try {
    const updatedRow = req.body

    if (!updatedRow.id) {
      return res.status(400).json({ error: "Missing 'id' in request body" })
    }

    const i18nDir = path.join(__dirname, "../src/assets/i18n")
    const files = await fs.readdir(i18nDir)

    for (const file of files) {
      if (!file.endsWith(".json")) continue

      const lang = path.basename(file, ".json")
      const filePath = path.join(i18nDir, file)
      const content = await fs.readFile(filePath, "utf-8")
      const data = JSON.parse(content)

      if (updatedRow[lang] !== undefined) {
        data[updatedRow.id] = updatedRow[lang]
        await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf-8")
      }
    }

    res.json({ success: true, message: "Перевод обновлён" })
  } catch (e) {
    res.status(500).json({ error: "Ошибка на сервере: " + e.message })
  }
})

// === Запуск сервера ===
app.listen(PORT, () => {
  console.log(`✅ Express сервер запущен: http://localhost:${PORT}`)
})
