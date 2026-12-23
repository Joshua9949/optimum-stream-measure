# Optimum stream-only gateway + honest measurement

Built by Joshua.

Runs the Optimum Gateway (v1.3.6, Ethereum mainnet, stream-only — no
validator, no beacon node, no stake) beside a small measurement script.

The script compares, on the same slots, when a block arrives via the local
Optimum stream (`ws://127.0.0.1:9600`, loopback only) against when the same
slot arrives from a public beacon API SSE feed (ChainSafe Lodestar).
`delta_ms > 0` means Optimum arrived earlier at this host.

Honest caveats:

- The public feed is a hosted node, not local gossip. This compares two
  arrival paths to one host; it is not a validator attestation test and
  says nothing about staking rewards.
- Mainnet numbers only. No Hoodi testnet figures are quoted here.
- Raw per-slot rows are served at `/results.jsonl`, summary at `/summary`,
  gateway health at `/`.

## Run

Needs an Optimum Console enrollment key (stream-only / subscribe-only
account, Ethereum network). Set in the host's environment, never in git:

- `OPT_JOIN_KEY` — enrollment key (`ojk_...`)
- `OPT_GATEWAY_ID` — unique gateway name, e.g. `Joshua-stream-2`
- `PORT` — HTTP summary port (host-provided)

```sh
docker build -t optimum-stream-measure .
docker run -e OPT_JOIN_KEY -e OPT_GATEWAY_ID -e PORT=8080 \
  -p 33213:33213/tcp -p 8080:8080 optimum-stream-measure
```

Inbound TCP 33213 should be reachable for the mesh; the block stream
itself stays on loopback inside the container.
