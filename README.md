# dwc

A Vencord plugin that marks ratted, beamed and otherwise compromised accounts with a red DWC tag, with the reason and source one click away.

## Install

1. Clone Vencord from source.
2. Copy the `DWCprofile` folder to `src/userplugins/`.
3. Run `pnpm build`, restart Discord and enable DWCprofile.

## List

Entries live in `dwc.txt`, one per line:

```
id | name | badges | reason | source
```

- Leave `id` empty and use `@username` as the name to match by username.
- `badges` is a comma separated list of file names from the `badges` folder, for example `ruby.png, earlysupporter.png, discordboost9.svg`.

## Credits

Badge icons come from [Fmasterpro27/Discord-badges](https://github.com/Fmasterpro27/Discord-badges) under the MIT License, see `badges/LICENSE`.
