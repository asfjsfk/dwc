# dwc

A Vencord plugin that marks ratted, beamed and otherwise compromised accounts with a red DWC tag, with the reason and source one click away.

## Install

1. Clone Vencord from source.
2. Copy the `DWCprofile` folder to `src/userplugins/`.
3. Run `pnpm build`, restart Discord and enable DWCprofile.

## List

Entries live in `dwc.txt`, one per line:

```
id | name | reason | source | date
```

- Leave `id` empty and use `@username` as the name to match by username.
- `date` is optional.
- An account can have several entries, all of them are shown in the card.
