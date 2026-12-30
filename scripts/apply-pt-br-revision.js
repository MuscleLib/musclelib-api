// Applies the reviewed Brazilian Portuguese texts in scripts/data/pt-br-revision.json.
//
//   node scripts/apply-pt-br-revision.js                    simulate (default, no writes)
//   node scripts/apply-pt-br-revision.js --apply            back up, then write
//   node scripts/apply-pt-br-revision.js --restore <file>   simulate undoing a backup
//   node scripts/apply-pt-br-revision.js --restore <file> --apply
//
// Only name.pt and instructions.pt change, and only while they still match the
// text that was reviewed. Anything edited since then is skipped and reported.
require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const mongoose = require("mongoose");

const REVISION_FILE = path.join(__dirname, "data", "pt-br-revision.json");
const BACKUP_DIRECTORY = path.join(__dirname, "..", "backups");

const readTexts = (exercise) => ({
  name: exercise.name?.pt,
  instructions: exercise.instructions?.pt,
});

// Returns { status: "update" | "done" | "changed", before, after }.
const planRevision = (exercise, revision) => {
  const before = readTexts(exercise);
  const pairs = [];
  if (revision.name) pairs.push([before.name, ...revision.name]);
  if (revision.instructions) {
    if (!Array.isArray(before.instructions) || before.instructions.length !== revision.steps) {
      return { status: "changed" };
    }
    for (const [index, from, to] of revision.instructions) {
      pairs.push([before.instructions[index], from, to]);
    }
  }

  if (pairs.every(([current, , to]) => current === to)) return { status: "done" };
  if (!pairs.every(([current, from]) => current === from)) return { status: "changed" };

  const after = { ...before };
  if (revision.name) after.name = revision.name[1];
  if (revision.instructions) {
    after.instructions = [...before.instructions];
    for (const [index, , to] of revision.instructions) after.instructions[index] = to;
  }
  return { status: "update", before, after };
};

const planRestore = (exercise, { before, after }) => {
  const current = readTexts(exercise);
  if (isDeepStrictEqual(current, before)) return { status: "done" };
  if (!isDeepStrictEqual(current, after)) return { status: "changed" };
  return { status: "update", before: current, after: before };
};

const buildPlan = (exercises, entries, planEntry) => {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const plan = { update: [], done: [], changed: [], missing: [] };
  for (const entry of entries) {
    const exercise = byId.get(entry.id);
    if (!exercise) {
      plan.missing.push(entry.id);
      continue;
    }
    const { status, before, after } = planEntry(exercise, entry);
    plan[status].push(status === "update" ? { id: entry.id, before, after } : entry.id);
  }
  return plan;
};

// The filter repeats the previous text, so an edit made after the read is not overwritten.
const toOperation = ({ id, before, after }) => {
  const filter = { id };
  const $set = {};
  for (const field of ["name", "instructions"]) {
    if (isDeepStrictEqual(before[field], after[field])) continue;
    filter[`${field}.pt`] = before[field];
    $set[`${field}.pt`] = after[field];
  }
  return { updateOne: { filter, update: { $set } } };
};

const parseArguments = (argv) => {
  const options = { apply: false, restore: null };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--apply") options.apply = true;
    else if (argv[index] === "--restore" && argv[index + 1] && !argv[index + 1].startsWith("--")) {
      options.restore = argv[(index += 1)];
    } else throw new Error(`Argumento inválido: ${argv[index]}`);
  }
  return options;
};

const report = (plan) => {
  console.log(`A atualizar: ${plan.update.length}`);
  console.log(`Já atualizados: ${plan.done.length}`);
  console.log(`Ignorados, texto diferente do revisado: ${plan.changed.length}`);
  console.log(`Ignorados, não encontrados: ${plan.missing.length}`);
  if (plan.changed.length > 0) console.log(`  Diferentes: ${plan.changed.join(", ")}`);
  if (plan.missing.length > 0) console.log(`  Não encontrados: ${plan.missing.join(", ")}`);
};

const run = async (argv) => {
  const { apply, restore } = parseArguments(argv);
  const { MONGODB_URI, MONGODB_NAME } = process.env;
  if (!MONGODB_URI || !MONGODB_NAME) {
    throw new Error("Defina MONGODB_URI e MONGODB_NAME no arquivo .env.");
  }

  const entries = JSON.parse(fs.readFileSync(restore || REVISION_FILE, "utf8"));
  await mongoose.connect(MONGODB_URI, { dbName: MONGODB_NAME });
  const collection = mongoose.connection.collection("exercises");
  const exercises = await collection
    .find({ id: { $in: entries.map(({ id }) => id) } })
    .project({ id: 1, name: 1, instructions: 1 })
    .toArray();

  const plan = buildPlan(exercises, entries, restore ? planRestore : planRevision);
  console.log(`Banco: ${MONGODB_NAME} | ${restore ? "restauração" : "revisão pt-BR"}`);
  report(plan);

  if (!apply) {
    console.log("Simulação: nada foi gravado. Use --apply para gravar.");
    return;
  }
  if (plan.update.length === 0) {
    console.log("Nada a gravar.");
    return;
  }

  fs.mkdirSync(BACKUP_DIRECTORY, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFile = path.join(BACKUP_DIRECTORY, `pt-br-${timestamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(plan.update, null, 2), { flag: "wx" });
  console.log(`Backup: ${backupFile}`);

  const result = await collection.bulkWrite(plan.update.map(toOperation), { ordered: false });
  console.log(`Gravados: ${result.modifiedCount} de ${plan.update.length}`);
  if (result.matchedCount !== plan.update.length) {
    console.warn("Alguns textos mudaram durante a execução e foram mantidos. Rode a simulação de novo.");
    process.exitCode = 1;
  }
};

if (require.main === module) {
  run(process.argv.slice(2))
    .catch((error) => {
      // Do not print the full error: it can contain the connection string.
      console.error("Falha:", error.name === "Error" ? error.message : error.name);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { buildPlan, parseArguments, planRestore, planRevision, toOperation };
