export interface ToolCall {
  id: string;
  toolName: string;
  args: Record<string, unknown>;
  output: unknown;
  timestamp: number;
  duration: number;
  error?: string;
}

export interface LLMCall {
  id: string;
  prompt: string;
  response: string;
  timestamp: number;
}

export type DivergenceType = 'wrong_args' | 'wrong_output' | 'missing_call' | 'extra_call';

export interface Divergence {
  type: DivergenceType;
  callId: string;
  toolName: string;
  expected?: unknown;
  actual?: unknown;
  message: string;
}

export interface AgentFixtureMetadata {
  timestamp: number;
  version: string;
}

export interface AgentFixture {
  toolCalls: ToolCall[];
  llmCalls: LLMCall[];
  metadata: AgentFixtureMetadata;
}

export interface ReplayResult {
  fixture: AgentFixture;
  divergences: Divergence[];
  summary: {
    totalCalls: number;
    passingCalls: number;
    failingCalls: number;
    passed: boolean;
  };
}

export interface RunContext {
  recordedCalls: Map<string, ToolCall | LLMCall>;
}

export class AssertionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssertionError';
  }
}
