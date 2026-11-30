import { useCallback, useEffect, useState } from "react";
import { backupsApi, type BackupInfo } from "../api";

export function useBackups() {
  const [backups, setBackups] = useState<BackupInfo[] | null>(null);
  const [totalBytes, setTotalBytes] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await backupsApi.list();
      setBackups(r.backups);
      setTotalBytes(r.totalBytes);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { backups, totalBytes, error, reload: load };
}
