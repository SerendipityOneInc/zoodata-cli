# zoodata

> Command-line client for [ZooData](https://zoodata.ai) — query Amazon, TikTok, and the open web from your terminal.

```bash
npm install -g zoodata
zoodata --version

# Query the web
zoodata scrape "https://example.com" --format md
zoodata search "best wireless earbuds 2026" --limit 10
zoodata crawl "https://docs.example.com" --wait

# Amazon e-commerce intelligence
zoodata ecommerce amazon products search --keyword "wireless earbuds" --price-min 20

# TikTok e-commerce intelligence
zoodata ecommerce tiktok products search --keyword "ring light"

# Account
zoodata account balance
```

**MCP-native agents**: connect directly to `https://api.zoodata.ai/mcp`. This CLI is for humans and shell-based agents.

## Install

```bash
npm install -g zoodata
```

Set your API key:

```bash
export ZOODATA_API_KEY="hms_xxx"
# or per-command: zoodata --api-key hms_xxx ...
# or persistent:  zoodata auth login
```

Get a key at [zoodata.ai/api-keys](https://zoodata.ai/zh/api-keys).

## SDK

For programmatic use in TypeScript/Node, see [`@zoodata/sdk`](https://www.npmjs.com/package/@zoodata/sdk).

## License

MIT
