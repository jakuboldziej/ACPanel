import { toast } from "sonner";
import { useConfirm } from "@/components/confirm";
import { Button } from "@/components/ui/button";
import { useServer } from "@/features/server/ServerContext";
import { resultsApi, type RecordingStatus } from "../api";
import { SESSION_LABEL, comboLabel } from "../lib";

export function RecordingSetup({ status, onChanged }: { status: RecordingStatus | null; onChanged: () => void }) {
  const confirm = useConfirm();
  const server = useServer();
  if (!status) return null;

  async function enable(force: boolean) {
    const ok = await confirm({
      title: "Enable live lap recording?",
      description: `The panel turns on AssettoServer's UDP plugin interface (EnableLegacyPluginInterface in extra_cfg.yml) and points it to ${status!.expectedAddress} in server_cfg.ini. Every completed lap from practice, qualifying and race is saved.\n\nA server restart is needed afterwards.`,
      confirmText: force ? "Replace and enable" : "Enable",
      destructive: force,
    });
    if (!ok) return;
    try {
      await resultsApi.enableRecording(force);
      toast.success("Lap recording enabled. Restart the server to apply.");
      onChanged();
      void server.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }

  if (!status.configured) {
    return (
      <div className="msg warn setup-row">
        <span>
          {status.conflict
            ? `${status.conflict}. Lap recording needs this setting.`
            : "Live lap recording is off. Only laps from result files (written at the end of sessions) are counted."}
        </span>
        <Button size="sm" variant={status.conflict ? "destructive" : "default"} onClick={() => void enable(Boolean(status.conflict))}>
          {status.conflict ? "Replace and enable" : "Enable lap recording"}
        </Button>
      </div>
    );
  }
  if (!status.listening) {
    return <div className="msg err">Lap recording cannot listen on UDP port {status.port}: {status.error ?? "not started"}</div>;
  }
  if (!status.lastPacketAt) {
    return <div className="msg warn">Lap recording is configured. Restart the server so it starts sending laps to the panel.</div>;
  }
  const s = status.session;
  return (
    <p className="muted recording-line">
      <span className="live-dot" /> Recording laps live
      {s ? ` · ${SESSION_LABEL[s.sessionType]} on ${comboLabel(s.track, s.layout)}` : ""}
      {status.lapsRecorded ? ` · ${status.lapsRecorded} laps since the panel started` : ""}
    </p>
  );
}
