const {
  buildPlan, parseArguments, planRestore, planRevision, toOperation,
} = require("../scripts/apply-pt-br-revision");
const revisions = require("../scripts/data/pt-br-revision.json");

const revision = { id: "A", steps: 2, name: ["Anca", "Quadril"], instructions: [[1, "as ancas", "os quadris"]] };
const exercise = () => ({
  id: "A",
  name: { en: "Hip", pt: "Anca" },
  instructions: { en: ["1", "2"], pt: ["igual", "as ancas"] },
});

describe("pt-BR revision script", () => {
  it("changes only the reviewed Portuguese texts", () => {
    const { update } = buildPlan([exercise()], [revision], planRevision);
    expect(toOperation(update[0])).toEqual({
      updateOne: {
        filter: { id: "A", "name.pt": "Anca", "instructions.pt": ["igual", "as ancas"] },
        update: { $set: { "name.pt": "Quadril", "instructions.pt": ["igual", "os quadris"] } },
      },
    });
  });

  it("skips edited, applied and missing exercises", () => {
    const edited = exercise();
    edited.instructions.pt[1] = "outro texto";
    expect(planRevision(edited, revision).status).toBe("changed");
    expect(planRevision({ id: "A" }, revision).status).toBe("changed");
    const applied = exercise();
    applied.name.pt = "Quadril";
    applied.instructions.pt[1] = "os quadris";
    expect(planRevision(applied, revision).status).toBe("done");
    expect(buildPlan([], [revision], planRevision).missing).toEqual(["A"]);
  });

  it("restores a backup only while the applied text is intact", () => {
    const [entry] = buildPlan([exercise()], [revision], planRevision).update;
    const applied = { id: "A", name: { pt: "Quadril" }, instructions: { pt: ["igual", "os quadris"] } };
    expect(planRestore(applied, entry)).toMatchObject({ status: "update", after: entry.before });
    expect(planRestore(exercise(), entry).status).toBe("done");
    expect(planRestore({ ...applied, name: { pt: "Novo" } }, entry).status).toBe("changed");
  });

  it("simulates by default and rejects unknown arguments", () => {
    expect(parseArguments([])).toEqual({ apply: false, restore: null });
    expect(() => parseArguments(["--aply"])).toThrow("--aply");
    expect(() => parseArguments(["--restore", "--apply"])).toThrow("--restore");
  });

  it("has valid data with unique ids and unchanged numbers", () => {
    expect(new Set(revisions.map(({ id }) => id)).size).toBe(revisions.length);
    for (const { name, instructions = [], steps } of revisions) {
      expect(name || instructions.length > 0).toBeTruthy();
      for (const [index, from, to] of instructions) {
        expect(index).toBeLessThan(steps);
        expect(to.match(/\d+/g)).toEqual(from.match(/\d+/g));
      }
    }
  });
});
