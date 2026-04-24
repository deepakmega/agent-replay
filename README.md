# agent-replay

Record-and-replay testing framework for LLM agent workflows. Capture tool calls and LLM API responses during an agent run, then replay them to detect divergences and verify behavior.

## Features

- **Record Mode**: Intercepts and records all tool calls and LLM API calls during an agent run
- **Replay Mode**: Re-executes recorded tool calls and detects divergences in arguments, outputs, or call sequence
- **Assertion DSL**: Fluent API for writing behavior assertions (`expect(run).toCallTool('x').before('y')`)
- **Mock Injector**: Replace expensive tools with recorded responses for faster CI/CD testing

## Quick Start

### Record a fixture
```bash
npm start -- record
```
Captures an agent run and saves it to `fixtures/demo.json`.

### Replay and verify
```bash
npm start -- replay fixtures/demo.json
```
Replays the fixture, detects divergences, and runs assertions.

### Use mocked tools in CI
```bash
npm start -- mock
```
Demonstrates how to inject mocked tools that replay recorded responses.

## Architecture

### Core Modules

- **`src/types.ts`** - Shared TypeScript interfaces
  - `ToolCall` - captured tool invocation with args, output, timing
  - `LLMCall` - captured LLM API call with prompt and response
  - `AgentFixture` - serializable record of entire agent run
  - `ReplayResult` - replay output with divergences and summary
  - `Divergence` - detected mismatch (wrong args, wrong output, missing/extra call)

- **`src/recorder.ts`** - Capture tool calls and LLM interactions
  - `createRecorder()` returns tools to wrap functions and LLM clients
  - `wrapTool(name, fn)` - intercepts calls, records args/output/timing
  - `wrapLLM(client)` - wraps LLM client methods
  - `saveFixture(path)` - serializes to JSON
  - `getFixture()` - returns current fixture object

- **`src/replayer.ts`** - Replay and detect divergences
  - `loadFixture(path)` - deserializes JSON fixture
  - `replay(fixture, toolImpls)` - re-executes tools and compares outputs
  - Returns `ReplayResult` with divergence list and summary

- **`src/assertions.ts`** - Fluent assertion DSL
  - `expect(run)` - creates assertion builder
  - Chain methods: `.toCallTool(name)`, `.before(other)`, `.withArgs(args)`, `.times(n)`, `.toReturnValue(val)`
  - Throws `AssertionError` on failure

- **`src/mock-injector.ts`** - Create tool mocks from fixtures
  - `createMockInjector(fixture)` - returns mock tool factory
  - `getMockedTool(name)` - returns function that replays recorded responses
  - `allMockedTools()` - returns Record of all mocked tools
  - `reset()` - resets call counters for re-use

- **`src/index.ts`** - CLI entrypoint with three workflows
  - `record` - run demo agent and save fixture
  - `replay <path>` - replay fixture and check assertions
  - `mock` - demo mock tool usage

## Example Fixture

```json
{
  "toolCalls": [
    {
      "id": "...",
      "toolName": "readFile",
      "args": { "arg0": "test.txt" },
      "output": "Content of test.txt",
      "timestamp": 1777058017114,
      "duration": 0.127,
      "error": null
    }
  ],
  "llmCalls": [],
  "metadata": {
    "timestamp": 1777058017115,
    "version": "1.0.0"
  }
}
```

## Usage Patterns

### Record an agent run
```typescript
import { createRecorder } from './src/recorder';

const recorder = createRecorder();
const readFile = recorder.wrapTool('readFile', fs.readFile);
const writeFile = recorder.wrapTool('writeFile', fs.writeFile);

// Run your agent code
await readFile('input.txt');
await writeFile('output.txt', 'result');

// Save fixture
recorder.saveFixture('fixtures/my-run.json');
```

### Replay with divergence detection
```typescript
import { loadFixture, replay } from './src/replayer';

const fixture = loadFixture('fixtures/my-run.json');
const result = await replay(fixture, {
  readFile: fs.readFile,
  writeFile: fs.writeFile,
});

if (!result.summary.passed) {
  console.log('Divergences:', result.divergences);
}
```

### Write assertions
```typescript
import { expect } from './src/assertions';

expect(result)
  .toCallTool('readFile')
  .before('writeFile')
  .times(1);

expect(result)
  .toCallTool('writeFile')
  .withArgs({ arg0: 'output.txt' });
```

### Use mocked tools in tests
```typescript
import { createMockInjector } from './src/mock-injector';

const fixture = loadFixture('fixtures/my-run.json');
const injector = createMockInjector(fixture);

// Replace real tools with mocks
const tools = {
  readFile: injector.getMockedTool('readFile'),
  writeFile: injector.getMockedTool('writeFile'),
};

// Run agent with mocked tools (instant, no I/O)
await runAgent(tools);
```

## Implementation Notes

- Uses only Node.js standard library (`fs`, `path`, `crypto`, `perf_hooks`)
- No external dependencies beyond dev tools (`typescript`, `tsx`)
- Strict TypeScript with `--strict` mode
- Input validation with clear error messages
- Deep equality comparison for args and outputs
- UUIDs for call tracking
- Async/await for tool execution
