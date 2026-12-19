import { addProfileBadge, BadgePosition, removeProfileBadge } from "@api/Badges";
import { definePluginSettings } from "@api/Settings";
import { ModalCloseButton, ModalContent, ModalHeader, ModalRoot, ModalSize, openModal } from "@utils/modal";
import definePlugin, { OptionType, PluginNative } from "@utils/types";
import { useEffect, UserStore, useRef } from "@webpack/common";

const Native = VencordNative.pluginHelpers.DWCprofile as PluginNative<typeof import("./native")>;

interface DWCEntry { name: string; badges: string; reason: string; source: string; }

let byId = new Map<string, DWCEntry>();
let byName = new Map<string, DWCEntry>();
let timer: ReturnType<typeof setInterval> | undefined;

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

function parse(text: string) {
    const ids = new Map<string, DWCEntry>();
    const names = new Map<string, DWCEntry>();
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith("#")) continue;
        const [id, name, badges, reason, ...rest] = line.split("|").map(s => s.trim());
        const entry: DWCEntry = {
            name: name || "",
            badges: badges || "",
            reason: reason || "No reason given",
            source: rest.join(" | ") || "Unknown"
        };
        if (/^\d{15,22}$/.test(id)) ids.set(id, entry);
        else if (name?.startsWith("@") && name.length > 1) names.set(name.slice(1).toLowerCase(), entry);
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

function lookup(id?: string): DWCEntry | undefined {
    if (!id) return undefined;
    return byId.get(id) ?? byName.get(UserStore.getUser(id)?.username?.toLowerCase() ?? "");
}

const isDWC = (id?: string) => !!lookup(id);

function pillStyle(extra: Partial<CSSStyleDeclaration> = {}): Partial<CSSStyleDeclaration> {
    const solid = settings.store.style !== "outline";
    return {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: solid ? "#ed4245" : "#ffffff",
        color: solid ? "#ffffff" : "#ed4245",
        border: "1px solid #ed4245",
        borderRadius: "4px",
        padding: "0 5px",
        height: "15px",
        fontSize: "10px",
        fontWeight: "700",
        lineHeight: "15px",
        letterSpacing: "0.3px",
        cursor: "pointer",
        userSelect: "none",
        verticalAlign: "middle",
        flexShrink: "0",
        ...extra
    };
}

const TEXT_STYLES: Record<string, React.CSSProperties> = {
    "heading-lg/semibold": { fontSize: 20, fontWeight: 600, color: "var(--header-primary)" },
    "text-md/semibold": { fontSize: 16, fontWeight: 600, color: "var(--header-primary)" },
    "text-md/normal": { fontSize: 14, fontWeight: 400, color: "var(--text-normal)" },
    eyebrow: { fontSize: 12, fontWeight: 700, letterSpacing: "0.02em", textTransform: "uppercase", color: "var(--header-secondary)" }
};

function Text({ variant, style, children }: { variant: string; color?: string; style?: React.CSSProperties; children?: any; }) {
    return <div style={{ ...TEXT_STYLES[variant], ...style }}>{children}</div>;
}

const BADGE_NAMES: Record<string, string> = {
    bronze: "Nitro Bronze",
    silver: "Nitro Silver",
    gold: "Nitro Gold",
    platinum: "Nitro Platinum",
    diamond: "Nitro Diamond",
    emerald: "Nitro Emerald",
    ruby: "Nitro Ruby",
    opal: "Nitro Opal",
    earlysupporter: "Early Supporter",
    discordmod: "Discord Mod",
    hypesquadevents: "HypeSquad Events",
    hypesquadbravery: "HypeSquad Bravery",
    hypesquadbrilliance: "HypeSquad Brilliance",
    hypesquadbalance: "HypeSquad Balance",
    discordstaff: "Discord Staff",
    discordpartner: "Discord Partner",
    activedeveloper: "Active Developer",
    discordbotdev: "Early Verified Bot Developer",
    discordbughunter1: "Bug Hunter",
    discordbughunter2: "Bug Hunter Gold",
    certifiedmod: "Certified Moderator",
    discordnitro: "Nitro",
    username: "Original Username",
    orb: "Orbs",
    quest: "Quest"
};

function badgeLabel(file: string) {
    const stem = file.replace(/\.\w+$/, "");
    return BADGE_NAMES[stem] ?? stem.replace(/^discordboost(\d)$/, "Server Boost $1");
}

function DWCModal({ userId, rootProps }: { userId: string; rootProps: any; }) {
    const entry = lookup(userId);
    const user = UserStore.getUser(userId);
    const name = user?.globalName || user?.username || entry?.name || userId;
    const badgeBase = settings.store.listUrl.replace(/[^/]*$/, "badges/");
    const badgeFiles = (entry?.badges ?? "").split(",").map(s => s.trim()).filter(Boolean);

    return (
        <ModalRoot {...rootProps} size={ModalSize.SMALL}>
            <ModalHeader>
                <Text variant="heading-lg/semibold" style={{ flexGrow: 1 }}>DWC</Text>
                <ModalCloseButton onClick={rootProps.onClose} />
            </ModalHeader>
            <ModalContent>
                <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "8px 0 18px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={pillStyle({ cursor: "default", height: "20px", fontSize: "12px", padding: "0 7px" }) as any}>DWC</span>
                        <Text variant="text-md/semibold">{name}</Text>
                    </div>
                    <div>
                        <Text variant="eyebrow" color="header-secondary">REASON</Text>
                        <Text variant="text-md/normal">{entry?.reason}</Text>
                    </div>
                    {badgeFiles.length > 0 && (
                        <div>
                            <Text variant="eyebrow" color="header-secondary">BADGES</Text>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                                {badgeFiles.map(file => (
                                    <img
                                        key={file}
                                        src={badgeBase + file}
                                        title={badgeLabel(file)}
                                        alt={badgeLabel(file)}
                                        width={28}
                                        height={28}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                    <div>
                        <Text variant="eyebrow" color="header-secondary">SOURCE</Text>
                        <Text variant="text-md/normal">{entry?.source}</Text>
                    </div>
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
        Object.assign(pill.style, pillStyle({ marginRight: "4px" }));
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

function DWCBadge({ userId }: { userId: string; }) {
    return (
        <span
            title="DWC"
            onClick={() => openDWC(userId)}
            style={pillStyle({ marginLeft: "2px" }) as any}
        >
            DWC
        </span>
    );
}

export default definePlugin({
    name: "DWCprofile",
    description: "Marks ratted, beamed and otherwise compromised accounts with a red DWC tag. Click it for the reason and source.",
    authors: [{ name: "you", id: 0n }],
    dependencies: ["BadgeAPI"],
    settings,

    async start() {
        addProfileBadge({
            key: "dwc-profile",
            position: BadgePosition.END,
            shouldShow: ({ userId }) => isDWC(userId),
            component: DWCBadge as any
        } as any);

        await refresh();
        timer = setInterval(refresh, 30 * 60 * 1000);
    },

    stop() {
        removeProfileBadge({ key: "dwc-profile" } as any);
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
