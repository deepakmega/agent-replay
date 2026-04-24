#!/usr/bin/env node

import { createRecorder } from './recorder';
import { loadFixture, replay } from './replayer';
import { expect } from './assertions';
import { createMockInjector } from './mock-injector';
import { mkdirSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';

/**
 * Demo agent simulation
 */
async function simulateAgentRun(recorder: ReturnType<typeof createRecorder>) {
  const readFile = recorder.wrapTool('readFile', async (path: string) => {
    return `Content of ${path}`;
  });

  const writeFile = recorder.wrapTool('writeFile', async (path: string, content: string) => {
    return `Wrote ${content.length} bytes to ${path}`;
  });

  const analyzeTool = recorder.wrapTool('analyze', async (data: string) => {
    return { lines: data.split('\n').length, chars: data.length };
  });

  // Simulate agent workflow
  const fileContent = await readFile('test.txt');
  const writeResult = await writeFile('output.txt', fileContent);
  const analysis = await analyzeTool(fileContent);

  return { fileContent, writeResult, analysis };
}

/**
 * Record workflow
 */
async function recordMode() {
  console.log('🔴 Recording mode: capturing agent run...\n');

  const recorder = createRecorder();
  const result = await simulateAgentRun(recorder);

  const fixturesDir = resolve('fixtures');
  if (!existsSync(fixturesDir)) {
    mkdirSync(fixturesDir, { recursive: true });
  }

  const fixturePath = resolve(fixturesDir, 'demo.json');
  recorder.saveFixture(fixturePath);

  console.log(`✅ Fixture saved to: ${fixturePath}`);
  console.log(`📊 Recorded ${recorder.getFixture().toolCalls.length} tool calls\n`);

  const fixture = recorder.getFixture();
  console.log('Tool calls:');
  fixture.toolCalls.forEach((call, i) => {
    console.log(`  ${i + 1}. ${call.toolName}(${JSON.stringify(call.args)})`);
  });
  console.log('');
}

/**
 * Replay workflow
 */
async function replayMode(fixturePath: string) {
  console.log(`🔵 Replay mode: replaying from ${fixturePath}\n`);

  const fixture = loadFixture(fixturePath);

  // Real tool implementations
  const toolImpls = {
    readFile: async (path: string) => `Content of ${path}`,
    writeFile: async (path: string, content: string) => `Wrote ${content.length} bytes to ${path}`,
    analyze: async (data: string) => ({ lines: data.split('\n').length, chars: data.length }),
  };

  const result = await replay(fixture, toolImpls);

  console.log(`📊 Replay Results:`);
  console.log(`  Total calls: ${result.summary.totalCalls}`);
  console.log(`  Passing: ${result.summary.passingCalls}`);
  console.log(`  Failing: ${result.summary.failingCalls}`);
  console.log(`  Status: ${result.summary.passed ? '✅ PASSED' : '❌ FAILED'}\n`);

  if (result.divergences.length > 0) {
    console.log('Divergences found:');
    result.divergences.forEach((div, i) => {
      console.log(`  ${i + 1}. [${div.type}] ${div.toolName}: ${div.message}`);
    });
  } else {
    console.log('No divergences - all tools match recorded behavior!\n');
  }

  // Example assertions
  try {
    console.log('Running assertions...');
    expect(result).toCallTool('readFile');
    console.log('  ✅ readFile was called');

    expect(result).toCallTool('writeFile').before('analyze');
    console.log('  ✅ writeFile called before analyze');

    expect(result).toCallTool('readFile').times(1);
    console.log('  ✅ readFile called exactly once');

    console.log('\n✅ All assertions passed!');
  } catch (error) {
    console.log(`\n❌ Assertion failed: ${(error as Error).message}`);
    process.exit(1);
  }
}

/**
 * Mock injector demo
 */
function mockInjectorDemo() {
  console.log('🟡 Mock Injector Demo\n');

  const fixture = loadFixture(resolve('fixtures', 'demo.json'));
  const injector = createMockInjector(fixture);
  const tools = injector.allMockedTools();

  console.log(`Available mocked tools: ${Object.keys(tools).join(', ')}\n`);

  // Demonstrate mock tool usage
  const mockedReadFile = injector.getMockedTool('readFile');
  const result1 = mockedReadFile('test.txt');
  console.log(`Mock readFile('test.txt') returned:`, result1);

  const mockedWriteFile = injector.getMockedTool('writeFile');
  const result2 = mockedWriteFile('output.txt', '...');
  console.log(`Mock writeFile('output.txt', '...') returned:`, result2);

  console.log('\n✅ Mock injector working correctly!');
}

/**
 * CLI entrypoint
 */
async function main() {
  const command = process.argv[2];
  const arg = process.argv[3];

  if (!command) {
    console.log('Usage: npm start -- <record|replay|mock> [fixture-path]');
    console.log('\nCommands:');
    console.log('  record              - Record a demo agent run to fixtures/demo.json');
    console.log('  replay <path>       - Replay fixture and check for divergences');
    console.log('  mock                - Demo mock tool injection (requires fixtures/demo.json)');
    process.exit(0);
  }

  try {
    if (command === 'record') {
      await recordMode();
    } else if (command === 'replay') {
      const path = arg || resolve('fixtures', 'demo.json');
      await replayMode(path);
    } else if (command === 'mock') {
      mockInjectorDemo();
    } else {
      console.error(`Unknown command: ${command}`);
      process.exit(1);
    }
  } catch (error) {
    console.error('Error:', (error as Error).message);
    process.exit(1);
  }
}

main();
