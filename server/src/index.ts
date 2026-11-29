import { createApp } from "./app.js";
import { config } from "./config.js";
import { usingEphemeralSecret } from "./modules/auth/auth.js";
import { isValidHash } from "./modules/auth/password.js";
import { cleanupStaleUploads, markInterruptedUploads } from "./modules/mods/service.js";
import { startPlayerTracking } from "./modules/players/service.js";
import { importResultFiles } from "./modules/results/importer.js";
import { startLapListener } from "./modules/results/listener.js";
import { resumeSharing } from "./modules/sharing/service.js";

if (!isValidHash(config.adminPasswordHash)) {
  console.error("ADMIN_PASSWORD_HASH is missing or invalid. Run `npm run hash-password` and put the result in .env");
  process.exit(1);
}
if (usingEphemeralSecret) {
  console.warn("SESSION_SECRET is not set, using a random one: sessions will be lost on every restart");
}

await markInterruptedUploads();
void cleanupStaleUploads();
setInterval(() => void cleanupStaleUploads(), 60 * 60 * 1000).unref();
startPlayerTracking();
startLapListener();
void importResultFiles().catch((e: Error) => console.error("Importing results failed:", e.message));
setInterval(() => void importResultFiles().catch(() => {}), 10 * 60 * 1000).unref();
void resumeSharing().catch((e: Error) => console.error("Resuming shared content failed:", e.message));

createApp().listen(config.port, config.host, () => {
  console.log(`AC Panel: http://${config.host}:${config.port}  (AC_ROOT=${config.acRoot})`);
});
