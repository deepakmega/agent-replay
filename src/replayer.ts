import { readFileSync } from 'fs';
import { resolve } from 'path';
import { AgentFixture, ReplayResult, Divergence, ToolCall } from './types';

export function loadFixture(path: string): AgentFixture {
  const resolvedPath = resolve(path);
  const content = readFileSync(resolvedPath, 'utf-8');
  const fixture = JSON.parse(content) as AgentFixture;
  return fixture;
}

export async function replay(
  fixture: AgentFixture,
  toolImpls: Record<string, Function>
): Promise<ReplayResult> {
  const divergences: Divergence[] = [];
  const processedCallIds = new Set<string>();

  for (const recordedCall of fixture.toolCalls) {
    processedCallIds.add(recordedCall.id);

    const implementation = toolImpls[recordedCall.toolName];

    if (!implementation) {
      divergences.push({
        type: 'extra_call',
        callId: recordedCall.id,
        toolName: recordedCall.toolName,
        message: `No implementation provided for tool: ${recordedCall.toolName}`,
      });
      continue;
    }

    try {
      const args = recordedCall.args;
      const argsArray = reconstructArgsArray(args);

      let actualOutput: unknown;
      let actualError: string | undefined;

      try {
        actualOutput = await implementation(...argsArray);
      } catch (error) {
        actualError = error instanceof Error ? error.message : String(error);
        actualOutput = null;
      }

      if (actualError && !recordedCall.error) {
        divergences.push({
          type: 'wrong_output',
          callId: recordedCall.id,
          toolName: recordedCall.toolName,
          expected: recordedCall.output,
          actual: actualError,
          message: `Unexpected error: ${actualError}`,
        });
      } else if (!actualError && recordedCall.error) {
        divergences.push({
          type: 'wrong_output',
          callId: recordedCall.id,
          toolName: recordedCall.toolName,
          expected: `Error: ${recordedCall.error}`,
          actual: actualOutput,
          message: `Expected error but got success`,
        });
      } else if (!deepEqual(actualOutput, recordedCall.output)) {
        divergences.push({
          type: 'wrong_output',
          callId: recordedCall.id,
          toolName: recordedCall.toolName,
          expected: recordedCall.output,
          actual: actualOutput,
          message: `Output mismatch for tool: ${recordedCall.toolName}`,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      divergences.push({
        type: 'wrong_output',
        callId: recordedCall.id,
        toolName: recordedCall.toolName,
        message: `Failed to replay call: ${message}`,
      });
    }
  }

  const summary = {
    totalCalls: fixture.toolCalls.length,
    passingCalls: fixture.toolCalls.length - divergences.length,
    failingCalls: divergences.length,
    passed: divergences.length === 0,
  };

  return {
    fixture,
    divergences,
    summary,
  };
}

function reconstructArgsArray(args: Record<string, unknown>): unknown[] {
  const result: unknown[] = [];
  const keys = Object.keys(args)
    .filter((key) => key.startsWith('arg'))
    .sort((a, b) => {
      const numA = parseInt(a.replace('arg', ''), 10);
      const numB = parseInt(b.replace('arg', ''), 10);
      return numA - numB;
    });

  for (const key of keys) {
    result.push(args[key]);
  }

  return result;
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }

  if (a === null || b === null || a === undefined || b === undefined) {
    return a === b;
  }

  if (typeof a !== typeof b) {
    return false;
  }

  if (typeof a !== 'object') {
    return false;
  }

  const aObj = a as Record<string, unknown>;
  const bObj = b as Record<string, unknown>;

  const aKeys = Object.keys(aObj);
  const bKeys = Object.keys(bObj);

  if (aKeys.length !== bKeys.length) {
    return false;
  }

  for (const key of aKeys) {
    if (!deepEqual(aObj[key], bObj[key])) {
      return false;
    }
  }

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i])) {
        return false;
      }
    }
  }

  return true;
}
