const { spawn } = require("node:child_process");
const path = require("node:path");

const rootDir = path.resolve(__dirname, "..");

function run(command, args, cwd = rootDir) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: "inherit",
      shell: true,
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(`${command} ${args.join(" ")} exited with code ${code}`),
        );
      }
    });
  });
}

(async () => {
  console.log("[db] Generating Prisma client...");
  try {
    await run(
      "npm",
      ["--prefix", "backend", "run", "prisma:generate"],
      rootDir,
    );
    console.log("[db] Applying Prisma migrations to PostgreSQL...");
    await run("npm", ["--prefix", "backend", "run", "prisma:deploy"], rootDir);
  } catch (error) {
    console.error("Database setup failed:", error.message);
    process.exit(1);
  }

  console.log("[backend] Starting backend...");
  const backend = spawn("npm", ["--prefix", "backend", "run", "dev"], {
    cwd: rootDir,
    stdio: "inherit",
    shell: true,
  });

  console.log("[frontend] Starting Expo app...");
  const frontend = spawn("npm", ["run", "start"], {
    cwd: rootDir,
    stdio: "inherit",
    shell: true,
  });

  const exitHandler = (code) => {
    process.exit(code ?? 0);
  };

  backend.on("exit", exitHandler);
  frontend.on("exit", exitHandler);
})();
