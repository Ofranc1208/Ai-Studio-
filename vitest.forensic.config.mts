import path from "node:path";


const project = "C:/Users/oscar/AppData/Local/AI-Production-Studio";
const here = "C:/Users/oscar/AppData/Local/Temp/claude/s/134229115766/scratchpad/forensic";

export default ({
  root: project,
  test: {
    environment: "node",
    globals: true,
    dir: here,
    include: ["**/*.forensic.ts"],
    testTimeout: 120_000,
    fileParallelism: false,
  },
  resolve: { alias: { "@": path.resolve(project, "src") } },
});
