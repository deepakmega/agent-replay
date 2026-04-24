import { describe, it, expect, beforeEach } from 'vitest';
import { createMockInjector } from '../src/mock-injector';
import { AgentFixture, ToolCall, AssertionError } from '../src/types';

describe('MockInjector', () => {
  describe('createMockInjector', () => {
    it('creates a mock injector instance with valid fixture', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: { query: 'test' },
            output: { results: [] },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      expect(injector).toBeDefined();
      expect(typeof injector.getMockedTool).toBe('function');
    });

    it('throws AssertionError when fixture is null', () => {
      expect(() => createMockInjector(null as any)).toThrow(
        AssertionError
      );
      expect(() => createMockInjector(null as any)).toThrow(
        'AgentFixture cannot be null or undefined'
      );
    });

    it('throws AssertionError when fixture is undefined', () => {
      expect(() => createMockInjector(undefined as any)).toThrow(
        AssertionError
      );
    });

    it('throws AssertionError when toolCalls is not an array', () => {
      const fixture = {
        toolCalls: null as any,
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      expect(() => createMockInjector(fixture)).toThrow(
        AssertionError
      );
      expect(() => createMockInjector(fixture)).toThrow(
        'AgentFixture.toolCalls must be an array'
      );
    });

    it('throws AssertionError when tool call has missing toolName', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: '' as any,
            args: {},
            output: {},
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      expect(() => createMockInjector(fixture)).toThrow(
        AssertionError
      );
    });

    it('throws AssertionError when tool call has non-string toolName', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 123 as any,
            args: {},
            output: {},
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      expect(() => createMockInjector(fixture)).toThrow(
        AssertionError
      );
    });
  });

  describe('getMockedTool', () => {
    it('returns a function for a valid tool name', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: { query: 'test' },
            output: { results: ['item1'] },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const tool = injector.getMockedTool('search');
      expect(typeof tool).toBe('function');
    });

    it('returns recorded output when mocked tool is called', () => {
      const expectedOutput = { results: ['item1', 'item2'] };
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: { query: 'test' },
            output: expectedOutput,
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');
      const result = searchTool({ query: 'test' });
      expect(result).toEqual(expectedOutput);
    });

    it('returns outputs in the correct order for multiple calls to same tool', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: { query: 'first' },
            output: { results: ['first-result'] },
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-2',
            toolName: 'search',
            args: { query: 'second' },
            output: { results: ['second-result'] },
            timestamp: Date.now() + 100,
            duration: 100,
          },
          {
            id: 'call-3',
            toolName: 'search',
            args: { query: 'third' },
            output: { results: ['third-result'] },
            timestamp: Date.now() + 200,
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');

      expect(searchTool()).toEqual({ results: ['first-result'] });
      expect(searchTool()).toEqual({ results: ['second-result'] });
      expect(searchTool()).toEqual({ results: ['third-result'] });
    });

    it('throws AssertionError when requested tool does not exist', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: {},
            output: {},
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      expect(() => injector.getMockedTool('nonexistent')).toThrow(
        AssertionError
      );
      expect(() => injector.getMockedTool('nonexistent')).toThrow(
        /No tool named "nonexistent" found in fixture/
      );
    });

    it('throws AssertionError when tool name is empty string', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: {},
            output: {},
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      expect(() => injector.getMockedTool('')).toThrow(
        AssertionError
      );
    });

    it('throws AssertionError when tool name is not a string', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: {},
            output: {},
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      expect(() => injector.getMockedTool(123 as any)).toThrow(
        AssertionError
      );
    });
  });

  describe('Overflow handling', () => {
    it('throws AssertionError when tool is called more times than recorded', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: { query: 'first' },
            output: { results: ['result1'] },
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-2',
            toolName: 'search',
            args: { query: 'second' },
            output: { results: ['result2'] },
            timestamp: Date.now() + 100,
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');

      searchTool(); // First call - OK
      searchTool(); // Second call - OK
      
      expect(() => searchTool()).toThrow(AssertionError);
      expect(() => searchTool()).toThrow(
        /Tool "search" was called more times than recorded/
      );
    });

    it('includes call count in overflow error message', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'fetch',
            args: { url: 'http://example.com' },
            output: { status: 200 },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const fetchTool = injector.getMockedTool('fetch');

      fetchTool(); // First call

      try {
        fetchTool(); // Second call - overflow
        throw new Error('Should have thrown AssertionError');
      } catch (err) {
        expect(err).toBeInstanceOf(AssertionError);
        expect((err as Error).message).toMatch(/call #2/);
      }
    });

    it('tracks overflow for each tool independently', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: {},
            output: { results: [] },
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-2',
            toolName: 'fetch',
            args: {},
            output: { status: 200 },
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-3',
            toolName: 'fetch',
            args: {},
            output: { status: 200 },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');
      const fetchTool = injector.getMockedTool('fetch');

      searchTool(); // First call to search - OK
      expect(() => searchTool()).toThrow(AssertionError); // Second call - overflow

      // Fetch tool should still work independently
      fetchTool(); // First call to fetch - OK
      fetchTool(); // Second call to fetch - OK
      expect(() => fetchTool()).toThrow(AssertionError); // Third call - overflow
    });
  });

  describe('reset()', () => {
    it('resets call counters to zero', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: { query: 'test' },
            output: { results: ['item1'] },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');

      const result1 = searchTool();
      expect(result1).toEqual({ results: ['item1'] });

      injector.reset();

      const result2 = searchTool();
      expect(result2).toEqual({ results: ['item1'] });
    });

    it('allows replaying from the beginning after reset', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: { query: 'first' },
            output: { results: ['first-result'] },
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-2',
            toolName: 'search',
            args: { query: 'second' },
            output: { results: ['second-result'] },
            timestamp: Date.now() + 100,
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');

      // First replay
      expect(searchTool()).toEqual({ results: ['first-result'] });
      expect(searchTool()).toEqual({ results: ['second-result'] });

      // Reset and replay
      injector.reset();
      expect(searchTool()).toEqual({ results: ['first-result'] });
      expect(searchTool()).toEqual({ results: ['second-result'] });
    });

    it('resets counters for all tools after reset', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: {},
            output: { results: ['result1'] },
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-2',
            toolName: 'fetch',
            args: {},
            output: { status: 200 },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');
      const fetchTool = injector.getMockedTool('fetch');

      searchTool();
      fetchTool();

      injector.reset();

      expect(searchTool()).toEqual({ results: ['result1'] });
      expect(fetchTool()).toEqual({ status: 200 });
    });

    it('allows overflow errors to occur again after reset', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: {},
            output: { results: [] },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');

      searchTool(); // OK
      expect(() => searchTool()).toThrow(AssertionError); // Overflow

      injector.reset();

      searchTool(); // OK again
      expect(() => searchTool()).toThrow(AssertionError); // Overflow again
    });
  });

  describe('allMockedTools', () => {
    it('returns all mocked tools as a record', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: {},
            output: { results: [] },
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-2',
            toolName: 'fetch',
            args: {},
            output: { status: 200 },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const tools = injector.allMockedTools();

      expect(tools).toBeDefined();
      expect(typeof tools.search).toBe('function');
      expect(typeof tools.fetch).toBe('function');
      expect(Object.keys(tools).length).toBe(2);
    });

    it('returns an empty object when no tools are recorded', () => {
      const fixture: AgentFixture = {
        toolCalls: [],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const tools = injector.allMockedTools();

      expect(tools).toEqual({});
    });

    it('tools from allMockedTools work correctly', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'search',
            args: { query: 'test' },
            output: { results: ['result1'] },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const tools = injector.allMockedTools();

      const result = tools.search();
      expect(result).toEqual({ results: ['result1'] });
    });
  });

  describe('Multiple tool types', () => {
    it('works with search tool type', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'search-1',
            toolName: 'search',
            args: { query: 'test query' },
            output: { results: ['item1', 'item2'], count: 2 },
            timestamp: Date.now(),
            duration: 150,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');
      const result = searchTool({ query: 'test query' });

      expect(result).toEqual({ results: ['item1', 'item2'], count: 2 });
    });

    it('works with fetch tool type', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'fetch-1',
            toolName: 'fetch',
            args: { url: 'https://api.example.com/data' },
            output: { status: 200, body: { data: 'example' } },
            timestamp: Date.now(),
            duration: 500,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const fetchTool = injector.getMockedTool('fetch');
      const result = fetchTool({ url: 'https://api.example.com/data' });

      expect(result).toEqual({ status: 200, body: { data: 'example' } });
    });

    it('works with multiple different tool types', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'search-1',
            toolName: 'search',
            args: { query: 'test' },
            output: { results: ['found'] },
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'fetch-1',
            toolName: 'fetch',
            args: { url: 'http://example.com' },
            output: { status: 200 },
            timestamp: Date.now() + 100,
            duration: 200,
          },
          {
            id: 'grep-1',
            toolName: 'grep',
            args: { pattern: 'test' },
            output: { matches: 5 },
            timestamp: Date.now() + 300,
            duration: 50,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const searchTool = injector.getMockedTool('search');
      const fetchTool = injector.getMockedTool('fetch');
      const grepTool = injector.getMockedTool('grep');

      expect(searchTool()).toEqual({ results: ['found'] });
      expect(fetchTool()).toEqual({ status: 200 });
      expect(grepTool()).toEqual({ matches: 5 });
    });

    it('handles tools with complex output structures', () => {
      const complexOutput = {
        nested: {
          deep: {
            data: [1, 2, 3],
            meta: { count: 3, timestamp: 123456 },
          },
        },
        array: [
          { id: 1, name: 'item1' },
          { id: 2, name: 'item2' },
        ],
      };

      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'complex',
            args: {},
            output: complexOutput,
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const complexTool = injector.getMockedTool('complex');
      const result = complexTool();

      expect(result).toEqual(complexOutput);
      expect(result.nested.deep.data).toEqual([1, 2, 3]);
    });

    it('preserves output types (strings, numbers, booleans)', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'tool1',
            args: {},
            output: 'string output',
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-2',
            toolName: 'tool2',
            args: {},
            output: 42,
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-3',
            toolName: 'tool3',
            args: {},
            output: true,
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-4',
            toolName: 'tool4',
            args: {},
            output: null,
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);

      expect(injector.getMockedTool('tool1')()).toBe('string output');
      expect(injector.getMockedTool('tool2')()).toBe(42);
      expect(injector.getMockedTool('tool3')()).toBe(true);
      expect(injector.getMockedTool('tool4')()).toBeNull();
    });
  });

  describe('Edge cases', () => {
    it('handles fixture with empty toolCalls array', () => {
      const fixture: AgentFixture = {
        toolCalls: [],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      expect(() => injector.getMockedTool('any')).toThrow(AssertionError);
    });

    it('handles tool arguments are not used (mock always returns recorded output)', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'tool',
            args: { expectedArg: 'expected' },
            output: { recorded: true },
            timestamp: Date.now(),
            duration: 100,
          },
          {
            id: 'call-2',
            toolName: 'tool',
            args: { expectedArg: 'expected' },
            output: { recorded: true },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const tool = injector.getMockedTool('tool');

      // Arguments passed to tool are not validated - just returns recorded output regardless of args
      expect(tool({ differentArg: 'different' })).toEqual({ recorded: true });
      expect(tool()).toEqual({ recorded: true });
    });

    it('handles special tool names with hyphens and underscores', () => {
      const fixture: AgentFixture = {
        toolCalls: [
          {
            id: 'call-1',
            toolName: 'my-special_tool',
            args: {},
            output: { result: true },
            timestamp: Date.now(),
            duration: 100,
          },
        ],
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const tool = injector.getMockedTool('my-special_tool');
      expect(tool()).toEqual({ result: true });
    });

    it('handles large number of recorded calls', () => {
      const toolCalls: ToolCall[] = [];
      for (let i = 0; i < 1000; i++) {
        toolCalls.push({
          id: `call-${i}`,
          toolName: 'search',
          args: { index: i },
          output: { index: i },
          timestamp: Date.now() + i,
          duration: 100,
        });
      }

      const fixture: AgentFixture = {
        toolCalls,
        llmCalls: [],
        metadata: { timestamp: Date.now(), version: '1.0' },
      };

      const injector = createMockInjector(fixture);
      const tool = injector.getMockedTool('search');

      for (let i = 0; i < 1000; i++) {
        const result = tool();
        expect(result).toEqual({ index: i });
      }

      expect(() => tool()).toThrow(AssertionError);
    });
  });
});
