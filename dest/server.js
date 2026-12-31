const express = require("express");
const dns = require("dns");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const { countAnimations } = require("../api/animations");
const { requireDatabase } = require("../api/database");
const exerciseRoutes = require("../api/exerciseRoutes");
const imageRoutes = require("../api/imageRoutes");
const Exercise = require("../api/Exercise");
const openApi = require("../openapi.json");
const { logInternalError } = require("../api/routes/exercises/shared");
const { getDocsUrl } = require("../api/docsUrl");
const { errorHandler, notFoundHandler } = require("../api/errorHandlers");
const { setImageCache } = require("../api/httpCache");
const { IMAGES_DIRECTORY, mediaRedirect } = require("../api/media");

const DOCS_URL = getDocsUrl();
const dnsServersRaw = process.env.DNS_SERVERS;
const app = express();

mongoose.set("strictQuery", false);

const dnsServers = typeof dnsServersRaw === "string" ? dnsServersRaw.trim() : "";
const hasCustomDns =
  dnsServers.length > 0 &&
  dnsServers.toLowerCase() !== "undefined" &&
  dnsServers.toLowerCase() !== "null";

if (hasCustomDns) {
  const servers = dnsServers
    .split(",")
    .map((server) => server.trim())
    .filter(Boolean);
  if (servers.length) {
    dns.setServers(servers);
  }
}

app.use(cors({ exposedHeaders: ["X-Total-Count"] }));
app.use(express.json());
app.use("/exercises", mediaRedirect, express.static(IMAGES_DIRECTORY, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith(".jpg")) setImageCache(res);
  },
}));
// As imagens são arquivos do projeto e respondem mesmo sem o banco
app.use("/api/exercises", imageRoutes);
app.use("/api/exercises", requireDatabase, exerciseRoutes);

// Especificação usada para gerar a documentação
app.get("/openapi.json", (req, res) => {
  res.set("Cache-Control", "public, max-age=0, s-maxage=3600");
  res.json(openApi);
});

// Endpoint para contar exercícios e imagens
app.get("/stats", requireDatabase, async (req, res) => {
  try {
    const totalExercises = await Exercise.countDocuments({});
    const totalImages = totalExercises * 2;
    res.json({ totalExercises, totalImages, totalAnimations: countAnimations() });
  } catch (error) {
    logInternalError("[stats] Failed to count exercises", error);
    res.status(500).json({ message: "Erro ao buscar estatísticas" });
  }
});

// Endpoint para verificar se a API está ativa
app.get("/api/ping", (req, res) => {
  res.status(200).send("pong");
});

// Rota principal 
app.get("/", (req, res) => res.redirect(302, DOCS_URL));

// Rota para a documentação
app.get("/docs", (req, res) => res.redirect(302, DOCS_URL));


// Respostas de erro sempre em JSON
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
