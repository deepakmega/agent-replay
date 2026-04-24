import { describe, it, expect } from 'vitest';
import {
  replay,
  // reconstructArgsArray is not exported, so we'll test it indirectly through replay
} from '../src/replayer';
import {
  AgentFixture,
  ToolCall,
  LLMCall,
  AgentFixtureMetadata,
} from '../src/types';

function createToolCall(
  overrides: Partial<ToolCall> = {}
): ToolCall {
  const defaults: ToolCall = {
    id: 'call-1',
    toolName: 'testTool',
    args: {},
    output: 'result',
    timestamp: 1000,
    duration: 100,
  };
  return { ...defaults, ...overrides };
}

function createFixture(
  toolCalls: ToolCall[],
  overrides: Partial<AgentFixture> = {}
): AgentFixture {
  const metadata: AgentFixtureMetadata = {
    timestamp: Date.now(),
    version: '1.0.0',
  };
  return {
    toolCalls,
    llmCalls: [],
    metadata,
    ...overrides,
  };
}

describe('replayer', () => {
  describe('replay with matching output', () => {
    it('should pass with matching string output', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'greet',
        args: { arg0: 'Alice' },
        output: 'Hello, Alice!',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        greet: (name: string) => `Hello, ${name}!`,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
      expect(result.summary.passingCalls).toBe(1);
      expect(result.summary.failingCalls).toBe(0);
    });

    it('should pass with matching numeric output', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'add',
        args: { arg0: 5, arg1: 3 },
        output: 8,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        add: (a: number, b: number) => a + b,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should pass with matching object output', async () => {
      const output = { name: 'Alice', age: 30, active: true };
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getUser',
        args: { arg0: 'alice-id' },
        output,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getUser: (id: string) => ({ name: 'Alice', age: 30, active: true }),
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should pass with matching array output', async () => {
      const output = [1, 2, 3, 4, 5];
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getNumbers',
        args: {},
        output,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getNumbers: () => [1, 2, 3, 4, 5],
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should pass with null output', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'noReturn',
        args: {},
        output: null,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        noReturn: () => null,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should pass multiple matching calls', async () => {
      const toolCalls = [
        createToolCall({
          id: 'call-1',
          toolName: 'double',
          args: { arg0: 5 },
          output: 10,
        }),
        createToolCall({
          id: 'call-2',
          toolName: 'double',
          args: { arg0: 3 },
          output: 6,
        }),
        createToolCall({
          id: 'call-3',
          toolName: 'greet',
          args: { arg0: 'Bob' },
          output: 'Hi, Bob!',
        }),
      ];

      const fixture = createFixture(toolCalls);
      const toolImpls = {
        double: (n: number) => n * 2,
        greet: (name: string) => `Hi, ${name}!`,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
      expect(result.summary.totalCalls).toBe(3);
      expect(result.summary.passingCalls).toBe(3);
    });
  });

  describe('replay with mismatched output', () => {
    it('should detect string output mismatch', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'greet',
        args: { arg0: 'Alice' },
        output: 'Hello, Alice!',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        greet: (name: string) => `Hi, ${name}!`,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('wrong_output');
      expect(result.divergences[0].callId).toBe('call-1');
      expect(result.divergences[0].toolName).toBe('greet');
      expect(result.divergences[0].expected).toBe('Hello, Alice!');
      expect(result.divergences[0].actual).toBe('Hi, Alice!');
      expect(result.summary.passed).toBe(false);
      expect(result.summary.failingCalls).toBe(1);
      expect(result.summary.passingCalls).toBe(0);
    });

    it('should detect numeric output mismatch', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'add',
        args: { arg0: 5, arg1: 3 },
        output: 10,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        add: (a: number, b: number) => a + b,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('wrong_output');
      expect(result.divergences[0].expected).toBe(10);
      expect(result.divergences[0].actual).toBe(8);
    });

    it('should detect object property mismatch', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getUser',
        args: { arg0: 'alice-id' },
        output: { name: 'Alice', age: 30, active: true },
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getUser: (id: string) => ({ name: 'Alice', age: 25, active: true }),
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('wrong_output');
    });

    it('should detect array length mismatch', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getNumbers',
        args: {},
        output: [1, 2, 3],
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getNumbers: () => [1, 2, 3, 4, 5],
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('wrong_output');
    });

    it('should detect array element mismatch', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getNumbers',
        args: {},
        output: [1, 2, 3, 4, 5],
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getNumbers: () => [1, 2, 99, 4, 5],
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('wrong_output');
    });

    it('should detect type mismatch', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getValue',
        args: {},
        output: '123',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getValue: () => 123,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('wrong_output');
    });

    it('should detect nested object mismatch', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getConfig',
        args: {},
        output: {
          db: { host: 'localhost', port: 5432 },
          cache: { ttl: 3600 },
        },
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getConfig: () => ({
          db: { host: 'localhost', port: 3306 },
          cache: { ttl: 3600 },
        }),
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('wrong_output');
    });
  });

  describe('replay with missing implementation', () => {
    it('should add extra_call divergence when implementation is missing', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'unknownTool',
        args: { arg0: 'test' },
        output: 'result',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {};

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('extra_call');
      expect(result.divergences[0].callId).toBe('call-1');
      expect(result.divergences[0].toolName).toBe('unknownTool');
      expect(result.divergences[0].message).toContain('No implementation provided');
      expect(result.summary.passed).toBe(false);
    });

    it('should continue processing after missing implementation', async () => {
      const toolCalls = [
        createToolCall({
          id: 'call-1',
          toolName: 'unknownTool',
          args: {},
          output: 'result',
        }),
        createToolCall({
          id: 'call-2',
          toolName: 'knownTool',
          args: { arg0: 5 },
          output: 10,
        }),
      ];

      const fixture = createFixture(toolCalls);
      const toolImpls = {
        knownTool: (n: number) => n * 2,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('extra_call');
      expect(result.summary.totalCalls).toBe(2);
      expect(result.summary.failingCalls).toBe(1);
      expect(result.summary.passingCalls).toBe(1);
    });

    it('should handle multiple missing implementations', async () => {
      const toolCalls = [
        createToolCall({
          id: 'call-1',
          toolName: 'tool1',
          args: {},
          output: 'result',
        }),
        createToolCall({
          id: 'call-2',
          toolName: 'tool2',
          args: {},
          output: 'result',
        }),
      ];

      const fixture = createFixture(toolCalls);
      const toolImpls = {};

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(2);
      expect(result.divergences[0].type).toBe('extra_call');
      expect(result.divergences[1].type).toBe('extra_call');
      expect(result.summary.failingCalls).toBe(2);
    });
  });

  describe('reconstructArgsArray', () => {
    it('should reconstruct args with single parameter', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'echo',
        args: { arg0: 'hello' },
        output: 'hello',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        echo: (msg: string) => msg,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should reconstruct args with multiple parameters in order', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'concat',
        args: { arg0: 'hello', arg1: ' ', arg2: 'world' },
        output: 'hello world',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        concat: (a: string, b: string, c: string) => a + b + c,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should reconstruct args correctly even with numeric ordering', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'multiArg',
        args: {
          arg2: 'third',
          arg0: 'first',
          arg1: 'second',
          arg10: 'eleventh',
        },
        output: 'first-second-third-eleventh',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        multiArg: (a: string, b: string, c: string, d: string) =>
          `${a}-${b}-${c}-${d}`,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should handle empty args', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'noArgs',
        args: {},
        output: 'constant',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        noArgs: () => 'constant',
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should ignore non-arg keys in args object', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'selectiveArgs',
        args: { arg0: 'keep', metadata: 'ignore', arg1: 'also-keep' },
        output: 'keep-also-keep',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        selectiveArgs: (a: string, b: string) => `${a}-${b}`,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should maintain correct numeric order (not lexical)', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'orderTest',
        args: {
          arg9: 10,
          arg1: 2,
          arg0: 1,
          arg10: 11,
        },
        output: [1, 2, 10, 11],
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        orderTest: (a: number, b: number, c: number, d: number) => [a, b, c, d],
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });
  });

  describe('error handling', () => {
    it('should detect when implementation throws error but success was expected', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'willThrow',
        args: {},
        output: 'success',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        willThrow: () => {
          throw new Error('Unexpected error');
        },
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('wrong_output');
      expect(result.divergences[0].actual).toBe('Unexpected error');
      expect(result.divergences[0].message).toContain('Unexpected error');
    });

    it('should detect when error was expected but success occurred', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'shouldError',
        args: {},
        output: null,
        error: 'Expected error',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        shouldError: () => 'success',
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
      expect(result.divergences[0].type).toBe('wrong_output');
      expect(result.divergences[0].message).toContain('Expected error but got success');
    });

    it('should pass when both recorded and actual errors match', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'mayFail',
        args: {},
        output: null,
        error: 'Expected failure',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        mayFail: () => {
          throw new Error('Expected failure');
        },
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should handle non-Error thrown values', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'throwString',
        args: {},
        output: null,
        error: 'String error',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        throwString: () => {
          // eslint-disable-next-line no-throw-literal
          throw 'String error';
        },
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });
  });

  describe('async tool implementations', () => {
    it('should handle async tools correctly', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'asyncAdd',
        args: { arg0: 5, arg1: 3 },
        output: 8,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        asyncAdd: async (a: number, b: number) => {
          return a + b;
        },
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });

    it('should handle async errors correctly', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'asyncFail',
        args: {},
        output: null,
        error: 'Async error',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        asyncFail: async () => {
          throw new Error('Async error');
        },
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });
  });

  describe('complex scenarios', () => {
    it('should handle mixed passing and failing calls', async () => {
      const toolCalls = [
        createToolCall({
          id: 'call-1',
          toolName: 'double',
          args: { arg0: 5 },
          output: 10,
        }),
        createToolCall({
          id: 'call-2',
          toolName: 'unknownTool',
          args: {},
          output: 'result',
        }),
        createToolCall({
          id: 'call-3',
          toolName: 'double',
          args: { arg0: 3 },
          output: 7,
        }),
      ];

      const fixture = createFixture(toolCalls);
      const toolImpls = {
        double: (n: number) => n * 2,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(2);
      expect(result.summary.totalCalls).toBe(3);
      expect(result.summary.passingCalls).toBe(1);
      expect(result.summary.failingCalls).toBe(2);
    });

    it('should preserve fixture data in result', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'test',
        args: {},
        output: 'result',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        test: () => 'result',
      };

      const result = await replay(fixture, toolImpls);

      expect(result.fixture).toEqual(fixture);
      expect(result.fixture.toolCalls).toHaveLength(1);
      expect(result.fixture.metadata.version).toBe('1.0.0');
    });

    it('should handle deeply nested object comparisons', async () => {
      const output = {
        level1: {
          level2: {
            level3: {
              data: [1, 2, { nested: 'value' }],
            },
          },
        },
      };

      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'deepObj',
        args: {},
        output,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        deepObj: () => ({
          level1: {
            level2: {
              level3: {
                data: [1, 2, { nested: 'value' }],
              },
            },
          },
        }),
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
      expect(result.summary.passed).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('should handle boolean values correctly', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'isTrue',
        args: {},
        output: true,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        isTrue: () => true,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
    });

    it('should distinguish false from falsy values', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'isFalse',
        args: {},
        output: false,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        isFalse: () => 0,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(1);
    });

    it('should handle zero correctly', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getZero',
        args: {},
        output: 0,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getZero: () => 0,
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
    });

    it('should handle empty string correctly', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getEmpty',
        args: {},
        output: '',
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getEmpty: () => '',
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
    });

    it('should handle undefined in nested objects', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getPartial',
        args: {},
        output: { a: 1, b: undefined },
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getPartial: () => ({ a: 1, b: undefined }),
      };

      const result = await replay(fixture, toolImpls);

      expect(result.divergences).toHaveLength(0);
    });

    it('should handle NaN values', async () => {
      const toolCall = createToolCall({
        id: 'call-1',
        toolName: 'getNaN',
        args: {},
        output: NaN,
      });

      const fixture = createFixture([toolCall]);
      const toolImpls = {
        getNaN: () => NaN,
      };

      const result = await replay(fixture, toolImpls);

      // Note: NaN !== NaN in JavaScript, so this should be a divergence
      expect(result.divergences).toHaveLength(1);
    });
  });
});
