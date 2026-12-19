import { addProfileBadge, BadgePosition, removeProfileBadge } from "@api/Badges";
import { definePluginSettings } from "@api/Settings";
import { ModalCloseButton, ModalContent, ModalHeader, ModalRoot, ModalSize, openModal } from "@utils/modal";
import definePlugin, { OptionType, PluginNative } from "@utils/types";
import { useEffect, UserStore, useRef } from "@webpack/common";

const Native = VencordNative.pluginHelpers.DWCprofile as PluginNative<typeof import("./native")>;

interface DWCEntry { name: string; reason: string; source: string; date: string; }

let byId = new Map<string, DWCEntry[]>();
let byName = new Map<string, DWCEntry[]>();
let timer: ReturnType<typeof setInterval> | undefined;
let profileBadge: any;

const settings = definePluginSettings({
    listUrl: {
        type: OptionType.STRING,
        description: "Raw URL of the DWC list (txt)",
        default: "https://raw.githubusercontent.com/asfjsfk/dwc/main/dwc.txt"
    },
    style: {
        type: OptionType.SELECT,
        description: "Tag style",
        options: [
            { label: "Red background, white text", value: "solid", default: true },
            { label: "White background, red text", value: "outline" }
        ]
    }
});

function push(map: Map<string, DWCEntry[]>, key: string, entry: DWCEntry) {
    const list = map.get(key);
    if (list) list.push(entry);
    else map.set(key, [entry]);
}

function parse(text: string) {
    const ids = new Map<string, DWCEntry[]>();
    const names = new Map<string, DWCEntry[]>();
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith("#")) continue;
        const [id, name, reason, source, date] = line.split("|").map(s => s.trim());
        const entry: DWCEntry = {
            name: name || "",
            reason: reason || "No reason given",
            source: source || "Unknown",
            date: date || ""
        };
        if (/^\d{15,22}$/.test(id)) push(ids, id, entry);
        else if (name?.startsWith("@") && name.length > 1) push(names, name.slice(1).toLowerCase(), entry);
    }
    return { ids, names };
}

async function refresh() {
    const text = await Native.fetchList(settings.store.listUrl);
    if (text == null) return;
    const { ids, names } = parse(text);
    byId = ids;
    byName = names;
}

function lookup(id?: string): DWCEntry[] | undefined {
    if (!id) return undefined;
    return byId.get(id) ?? byName.get(UserStore.getUser(id)?.username?.toLowerCase() ?? "");
}

const isDWC = (id?: string) => !!lookup(id)?.length;

function pillStyle(extra: Partial<CSSStyleDeclaration> = {}): Partial<CSSStyleDeclaration> {
    const solid = settings.store.style !== "outline";
    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: solid ? "#ed4245" : "#ffffff",
        color: solid ? "#ffffff" : "#ed4245",
        border: "none",
        outline: "none",
        boxShadow: "none",
        borderRadius: "0.3em",
        padding: "0 0.5em",
        height: "1.5em",
        fontSize: "0.62em",
        fontWeight: "700",
        lineHeight: "1.5em",
        letterSpacing: "0.02em",
        marginRight: "0.55em",
        cursor: "pointer",
        userSelect: "none",
        verticalAlign: "middle",
        flexShrink: "0",
        ...extra
    };
}

const TEXT_STYLES: Record<string, React.CSSProperties> = {
    "heading-lg/semibold": { fontSize: 20, fontWeight: 600, color: "var(--header-primary, #f2f3f5)" },
    "text-md/semibold": { fontSize: 16, fontWeight: 600, color: "var(--header-primary, #f2f3f5)" },
    "text-md/normal": { fontSize: 14, fontWeight: 400, lineHeight: "20px", color: "var(--text-default, var(--text-normal, #dbdee1))", wordBreak: "break-word" },
    eyebrow: { fontSize: 12, fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 2, color: "var(--text-muted, var(--header-secondary, #b5bac1))" }
};

function Text({ variant, style, children }: { variant: string; color?: string; style?: React.CSSProperties; children?: any; }) {
    return <div style={{ ...TEXT_STYLES[variant], ...style }}>{children}</div>;
}

function DWCModal({ userId, rootProps }: { userId: string; rootProps: any; }) {
    const entries = lookup(userId) ?? [];
    const user = UserStore.getUser(userId);
    const name = user?.globalName || user?.username || entries[0]?.name || userId;

    return (
        <ModalRoot {...rootProps} size={ModalSize.SMALL}>
            <ModalHeader>
                <Text variant="heading-lg/semibold" style={{ flexGrow: 1 }}>DWC</Text>
                <ModalCloseButton onClick={rootProps.onClose} />
            </ModalHeader>
            <ModalContent>
                <div style={{ display: "flex", flexDirection: "column", gap: 18, padding: "8px 0 18px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={pillStyle({ cursor: "default", height: "20px", lineHeight: "20px", fontSize: "12px", padding: "0 8px", marginRight: "0" }) as any}>DWC</span>
                        <Text variant="text-md/semibold">{name}</Text>
                    </div>
                    {entries.map((entry, i) => (
                        <div key={i} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            <div>
                                <Text variant="eyebrow">Reason</Text>
                                <Text variant="text-md/normal">{entry.reason}</Text>
                            </div>
                            <div>
                                <Text variant="eyebrow">Source</Text>
                                <Text variant="text-md/normal">{entry.source}</Text>
                            </div>
                            {entry.date && (
                                <div>
                                    <Text variant="eyebrow">Date</Text>
                                    <Text variant="text-md/normal">{entry.date}</Text>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </ModalContent>
        </ModalRoot>
    );
}

const openDWC = (userId: string) =>
    openModal(props => <DWCModal userId={userId} rootProps={props} />);

function findAnchor(marker: HTMLElement, scope: "message" | "member"): HTMLElement | null {
    if (scope === "message") {
        const header = marker.closest("h3") as HTMLElement | null;
        if (!header) return null;
        const nameEl = header.querySelector('[class*="username"]') as HTMLElement | null;
        if (!nameEl) return null;
        let a: HTMLElement = nameEl;
        while (a.parentElement && a.parentElement !== header) a = a.parentElement;
        const prev = a.previousElementSibling as HTMLElement | null;
        if (prev && /roleIcon|icon/i.test(prev.className?.toString() ?? "")) a = prev;
        return a;
    }
    const nd = (marker.closest('[class*="nameAndDecorators"]') ?? marker.closest('[class*="content"]')) as HTMLElement | null;
    return (nd?.firstElementChild as HTMLElement) ?? null;
}

function DWCMarker({ userId, scope }: { userId: string; scope: "message" | "member"; }) {
    const ref = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const marker = ref.current;
        if (!marker) return;
        const anchor = findAnchor(marker, scope);
        if (!anchor?.parentElement) return;

        const pill = document.createElement("span");
        pill.textContent = "DWC";
        pill.dataset.dwcPill = userId;
        pill.title = "DWC";
        Object.assign(pill.style, pillStyle());
        pill.addEventListener("click", e => {
            e.preventDefault();
            e.stopPropagation();
            openDWC(userId);
        });

        anchor.parentElement.insertBefore(pill, anchor);
        return () => pill.remove();
    }, [userId, scope]);

    return <span ref={ref} data-dwc-marker style={{ display: "none" }} />;
}

function badgeIcon() {
    const solid = settings.store.style !== "outline";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect x="0" y="4" width="24" height="16" rx="4" fill="${solid ? "#ed4245" : "#ffffff"}"/><text x="12" y="15.4" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="9" fill="${solid ? "#ffffff" : "#ed4245"}">DWC</text></svg>`;
    return "data:image/svg+xml;base64," + btoa(svg);
}

export default definePlugin({
    name: "DWCprofile",
    description: "Marks ratted, beamed and otherwise compromised accounts with a red DWC tag. Click it for the reason and source.",
    authors: [{ name: "you", id: 0n }],
    dependencies: ["BadgeAPI"],
    settings,

    async start() {
        profileBadge = {
            id: "dwc-profile",
            key: "dwc-profile",
            description: "DWC",
            iconSrc: badgeIcon(),
            position: BadgePosition.END,
            props: { style: { border: "none", outline: "none", background: "none", boxShadow: "none" } },
            shouldShow: ({ userId }: any) => isDWC(userId),
            onClick: (_: any, props: any) => openDWC(props.userId)
        };
        addProfileBadge(profileBadge);

        await refresh();
        timer = setInterval(refresh, 30 * 60 * 1000);
    },

    stop() {
        removeProfileBadge(profileBadge);
        clearInterval(timer);
        byId.clear();
        byName.clear();
    },

    renderMessageDecoration({ message, isRepliedMessage }: any) {
        const id = message?.author?.id;
        if (isRepliedMessage || !isDWC(id)) return null;
        return <DWCMarker userId={id} scope="message" />;
    },

    renderMemberListDecorator({ user }: any) {
        if (!isDWC(user?.id)) return null;
        return <DWCMarker userId={user.id} scope="member" />;
    }
});
