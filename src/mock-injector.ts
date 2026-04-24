import { AgentFixture, ToolCall, AssertionError } from "./types";

/**
 * Mock tool function type
 */
type MockToolFunction = (...args: any[]) => unknown;

/**
 * Mock injector for replaying tool calls
 */
class MockInjector {
  private fixture: AgentFixture;
  private callCounters: Map<string, number> = new Map();
  private mockedTools: Map<string, MockToolFunction> = new Map();

  constructor(fixture: AgentFixture) {
    if (!fixture) {
      throw new AssertionError("AgentFixture cannot be null or undefined");
    }
    if (!Array.isArray(fixture.toolCalls)) {
      throw new AssertionError("AgentFixture.toolCalls must be an array");
    }

    this.fixture = fixture;
    this.initializeCallCounters();
    this.createMockedTools();
  }

  /**
   * Initialize call counters for each unique tool name
   */
  private initializeCallCounters(): void {
    const uniqueTools = new Set<string>();
    for (const call of this.fixture.toolCalls) {
      if (!call.toolName || typeof call.toolName !== "string") {
        throw new AssertionError(
          "Each tool call must have a non-empty string toolName"
        );
      }
      uniqueTools.add(call.toolName);
    }

    for (const toolName of uniqueTools) {
      this.callCounters.set(toolName, 0);
    }
  }

  /**
   * Create mocked tool functions
   */
  private createMockedTools(): void {
    const uniqueTools = new Set<string>();
    for (const call of this.fixture.toolCalls) {
      uniqueTools.add(call.toolName);
    }

    for (const toolName of uniqueTools) {
      this.mockedTools.set(toolName, this.createToolFunction(toolName));
    }
  }

  /**
   * Create a mocked tool function for the given tool name
   */
  private createToolFunction(toolName: string): MockToolFunction {
    return (...args: any[]): unknown => {
      const currentCount = this.callCounters.get(toolName) || 0;

      // Find all calls for this tool in order
      const toolCalls = this.fixture.toolCalls.filter(
        (call) => call.toolName === toolName
      );

      if (currentCount >= toolCalls.length) {
        throw new AssertionError(
          `Tool "${toolName}" was called more times than recorded. Expected at most ${toolCalls.length} calls, but got call #${currentCount + 1}`
        );
      }

      const recordedCall = toolCalls[currentCount];
      this.callCounters.set(toolName, currentCount + 1);

      return recordedCall.output;
    };
  }

  /**
   * Get a mocked tool function by name
   */
  getMockedTool(name: string): MockToolFunction {
    if (!name || typeof name !== "string") {
      throw new AssertionError("Tool name must be a non-empty string");
    }

    const tool = this.mockedTools.get(name);
    if (!tool) {
      throw new AssertionError(
        `No tool named "${name}" found in fixture. Available tools: ${Array.from(this.mockedTools.keys()).join(", ") || "none"}`
      );
    }

    return tool;
  }

  /**
   * Get all mocked tools as a Record
   */
  allMockedTools(): Record<string, MockToolFunction> {
    const tools: Record<string, MockToolFunction> = {};
    for (const [name, tool] of this.mockedTools) {
      tools[name] = tool;
    }
    return tools;
  }

  /**
   * Reset all call counters to replay again
   */
  reset(): void {
    this.callCounters.clear();
    this.initializeCallCounters();
  }
}

/**
 * Create a mock injector for the given fixture
 */
export function createMockInjector(fixture: AgentFixture): MockInjector {
  return new MockInjector(fixture);
}
