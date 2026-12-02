import { preserveAvailableHistory, startHistoryPreserver } from "../src/lib/history/preserve";

const watch = process.argv.includes("--watch");

async function main() {
  const once = await preserveAvailableHistory();
  console.log(JSON.stringify(once, null, 2));
  if (once.error) process.exitCode = 1;
  if (watch) {
    startHistoryPreserver(15_000);
    console.log("Watching /history every 15s. Ctrl+C to stop.");
    await new Promise(() => undefined);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
