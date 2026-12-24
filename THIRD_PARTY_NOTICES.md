# Bundled runtime

- [dsh-ai-for-memory 0.8.9](https://github.com/kuugakw/dsh-ai-for-memory), Copyright (c) 2026 kuugakw. MIT, see vendor/dsh-ai-for-memory/LICENSE. Host and library code is in vendor/dsh-ai-for-memory. The panel and translations are client.memory.js and client.locales.js. Local changes adapt module paths and client chunk IDs and keep the workspace storage location consistent with policy controls.
- [@deepseek-ai/schemastery 3.20.1 and @deepseek-ai/cosmokit 1.10.1](https://github.com/deepseek-ai/deepseek-harness), Copyright (c) 2021-present Shigma. MIT, see vendor/schemastery/LICENSE and vendor/cosmokit/LICENSE. The runtime import uses a relative path.

Runtime sources come from the npm distributions pinned by tests/engine/package-lock.json. No third-party model weights are distributed.
