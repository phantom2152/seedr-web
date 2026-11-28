# seedr-web

Install dependencies:

```bash
bun install
```

Create a local variables file from the example and fill in values as needed:

```bash
cp .dev.vars.example .dev.vars
```

Start the local Cloudflare Worker:

```bash
bun run dev
```

Deploy:

```bash
bun run deploy
```

Run the TypeScript check:

```bash
bun run typecheck
```
