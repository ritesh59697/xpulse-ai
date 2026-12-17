// Rebuilds data/onchain-history.json from the chain, so the page shows real trades only.
// Usage: node scripts/build-history.mjs
// Config: X_LAYER_RPC_URL (must serve old state), AGENT_WALLET_ADDRESS, HISTORY_FROM_BLOCK.
import { writeFile, readFile } from "node:fs/promises";
import { ethers } from "ethers";

const config = JSON.parse(await readFile(new URL("../src/config/chain.json", import.meta.url), "utf8"));
const RPC = process.env.X_LAYER_RPC_URL || config.rpc;
const WALLET = (process.env.AGENT_WALLET_ADDRESS || config.agentWallet).toLowerCase();
const FROM = Number(process.env.HISTORY_FROM_BLOCK || config.historyFromBlock);
const OUT = new URL("../data/onchain-history.json", import.meta.url);

async function rpc(method, params, attempt = 0) {
  try {
    const res = await fetch(RPC, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(20_000),
    });
    const body = await res.json();
    if (!("result" in body)) throw new Error(JSON.stringify(body.error));
    return body.result;
  } catch (err) {
    if (attempt >= 7) throw err;
    await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    return rpc(method, params, attempt + 1);
  }
}

const hex = (n) => `0x${n.toString(16)}`;
const nonceAt = async (block) => Number(await rpc("eth_getTransactionCount", [WALLET, hex(block)]));

// The nonce goes up by one per sent transaction, so bisecting it finds every block that holds one.
const blocks = [];
async function bisect(lo, hi, nLo, nHi) {
  if (nLo === nHi) return;
  if (hi - lo === 1) return void blocks.push(hi);
  const mid = Math.floor((lo + hi) / 2);
  const nMid = await nonceAt(mid);
  await bisect(lo, mid, nLo, nMid);
  await bisect(mid, hi, nMid, nHi);
}

const TRANSFER = ethers.id("Transfer(address,address,uint256)");
const DEPOSIT = ethers.id("deposit()").slice(0, 10);
const topic = (a) => ethers.zeroPadValue(a, 32).toLowerCase();
const erc20 = new ethers.Interface(["function symbol() view returns (string)", "function decimals() view returns (uint8)"]);
const tokens = new Map();
async function token(address) {
  if (!tokens.has(address)) {
    const call = async (fn) => erc20.decodeFunctionResult(fn, await rpc("eth_call", [{ to: address, data: erc20.encodeFunctionData(fn) }, "latest"]))[0];
    tokens.set(address, { symbol: await call("symbol"), decimals: Number(await call("decimals")) });
  }
  return tokens.get(address);
}

const head = Number(await rpc("eth_blockNumber", []));
const total = await nonceAt(head);
await bisect(FROM, head, await nonceAt(FROM), total);

const trades = [];
let seen = 0;
for (const block of blocks) {
  const data = await rpc("eth_getBlockByNumber", [hex(block), true]);
  for (const tx of data.transactions.filter((t) => t.from.toLowerCase() === WALLET)) {
    seen += 1;
    const to = tx.to?.toLowerCase();
    const isWrap = to === config.wokb.toLowerCase() && tx.input === DEPOSIT;
    const isSwap = to === config.dexRouter.toLowerCase();
    if (!isWrap && !isSwap) continue;
    const receipt = await rpc("eth_getTransactionReceipt", [tx.hash]);
    if (receipt.status !== "0x1") continue;
    const spent = { symbol: "OKB", amount: ethers.formatEther(tx.value) };
    let received = isWrap ? { symbol: "WOKB", amount: ethers.formatEther(tx.value) } : null;
    if (isSwap) {
      const net = new Map();
      for (const log of receipt.logs.filter((l) => l.topics[0] === TRANSFER && l.topics.length === 3)) {
        const key = log.address.toLowerCase();
        const value = BigInt(log.data);
        if (log.topics[2].toLowerCase() === topic(WALLET)) net.set(key, (net.get(key) ?? 0n) + value);
        if (log.topics[1].toLowerCase() === topic(WALLET)) net.set(key, (net.get(key) ?? 0n) - value);
      }
      const gained = [...net].filter(([, v]) => v > 0n);
      if (gained.length === 1) {
        const meta = await token(gained[0][0]);
        received = { symbol: meta.symbol, amount: ethers.formatUnits(gained[0][1], meta.decimals) };
      }
    }
    trades.push({ hash: tx.hash, type: isWrap ? "wrap" : "swap", timestamp: Number(data.timestamp) * 1000, spent, received });
  }
}
if (seen !== total) throw new Error(`Found ${seen} of ${total} transactions`);
trades.sort((a, b) => b.timestamp - a.timestamp);
await writeFile(OUT, `${JSON.stringify({ wallet: WALLET, readAt: Date.now(), throughBlock: head, totalTransactions: total, trades }, null, 2)}\n`);
console.log(`${trades.length} trades (${trades.filter((t) => t.type === "swap").length} swaps) out of ${total} transactions`);
