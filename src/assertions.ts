import { ReplayResult, AssertionError } from "./types";

/**
 * Deep equality comparison utility
 */
function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;

  if (a == null || b == null) return a === b;

  if (typeof a !== "object" || typeof b !== "object") {
    return a === b;
  }

  const keysA = Object.keys(a as object);
  const keysB = Object.keys(b as object);

  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    if (!keysB.includes(key)) return false;
    if (!deepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])) return false;
  }

  return true;
}

/**
 * Format a value for error messages
 */
function formatValue(value: unknown): string {
  if (typeof value === "string") {
    return `"${value}"`;
  }
  if (value === undefined) {
    return "undefined";
  }
  if (value === null) {
    return "null";
  }
  return JSON.stringify(value, null, 2);
}

/**
 * Fluent assertion builder for ReplayResult
 */
class AssertionBuilder {
  private result: ReplayResult;
  private currentToolIndex: number | null = null;
  private expectedToolName: string | null = null;
  private expectedArgs: unknown = null;
  private expectedReturnValue: unknown = null;
  private expectedCallCount: number | null = null;
  private beforeToolName: string | null = null;

  constructor(result: ReplayResult) {
    if (!result) {
      throw new AssertionError("ReplayResult cannot be null or undefined");
    }
    if (!Array.isArray(result.fixture?.toolCalls)) {
      throw new AssertionError("ReplayResult.fixture.toolCalls must be an array");
    }
    this.result = result;
  }

  /**
   * Assert that a tool with the given name was called
   */
  toCallTool(name: string): AssertionBuilder {
    if (!name || typeof name !== "string") {
      throw new AssertionError("Tool name must be a non-empty string");
    }

    this.expectedToolName = name;
    this.currentToolIndex = this.result.fixture.toolCalls.findIndex(
      (call) => call.toolName === name
    );

    if (this.currentToolIndex === -1) {
      const toolNames = this.result.fixture.toolCalls.map((c) => c.toolName);
      throw new AssertionError(
        `Expected tool "${name}" to be called, but it was not.\nTools called: ${toolNames.length > 0 ? toolNames.join(", ") : "none"}`
      );
    }

    return this;
  }

  /**
   * Assert that the current tool was called before another tool
   */
  before(otherToolName: string): AssertionBuilder {
    if (!otherToolName || typeof otherToolName !== "string") {
      throw new AssertionError("Tool name must be a non-empty string");
    }

    if (this.currentToolIndex === null || this.expectedToolName === null) {
      throw new AssertionError(
        "Must call toCallTool() before calling before()"
      );
    }

    const otherToolIndex = this.result.fixture.toolCalls.findIndex(
      (call) => call.toolName === otherToolName
    );

    if (otherToolIndex === -1) {
      throw new AssertionError(
        `Expected tool "${otherToolName}" to be called, but it was not`
      );
    }

    if (this.currentToolIndex >= otherToolIndex) {
      throw new AssertionError(
        `Expected tool "${this.expectedToolName}" to be called before "${otherToolName}", but the order was reversed. "${this.expectedToolName}" was at position ${this.currentToolIndex}, "${otherToolName}" was at position ${otherToolIndex}`
      );
    }

    this.beforeToolName = otherToolName;
    return this;
  }

  /**
   * Assert that the tool was called with the given arguments
   */
  withArgs(expectedArgs: unknown): AssertionBuilder {
    if (this.currentToolIndex === null) {
      throw new AssertionError(
        "Must call toCallTool() before calling withArgs()"
      );
    }

    const actualCall = this.result.fixture.toolCalls[this.currentToolIndex];
    this.expectedArgs = expectedArgs;

    if (!deepEqual(actualCall.args, expectedArgs)) {
      throw new AssertionError(
        `Expected tool "${actualCall.toolName}" to be called with args:\n${formatValue(expectedArgs)}\n\nBut it was called with:\n${formatValue(actualCall.args)}`
      );
    }

    return this;
  }

  /**
   * Assert that the tool was called exactly N times
   */
  times(count: number): AssertionBuilder {
    if (!Number.isInteger(count) || count < 1) {
      throw new AssertionError("Call count must be a positive integer");
    }

    if (this.expectedToolName === null) {
      throw new AssertionError(
        "Must call toCallTool() before calling times()"
      );
    }

    const actualCount = this.result.fixture.toolCalls.filter(
      (call) => call.toolName === this.expectedToolName
    ).length;

    this.expectedCallCount = count;

    if (actualCount !== count) {
      throw new AssertionError(
        `Expected tool "${this.expectedToolName}" to be called ${count} time${count !== 1 ? "s" : ""}, but it was called ${actualCount} time${actualCount !== 1 ? "s" : ""}`
      );
    }

    return this;
  }

  /**
   * Assert that the tool returned the given value
   */
  toReturnValue(expectedValue: unknown): AssertionBuilder {
    if (this.currentToolIndex === null) {
      throw new AssertionError(
        "Must call toCallTool() before calling toReturnValue()"
      );
    }

    const actualCall = this.result.fixture.toolCalls[this.currentToolIndex];
    this.expectedReturnValue = expectedValue;

    if (!deepEqual(actualCall.output, expectedValue)) {
      throw new AssertionError(
        `Expected tool "${actualCall.toolName}" to return:\n${formatValue(expectedValue)}\n\nBut it returned:\n${formatValue(actualCall.output)}`
      );
    }

    return this;
  }

  /**
   * Verify all assertions and throw if any fail
   */
  verify(): void {
    // Assertions are evaluated eagerly during chaining
    // This method is here for explicit verification if needed
    // All previous assertions have already been checked
  }
}

/**
 * Create a new assertion builder for a ReplayResult
 */
export function expect(run: ReplayResult): AssertionBuilder {
  return new AssertionBuilder(run);
}
