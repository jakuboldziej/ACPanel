import { config } from "../../config.js";
import { HttpError, exists } from "../../core/fsutil.js";
import { backupFiles, getServerKey, readServerCfg, setServerKeys, writeServerCfg } from "../../core/serverCfg.js";
import { readYaml, writeYaml } from "../../core/yamlFile.js";
import { listenerState, type ListenerState } from "./listener.js";

export interface RecordingStatus extends ListenerState {
  configured: boolean;
  expectedAddress: string;
  configuredAddress: string | null;
  conflict: string | null;
}

const expectedAddress = () => `127.0.0.1:${config.udpPluginPort}`;

async function legacyEnabled(): Promise<boolean> {
  if (!(await exists(config.extraCfg))) return false;
  const { doc } = await readYaml(config.extraCfg);
  return doc.get("EnableLegacyPluginInterface") === true;
}

export async function recordingStatus(): Promise<RecordingStatus> {
  const ini = await readServerCfg().catch(() => "");
  const address = getServerKey(ini, "UDP_PLUGIN_ADDRESS") || null;
  const localPort = Number(getServerKey(ini, "UDP_PLUGIN_LOCAL_PORT") ?? 0);
  const configured = Boolean(config.udpPluginPort) && address === expectedAddress() && localPort > 0 && (await legacyEnabled());
  return {
    ...listenerState(),
    configured,
    expectedAddress: expectedAddress(),
    configuredAddress: address,
    conflict: address && address !== expectedAddress() ? `UDP_PLUGIN_ADDRESS is set to ${address}, used by another plugin` : null,
  };
}

export async function enableRecording(force: boolean): Promise<{ backup: string }> {
  if (!config.udpPluginPort) throw new HttpError(409, "Lap recording is disabled with UDP_PLUGIN_PORT=0");
  if (!(await exists(config.extraCfg))) throw new HttpError(409, "cfg/extra_cfg.yml does not exist");
  const ini = await readServerCfg();
  const address = getServerKey(ini, "UDP_PLUGIN_ADDRESS");
  if (address && address !== expectedAddress() && !force) {
    throw new HttpError(409, `UDP_PLUGIN_ADDRESS is already set to ${address}. Another plugin may use it`);
  }
  const current = Number(getServerKey(ini, "UDP_PLUGIN_LOCAL_PORT") ?? 0);
  const localPort = current > 0 && current !== config.udpPluginPort ? current : config.udpPluginServerPort;
  if (localPort === config.udpPluginPort) throw new HttpError(409, "UDP_PLUGIN_SERVER_PORT must differ from UDP_PLUGIN_PORT");
  const backup = await backupFiles([config.serverCfg, config.extraCfg], "Lap recording");
  await writeServerCfg(setServerKeys(ini, { UDP_PLUGIN_LOCAL_PORT: String(localPort), UDP_PLUGIN_ADDRESS: expectedAddress() }));
  const { doc } = await readYaml(config.extraCfg);
  doc.set("EnableLegacyPluginInterface", true);
  await writeYaml(config.extraCfg, doc);
  return { backup };
}
