# agent-replay

**Stop guessing if your LLM agent changed. Record it once, replay forever.**

![demo](./assets/demo.gif)

Agent behavior is fragile. A tiny prompt tweak, a dependency upgrade, or a new LLM model version can silently break your agent—causing different tool calls, argument mismatches, or wrong outputs. `agent-replay` is a record-and-replay testing framework that captures your agent's behavior once, then replays it forever to catch divergences before they hit production.

## Why agent-replay?

- **Flaky agents are expensive to debug** — When your LLM agent diverges, you don't know if it's the code, the model, or the data. Replay the fixture to isolate the exact divergence.
- **LLM calls are slow and costly in CI** — Record an agent run once, then replay fixtures in your tests (instant, free).
- **No diff tool for AI workflows** — Existing test frameworks assume deterministic behavior. `agent-replay` detects divergences in tool calls, arguments, outputs, and call sequences—the things that actually matter for agent reliability.

## Install

**Requirements:** Node.js 18+ and npm/yarn/pnpm

```bash
npm install agent-replay
```

Or use directly without installing:
```bash
npx agent-replay
```

## Quickstart

### 1. Record your agent
```bash
npm start -- record
```
Runs your agent and saves all tool calls + LLM responses to `fixtures/demo.json`.

### 2. Replay and detect divergences
```bash
npm start -- replay fixtures/demo.json
```
Re-runs the same agent with the same inputs. If tool behavior differs, you get a detailed report.

### 3. Use mocked tools in CI
```bash
npm start -- mock
```
Inject recorded tool responses into your tests. No actual I/O, LLM calls, or external APIs—tests run in milliseconds.

## Features

- **Record Mode** — Intercepts and records all tool calls, arguments, outputs, and timing during an agent run
- **Replay Mode** — Re-executes tools against recorded behavior and reports divergences (wrong args, wrong output, missing/extra calls)
- **Assertion DSL** — Fluent API to write behavior checks: `expect(run).toCallTool('search').before('summarize').times(1)`
- **Mock Injector** — Replace real tools with recorded responses for fast, deterministic CI/CD testing

## Examples

<details>
<summary><strong>Record an agent run</strong></summary>

```typescript
import { createRecorder } from 'agent-replay/src/recorder';

const recorder = createRecorder();

// Wrap your tools
const search = recorder.wrapTool('search', async (query) => {
  return await googleSearch(query);
});

const summarize = recorder.wrapTool('summarize', async (text) => {
  return await llmSummarize(text);
});

// Run your agent
const results = await search('typescript best practices');
const summary = await summarize(results);

// Save the fixture
recorder.saveFixture('fixtures/agent-search.json');
```

</details>

<details>
<summary><strong>Replay with divergence detection</strong></summary>

```typescript
import { loadFixture, replay } from 'agent-replay/src/replayer';

const fixture = loadFixture('fixtures/agent-search.json');

const result = await replay(fixture, {
  search: async (query) => googleSearch(query),
  summarize: async (text) => llmSummarize(text),
});

// Check if behavior changed
if (!result.summary.passed) {
  console.log('Agent diverged!');
  result.divergences.forEach((d) => {
    console.log(`  - ${d.type}: ${d.message}`);
  });
} else {
  console.log('✓ Agent behaves identically');
}
```

</details>

<details>
<summary><strong>Write assertions</strong></summary>

```typescript
import { expect } from 'agent-replay/src/assertions';

// Assert call order
expect(result)
  .toCallTool('search')
  .before('summarize');

// Assert arguments
expect(result)
  .toCallTool('search')
  .withArgs({ query: 'typescript best practices' });

// Assert call count
expect(result)
  .toCallTool('search')
  .times(2);

// Chain assertions
expect(result)
  .toCallTool('search')
  .before('summarize')
  .times(1)
  .toReturnValue({ content: '...' });
```

</details>

<details>
<summary><strong>Use mocked tools in tests</strong></summary>

```typescript
import { createMockInjector } from 'agent-replay/src/mock-injector';
import { loadFixture } from 'agent-replay/src/replayer';

// Load a saved fixture
const fixture = loadFixture('fixtures/agent-search.json');
const injector = createMockInjector(fixture);

// Get mocked tools that replay recorded responses
const tools = {
  search: injector.getMockedTool('search'),
  summarize: injector.getMockedTool('summarize'),
};

// Run your agent with mocks (instant, no I/O, no API calls)
const output = await runAgent(tools);

// Assertions still work with mocked results
expect(output).toBeDefined();
```

</details>

## Fixture Format

Fixtures are plain JSON—human-readable and version-control friendly:

```json
{
  "toolCalls": [
    {
      "id": "call-1",
      "toolName": "search",
      "args": { "query": "typescript best practices" },
      "output": { "results": [...] },
      "timestamp": 1704067200000,
      "duration": 245,
      "error": null
    }
  ],
  "llmCalls": [
    {
      "id": "llm-1",
      "model": "gpt-4",
      "prompt": "Summarize: ...",
      "response": "Here's a summary: ...",
      "timestamp": 1704067200245,
      "duration": 1203
    }
  ],
  "metadata": {
    "timestamp": 1704067200000,
    "version": "1.0.0"
  }
}
```

## Roadmap

- **LLM call diffing** — Detect when prompt/response changes and flag it
- **CI Reporter** — HTML/JSON reports for GitHub Actions, GitLab CI, etc.
- **OpenAI adapter** — Built-in support for OpenAI SDK wrapping
- **GitHub Action** — Pre-configured workflow for recording and replaying fixtures
- **Snapshot testing** — Auto-generate baseline fixtures and track changes
- **Performance regression detection** — Alert when tool calls slow down unexpectedly

## Contributing

We love contributions! Here's how to get started:

1. **Fork** the repo and clone it locally
2. **Install** dependencies: `npm install`
3. **Start coding** in `src/`; tests in `tests/`
4. **Run tests** with `npm test`
5. **Open a PR** with your changes

See our [issues](https://github.com/your-org/agent-replay/issues) for feature requests and bugs to tackle.

## License

MIT
