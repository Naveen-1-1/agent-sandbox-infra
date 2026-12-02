# Agent Sandbox Infrastructure

[![CI](https://github.com/Naveen-1-1/agent-sandbox-infra/actions/workflows/ci.yml/badge.svg)](https://github.com/Naveen-1-1/agent-sandbox-infra/actions/workflows/ci.yml)

A Kubernetes platform on **Amazon EKS** that puts idle AI-agent sandboxes to sleep in **Amazon S3**
as git bundles and wakes them while the LLM is still thinking, so the agent barely waits.

Built on [kubernetes-sigs/agent-sandbox](https://github.com/kubernetes-sigs/agent-sandbox) v1.0.7
(extended, not forked).

<p align="center">
  <img src="docs/images/hidden-wake.jpg" width="760"
       alt="Web UI comparing the same user message to a sleeping sandbox: the agent waits 7.1 s without a wake-hint and 0 ms with one">
</p>
<p align="center"><sub>The web UI on a local kind cluster: the same message to a sleeping sandbox, without and with a wake-hint.</sub></p>

## Results

| What | Result | Source |
|---|---|---|
| Agent's wait on a wake from sleep (EKS) | **14.0 s → 4.9 s** with a wake-hint | [bench](results/bench-aws-2026-10-21.json) |
| Cost vs a 15-min idle timeout | **31% less** compute | [cost report](results/cost-report-aws-2026-10-21.md) |
| Cost vs never sleeping | 86.6% less | [cost report](results/cost-report-aws-2026-10-21.md) |
| Storage per sleeping workspace | ~650 B git bundle in S3 | [bench](results/bench-aws-2026-10-21.json) |
| 600 concurrent requests to one sleeping workspace | exactly 1 wake | [e2e test](test/e2e/gateway_test.go) |
| Controller crashed after each of 28 side effects | no disk deleted before its snapshot is saved | [test](internal/controller/workspace/crash_test.go) |

Costs come from replaying 2,506 real Claude Code and Codex sessions with the EKS bench's wake
times at AWS list prices. They are simulated, not taken from an AWS bill.

## Why

Over those sessions, a sandbox sits idle 73% of the time, waiting on the human. Upstream's
suspend deletes the pod but keeps the disk, and nothing wakes it on demand.

## How it works

```mermaid
flowchart LR
  A[Agent / sbxctl] -->|exec, wake-hint| G[Gateway]
  G -->|signals| C[Controller]
  C -->|pod per wake| P[Workspace pod<br/>agent + sidecar]
  P -->|git bundle,<br/>presigned URL| S[(S3)]
  C -->|manifest,<br/>compare-and-swap| S
```

- **Sleep:** freeze the workload, save only the agent's changes as a git bundle, commit it to S3,
  and only then delete the pod and disk.
- **Wake-hint:** the wake starts while the LLM is thinking, so the workspace is usually ready by
  the agent's first command.
- **Exactly one wake:** requests to a sleeping workspace are held, across gateway replicas.
- **No S3 keys in pods:** each pod gets presigned URLs for its own workspace only.

## Stack

Go · Kubernetes operator & CRDs · controller-runtime · gRPC · Helm · Terraform · Amazon EKS, S3,
ECR, IAM (Pod Identity) · Prometheus & Grafana · React & TypeScript · DuckDB

## Run it

Locally on kind (Docker, Go, kind, helm, kubectl; `make doctor` checks them):

```bash
make kind-up   # local cluster and image registry
make deploy    # build images, install the platform
make demo      # an agent session: sleep after a turn, wake hidden behind thinking
make ui        # signed-in link to the web UI
```

On AWS (AWS CLI signed in, terraform, docker):

```bash
make aws-plan                # the plan and its hourly cost; changes nothing
make aws-up APPROVED=yes     # EKS cluster, nodes, S3 bucket, images, platform
make aws-bench               # the benchmark behind the numbers above
make aws-down APPROVED=yes   # tear it all down and check nothing is left
```

`make help` lists everything else.

## License

[MIT](LICENSE)
