import { IpcMainInvokeEvent } from "electron";

export async function fetchList(_: IpcMainInvokeEvent, url: string): Promise<string | null> {
    try {
        const res = await fetch(url, { cache: "no-store" });
        return res.ok ? await res.text() : null;
    } catch {
        return null;
    }
}
