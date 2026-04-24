import { randomUUID } from 'crypto';
import { writeFileSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { performance } from 'perf_hooks';
import { AgentFixture, ToolCall, LLMCall, AgentFixtureMetadata } from './types';

interface Recorder {
  wrapTool(name: string, fn: Function): Function;
  wrapLLM(client: unknown): unknown;
  saveFixture(path: string): void;
  getFixture(): AgentFixture;
}

export function createRecorder(): Recorder {
  const toolCalls: ToolCall[] = [];
  const llmCalls: LLMCall[] = [];

  function wrapTool(name: string, fn: Function): Function {
    return async function wrappedTool(...args: unknown[]): Promise<unknown> {
      const callId = randomUUID();
      const timestamp = Date.now();
      const startTime = performance.now();

      try {
        const result = await fn(...args);
        const duration = performance.now() - startTime;

        toolCalls.push({
          id: callId,
          toolName: name,
          args: argsToRecord(args),
          output: result,
          timestamp,
          duration,
        });

        return result;
      } catch (error) {
        const duration = performance.now() - startTime;
        const errorMessage = error instanceof Error ? error.message : String(error);

        toolCalls.push({
          id: callId,
          toolName: name,
          args: argsToRecord(args),
          output: null,
          timestamp,
          duration,
          error: errorMessage,
        });

        throw error;
      }
    };
  }

  function wrapLLM(client: unknown): unknown {
    if (!client || typeof client !== 'object') {
      return client;
    }

    const wrappedClient: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(client)) {
      if (typeof value === 'function') {
        wrappedClient[key] = async function wrappedLLMMethod(...args: unknown[]): Promise<unknown> {
          const callId = randomUUID();
          const timestamp = Date.now();

          try {
            const result = await (value as Function)(...args);

            const prompt = extractPrompt(args);
            const response = typeof result === 'string' ? result : JSON.stringify(result);

            llmCalls.push({
              id: callId,
              prompt,
              response,
              timestamp,
            });

            return result;
          } catch (error) {
            throw error;
          }
        };
      } else {
        wrappedClient[key] = value;
      }
    }

    return wrappedClient;
  }

  function saveFixture(path: string): void {
    const resolvedPath = resolve(path);
    const metadata: AgentFixtureMetadata = {
      timestamp: Date.now(),
      version: '1.0.0',
    };

    const fixture: AgentFixture = {
      toolCalls,
      llmCalls,
      metadata,
    };

    const json = JSON.stringify(fixture, null, 2);
    writeFileSync(resolvedPath, json, 'utf-8');
  }

  function getFixture(): AgentFixture {
    const metadata: AgentFixtureMetadata = {
      timestamp: Date.now(),
      version: '1.0.0',
    };

    return {
      toolCalls,
      llmCalls,
      metadata,
    };
  }

  return {
    wrapTool,
    wrapLLM,
    saveFixture,
    getFixture,
  };
}

function argsToRecord(args: unknown[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (let i = 0; i < args.length; i++) {
    result[`arg${i}`] = args[i];
  }

  return result;
}

function extractPrompt(args: unknown[]): string {
  if (args.length === 0) {
    return '';
  }

  const firstArg = args[0];

  if (typeof firstArg === 'string') {
    return firstArg;
  }

  if (firstArg && typeof firstArg === 'object') {
    const obj = firstArg as Record<string, unknown>;
    if (typeof obj.prompt === 'string') {
      return obj.prompt;
    }
    if (typeof obj.messages !== 'undefined') {
      return JSON.stringify(obj.messages);
    }
  }

  return JSON.stringify(firstArg);
}
