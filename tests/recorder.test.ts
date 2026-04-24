import { describe, it, expect, beforeEach } from 'vitest';
import { createRecorder } from '../src/recorder';

describe('recorder', () => {
  let recorder: ReturnType<typeof createRecorder>;

  beforeEach(() => {
    recorder = createRecorder();
  });

  describe('wrapTool', () => {
    it('records tool arguments and output', async () => {
      const mockTool = async (a: string, b: number) => {
        return `result: ${a} ${b}`;
      };

      const wrappedTool = recorder.wrapTool('testTool', mockTool);
      const result = await wrappedTool('hello', 42);

      expect(result).toBe('result: hello 42');

      const fixture = recorder.getFixture();
      expect(fixture.toolCalls).toHaveLength(1);
      expect(fixture.toolCalls[0]).toMatchObject({
        toolName: 'testTool',
        args: { arg0: 'hello', arg1: 42 },
        output: 'result: hello 42',
      });
      expect(fixture.toolCalls[0].id).toBeDefined();
      expect(fixture.toolCalls[0].timestamp).toBeDefined();
      expect(fixture.toolCalls[0].duration).toBeGreaterThanOrEqual(0);
    });

    it('records tool errors', async () => {
      const mockTool = async () => {
        throw new Error('Tool failed');
      };

      const wrappedTool = recorder.wrapTool('errorTool', mockTool);

      await expect(wrappedTool()).rejects.toThrow('Tool failed');

      const fixture = recorder.getFixture();
      expect(fixture.toolCalls).toHaveLength(1);
      expect(fixture.toolCalls[0]).toMatchObject({
        toolName: 'errorTool',
        args: {},
        output: null,
        error: 'Tool failed',
      });
      expect(fixture.toolCalls[0].duration).toBeGreaterThanOrEqual(0);
    });

    it('records tool errors thrown as non-Error objects', async () => {
      const mockTool = async () => {
        throw 'string error';
      };

      const wrappedTool = recorder.wrapTool('errorTool', mockTool);

      await expect(wrappedTool()).rejects.toBe('string error');

      const fixture = recorder.getFixture();
      expect(fixture.toolCalls[0].error).toBe('string error');
      expect(fixture.toolCalls[0].output).toBeNull();
    });

    it('handles multiple tool calls', async () => {
      const mockTool1 = async (x: number) => x * 2;
      const mockTool2 = async (y: string) => y.toUpperCase();

      const wrapped1 = recorder.wrapTool('double', mockTool1);
      const wrapped2 = recorder.wrapTool('uppercase', mockTool2);

      await wrapped1(5);
      await wrapped2('hello');

      const fixture = recorder.getFixture();
      expect(fixture.toolCalls).toHaveLength(2);
      expect(fixture.toolCalls[0].toolName).toBe('double');
      expect(fixture.toolCalls[0].output).toBe(10);
      expect(fixture.toolCalls[1].toolName).toBe('uppercase');
      expect(fixture.toolCalls[1].output).toBe('HELLO');
    });

    it('records object arguments correctly', async () => {
      const mockTool = async (obj: { name: string; age: number }) => {
        return `${obj.name} is ${obj.age}`;
      };

      const wrappedTool = recorder.wrapTool('objectTool', mockTool);
      await wrappedTool({ name: 'Alice', age: 30 });

      const fixture = recorder.getFixture();
      expect(fixture.toolCalls[0].args.arg0).toEqual({ name: 'Alice', age: 30 });
    });

    it('generates unique IDs for each call', async () => {
      const mockTool = async () => 'result';

      const wrappedTool = recorder.wrapTool('tool', mockTool);
      await wrappedTool();
      await wrappedTool();
      await wrappedTool();

      const fixture = recorder.getFixture();
      const ids = fixture.toolCalls.map((c) => c.id);
      expect(new Set(ids).size).toBe(3);
    });

    it('records timestamps for each call', async () => {
      const mockTool = async () => 'result';

      const wrappedTool = recorder.wrapTool('tool', mockTool);
      const before = Date.now();
      await wrappedTool();
      const after = Date.now();

      const fixture = recorder.getFixture();
      expect(fixture.toolCalls[0].timestamp).toBeGreaterThanOrEqual(before);
      expect(fixture.toolCalls[0].timestamp).toBeLessThanOrEqual(after);
    });

    it('records duration for calls', async () => {
      const mockTool = async () => {
        await new Promise((resolve) => setTimeout(resolve, 30));
        return 'result';
      };

      const wrappedTool = recorder.wrapTool('slowTool', mockTool);
      await wrappedTool();

      const fixture = recorder.getFixture();
      expect(fixture.toolCalls[0].duration).toBeGreaterThanOrEqual(20);
    });
  });

  describe('wrapLLM', () => {
    it('wraps and records LLM method calls with string prompts', async () => {
      const mockClient = {
        complete: async (prompt: string) => 'LLM response',
        other: 'not a function',
      };

      const wrappedClient = recorder.wrapLLM(mockClient);
      const result = await (wrappedClient as any).complete('Tell me a joke');

      expect(result).toBe('LLM response');

      const fixture = recorder.getFixture();
      expect(fixture.llmCalls).toHaveLength(1);
      expect(fixture.llmCalls[0]).toMatchObject({
        prompt: 'Tell me a joke',
        response: 'LLM response',
      });
      expect(fixture.llmCalls[0].id).toBeDefined();
      expect(fixture.llmCalls[0].timestamp).toBeDefined();
    });

    it('extracts prompt from object with prompt property', async () => {
      const mockClient = {
        generate: async (config: { prompt: string; temperature: number }) => 'response text',
      };

      const wrappedClient = recorder.wrapLLM(mockClient);
      await (wrappedClient as any).generate({ prompt: 'What is 2+2?', temperature: 0.5 });

      const fixture = recorder.getFixture();
      expect(fixture.llmCalls[0].prompt).toBe('What is 2+2?');
    });

    it('extracts prompt from object with messages property', async () => {
      const mockClient = {
        chat: async (config: { messages: Array<{ role: string; content: string }> }) =>
          'response',
      };

      const wrappedClient = recorder.wrapLLM(mockClient);
      const messages = [
        { role: 'user', content: 'Hello' },
        { role: 'assistant', content: 'Hi there' },
      ];
      await (wrappedClient as any).chat({ messages });

      const fixture = recorder.getFixture();
      expect(fixture.llmCalls[0].prompt).toBe(JSON.stringify(messages));
    });

    it('handles LLM response as JSON object', async () => {
      const mockClient = {
        analyze: async (prompt: string) => ({ sentiment: 'positive', score: 0.95 }),
      };

      const wrappedClient = recorder.wrapLLM(mockClient);
      await (wrappedClient as any).analyze('Great product!');

      const fixture = recorder.getFixture();
      expect(fixture.llmCalls[0].response).toBe(JSON.stringify({ sentiment: 'positive', score: 0.95 }));
    });

    it('preserves non-function properties', async () => {
      const mockClient = {
        apiKey: 'secret',
        version: '2.0',
        complete: async (prompt: string) => 'response',
      };

      const wrappedClient = recorder.wrapLLM(mockClient) as any;
      expect(wrappedClient.apiKey).toBe('secret');
      expect(wrappedClient.version).toBe('2.0');
      expect(typeof wrappedClient.complete).toBe('function');
    });

    it('handles multiple LLM method calls', async () => {
      const mockClient = {
        complete: async (prompt: string) => 'response1',
        summarize: async (text: string) => 'summary',
      };

      const wrappedClient = recorder.wrapLLM(mockClient);
      await (wrappedClient as any).complete('Tell me something');
      await (wrappedClient as any).summarize('A long text to summarize');

      const fixture = recorder.getFixture();
      expect(fixture.llmCalls).toHaveLength(2);
      expect(fixture.llmCalls[0].prompt).toBe('Tell me something');
      expect(fixture.llmCalls[1].prompt).toBe('A long text to summarize');
    });

    it('handles null client gracefully', () => {
      const wrappedClient = recorder.wrapLLM(null);
      expect(wrappedClient).toBeNull();
    });

    it('handles non-object client gracefully', () => {
      const wrappedClient = recorder.wrapLLM('not an object');
      expect(wrappedClient).toBe('not an object');
    });

    it('records timestamps for LLM calls', async () => {
      const mockClient = {
        complete: async (prompt: string) => 'response',
      };

      const wrappedClient = recorder.wrapLLM(mockClient);
      const before = Date.now();
      await (wrappedClient as any).complete('prompt');
      const after = Date.now();

      const fixture = recorder.getFixture();
      expect(fixture.llmCalls[0].timestamp).toBeGreaterThanOrEqual(before);
      expect(fixture.llmCalls[0].timestamp).toBeLessThanOrEqual(after);
    });

    it('generates unique IDs for LLM calls', async () => {
      const mockClient = {
        complete: async (prompt: string) => 'response',
      };

      const wrappedClient = recorder.wrapLLM(mockClient);
      await (wrappedClient as any).complete('p1');
      await (wrappedClient as any).complete('p2');

      const fixture = recorder.getFixture();
      expect(fixture.llmCalls[0].id).not.toBe(fixture.llmCalls[1].id);
    });
  });

  describe('getFixture', () => {
    it('returns fixture with correct shape', () => {
      const fixture = recorder.getFixture();

      expect(fixture).toHaveProperty('toolCalls');
      expect(fixture).toHaveProperty('llmCalls');
      expect(fixture).toHaveProperty('metadata');
      expect(Array.isArray(fixture.toolCalls)).toBe(true);
      expect(Array.isArray(fixture.llmCalls)).toBe(true);
    });

    it('includes metadata with timestamp and version', () => {
      const before = Date.now();
      const fixture = recorder.getFixture();
      const after = Date.now();

      expect(fixture.metadata.version).toBe('1.0.0');
      expect(fixture.metadata.timestamp).toBeGreaterThanOrEqual(before);
      expect(fixture.metadata.timestamp).toBeLessThanOrEqual(after);
    });

    it('returns all recorded tool and LLM calls', async () => {
      const mockTool = async () => 'tool result';
      const mockClient = {
        complete: async (prompt: string) => 'llm response',
      };

      const wrappedTool = recorder.wrapTool('tool', mockTool);
      const wrappedClient = recorder.wrapLLM(mockClient);

      await wrappedTool();
      await (wrappedClient as any).complete('test');

      const fixture = recorder.getFixture();

      expect(fixture.toolCalls).toHaveLength(1);
      expect(fixture.llmCalls).toHaveLength(1);
      expect(fixture.toolCalls[0].toolName).toBe('tool');
      expect(fixture.llmCalls[0].prompt).toBe('test');
    });

    it('returns empty arrays initially', () => {
      const fixture = recorder.getFixture();

      expect(fixture.toolCalls).toEqual([]);
      expect(fixture.llmCalls).toEqual([]);
    });
  });

  describe('combined recording', () => {
    it('records both tool and LLM calls in order', async () => {
      const mockTool1 = async () => 'result1';
      const mockTool2 = async () => 'result2';
      const mockClient = {
        complete: async (prompt: string) => 'llm response',
      };

      const wrapped1 = recorder.wrapTool('tool1', mockTool1);
      const wrapped2 = recorder.wrapTool('tool2', mockTool2);
      const wrappedClient = recorder.wrapLLM(mockClient);

      await wrapped1();
      await (wrappedClient as any).complete('prompt');
      await wrapped2();

      const fixture = recorder.getFixture();

      expect(fixture.toolCalls).toHaveLength(2);
      expect(fixture.llmCalls).toHaveLength(1);
      expect(fixture.toolCalls[0].toolName).toBe('tool1');
      expect(fixture.toolCalls[1].toolName).toBe('tool2');
    });
  });
});
