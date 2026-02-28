import "dotenv/config";
import express from "express";
import cors from "cors";
import OpenAI from "openai";
import { initDB } from "./database.js";

const app = express();
const PORT = 4000;

app.use(cors());
app.use(express.json());

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Inicializar base de datos
let db;
(async () => {
  db = await initDB();
  console.log("Base de datos SQLite lista");
})();

app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "La variable messages debe ser un array no vacío",
      });
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "La variable messages debe ser un array no vacío",
      });
    }

    const safeMessages = messages
      .filter(
        (m) =>
          m &&
          typeof m.content === "string" &&
          typeof m.role === "string"
      )
      .slice(-20);

    const lastUserMessage = safeMessages[safeMessages.length - 1];

    if (!lastUserMessage || lastUserMessage.role !== "user") {
      return res.status(400).json({
        error: "No se encontró un mensaje válido del usuario",
      });
    }

    // Guardar mensaje del usuario
    await db.run(
      "INSERT INTO messages (role, content) VALUES (?, ?)",
      lastUserMessage.role,
      lastUserMessage.content
    );

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      input: [
        {
          role: "system",
          content:
            "Eres un asistente útil y amigable. Responde en español latino.",
        },
        ...safeMessages,
      ],
    });

    const replyText = response.output_text || "No se obtuvo respuesta";

    // Guardar respuesta del assistant
    await db.run(
      "INSERT INTO messages (role, content) VALUES (?, ?)",
      "assistant",
      replyText
    );

    return res.json({
      reply: replyText,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error: "Error al procesar la solicitud",
    });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor escuchando en http://localhost:${PORT}`);
});