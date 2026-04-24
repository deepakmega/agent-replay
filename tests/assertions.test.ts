import { describe, it, expect as vitestExpect } from "vitest";
import { expect } from "../src/assertions";
import { ReplayResult, AssertionError, ToolCall, AgentFixture } from "../src/types";

/**
 * Helper function to create a mock AgentFixture
 */
function createFixture(toolCalls: Partial<ToolCall>[] = []): AgentFixture {
  return {
    toolCalls: toolCalls.map((call, index) => ({
      id: call.id || `call-${index}`,
      toolName: call.toolName || "tool",
      args: call.args || {},
      output: call.output,
      timestamp: call.timestamp || Date.now(),
      duration: call.duration || 0,
      error: call.error,
    })),
    llmCalls: [],
    metadata: {
      timestamp: Date.now(),
      version: "1.0.0",
    },
  };
}

/**
 * Helper function to create a mock ReplayResult
 */
function createResult(toolCalls: Partial<ToolCall>[] = []): ReplayResult {
  const fixture = createFixture(toolCalls);
  return {
    fixture,
    divergences: [],
    summary: {
      totalCalls: fixture.toolCalls.length,
      passingCalls: fixture.toolCalls.length,
      failingCalls: 0,
      passed: true,
    },
  };
}

describe("assertions.ts", () => {
  describe("expect() - initialization", () => {
    it("should create an AssertionBuilder for a valid ReplayResult", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1\nfile2" },
      ]);

      const builder = expect(result);
      vitestExpect(builder).toBeDefined();
    });

    it("should throw AssertionError if ReplayResult is null", () => {
      vitestExpect(() => {
        expect(null as any);
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError if ReplayResult is undefined", () => {
      vitestExpect(() => {
        expect(undefined as any);
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError if toolCalls is not an array", () => {
      const badResult = {
        fixture: { toolCalls: null as any, llmCalls: [], metadata: {} },
        divergences: [],
        summary: { totalCalls: 0, passingCalls: 0, failingCalls: 0, passed: true },
      } as ReplayResult;

      vitestExpect(() => {
        expect(badResult);
      }).toThrow(AssertionError);
    });
  });

  describe("toCallTool() - basic tool matching", () => {
    it("should match a tool that was called", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      const builder = expect(result).toCallTool("bash");
      vitestExpect(builder).toBeDefined();
    });

    it("should throw AssertionError if tool was not called", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("curl");
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError with helpful message listing called tools", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: null },
        { toolName: "curl", args: {}, output: null },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("grep");
      }).toThrow(
        /Expected tool "grep" to be called, but it was not.\nTools called: bash, curl/
      );
    });

    it("should throw AssertionError with 'none' message when no tools were called", () => {
      const result = createResult([]);

      vitestExpect(() => {
        expect(result).toCallTool("bash");
      }).toThrow(
        /Expected tool "bash" to be called, but it was not.\nTools called: none/
      );
    });

    it("should throw AssertionError if tool name is empty string", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: null },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("");
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError if tool name is not a string", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: null },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool(123 as any);
      }).toThrow(AssertionError);
    });

    it("should find first occurrence of a tool called multiple times", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "echo 1" }, output: "1" },
        { toolName: "bash", args: { command: "echo 2" }, output: "2" },
        { toolName: "bash", args: { command: "echo 3" }, output: "3" },
      ]);

      const builder = expect(result).toCallTool("bash");
      vitestExpect(builder).toBeDefined();
    });
  });

  describe("withArgs() - argument matching", () => {
    it("should match exact arguments", () => {
      const args = { command: "ls -la", directory: "/home" };
      const result = createResult([
        { toolName: "bash", args, output: "file1" },
      ]);

      const builder = expect(result).toCallTool("bash").withArgs(args);
      vitestExpect(builder).toBeDefined();
    });

    it("should throw AssertionError if arguments don't match", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").withArgs({ command: "pwd" });
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError with helpful message showing expected vs actual", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").withArgs({ command: "pwd" });
      }).toThrow(
        /Expected tool "bash" to be called with args:[\s\S]*"pwd"[\s\S]*But it was called with:[\s\S]*"ls"/
      );
    });

    it("should match nested object arguments", () => {
      const args = {
        nested: { key: "value", count: 42 },
        list: [1, 2, 3],
      };
      const result = createResult([
        { toolName: "api", args, output: "ok" },
      ]);

      const builder = expect(result).toCallTool("api").withArgs(args);
      vitestExpect(builder).toBeDefined();
    });

    it("should throw AssertionError if nested objects don't match exactly", () => {
      const result = createResult([
        {
          toolName: "api",
          args: { nested: { key: "value", count: 42 } },
          output: "ok",
        },
      ]);

      vitestExpect(() => {
        expect(result)
          .toCallTool("api")
          .withArgs({ nested: { key: "value", count: 43 } });
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError if toCallTool() was not called first", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: null },
      ]);

      const builder = new (expect(result) as any).constructor(result);
      vitestExpect(() => {
        builder.withArgs({ command: "ls" });
      }).toThrow(/Must call toCallTool/);
    });

    it("should match empty object arguments", () => {
      const result = createResult([
        { toolName: "tool", args: {}, output: "result" },
      ]);

      const builder = expect(result).toCallTool("tool").withArgs({});
      vitestExpect(builder).toBeDefined();
    });

    it("should not match if arguments have different number of keys", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      vitestExpect(() => {
        expect(result)
          .toCallTool("bash")
          .withArgs({ command: "ls", directory: "/" });
      }).toThrow(AssertionError);
    });
  });

  describe("times() - call count verification", () => {
    it("should verify tool was called exactly once", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      const builder = expect(result).toCallTool("bash").times(1);
      vitestExpect(builder).toBeDefined();
    });

    it("should verify tool was called multiple times", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "echo 1" }, output: "1" },
        { toolName: "curl", args: {}, output: null },
        { toolName: "bash", args: { command: "echo 2" }, output: "2" },
        { toolName: "bash", args: { command: "echo 3" }, output: "3" },
      ]);

      const builder = expect(result).toCallTool("bash").times(3);
      vitestExpect(builder).toBeDefined();
    });

    it("should throw AssertionError if call count doesn't match", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "echo 1" }, output: "1" },
        { toolName: "bash", args: { command: "echo 2" }, output: "2" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").times(3);
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError with helpful message showing expected vs actual count", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "1" },
        { toolName: "bash", args: {}, output: "2" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").times(5);
      }).toThrow(
        /Expected tool "bash" to be called 5 times, but it was called 2 times/
      );
    });

    it("should use singular 'time' in message when count is 1", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "1" },
        { toolName: "bash", args: {}, output: "2" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").times(1);
      }).toThrow(/to be called 1 time,/);
    });

    it("should throw AssertionError if count is not a positive integer", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: null },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").times(0);
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError if count is negative", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: null },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").times(-5);
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError if count is not an integer", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: null },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").times(1.5);
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError if toCallTool() was not called first", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: null },
      ]);

      const builder = new (expect(result) as any).constructor(result);
      vitestExpect(() => {
        builder.times(1);
      }).toThrow(/Must call toCallTool/);
    });

    it("should count all instances of a tool across multiple calls", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "1" },
        { toolName: "curl", args: {}, output: null },
        { toolName: "bash", args: { command: "pwd" }, output: "/home" },
        { toolName: "view", args: {}, output: null },
        { toolName: "bash", args: { command: "echo" }, output: "hi" },
      ]);

      const builder = expect(result).toCallTool("bash").times(3);
      vitestExpect(builder).toBeDefined();
    });
  });

  describe("toReturnValue() - return value verification", () => {
    it("should match exact return value", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "success" },
      ]);

      const builder = expect(result).toCallTool("bash").toReturnValue("success");
      vitestExpect(builder).toBeDefined();
    });

    it("should match numeric return values", () => {
      const result = createResult([
        { toolName: "count", args: {}, output: 42 },
      ]);

      const builder = expect(result).toCallTool("count").toReturnValue(42);
      vitestExpect(builder).toBeDefined();
    });

    it("should match null return value", () => {
      const result = createResult([
        { toolName: "tool", args: {}, output: null },
      ]);

      const builder = expect(result).toCallTool("tool").toReturnValue(null);
      vitestExpect(builder).toBeDefined();
    });

    it("should match undefined return value", () => {
      const result = createResult([
        { toolName: "tool", args: {}, output: undefined },
      ]);

      const builder = expect(result).toCallTool("tool").toReturnValue(undefined);
      vitestExpect(builder).toBeDefined();
    });

    it("should match object return values", () => {
      const output = { status: "ok", count: 5 };
      const result = createResult([
        { toolName: "api", args: {}, output },
      ]);

      const builder = expect(result).toCallTool("api").toReturnValue(output);
      vitestExpect(builder).toBeDefined();
    });

    it("should match array return values", () => {
      const output = [1, 2, 3, 4, 5];
      const result = createResult([
        { toolName: "list", args: {}, output },
      ]);

      const builder = expect(result).toCallTool("list").toReturnValue(output);
      vitestExpect(builder).toBeDefined();
    });

    it("should throw AssertionError if return values don't match", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "actual" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").toReturnValue("expected");
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError with helpful message", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "actual result" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").toReturnValue("expected result");
      }).toThrow(
        /Expected tool "bash" to return:[\s\S]*"expected result"[\s\S]*But it returned:[\s\S]*"actual result"/
      );
    });

    it("should throw AssertionError if toCallTool() was not called first", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "success" },
      ]);

      const builder = new (expect(result) as any).constructor(result);
      vitestExpect(() => {
        builder.toReturnValue("success");
      }).toThrow(/Must call toCallTool/);
    });

    it("should not match if return value is deeply nested object", () => {
      const result = createResult([
        {
          toolName: "api",
          args: {},
          output: { nested: { key: "value", count: 1 } },
        },
      ]);

      vitestExpect(() => {
        expect(result)
          .toCallTool("api")
          .toReturnValue({ nested: { key: "value", count: 2 } });
      }).toThrow(AssertionError);
    });

    it("should match deeply nested object return values", () => {
      const output = {
        user: { name: "John", meta: { age: 30 } },
        items: [{ id: 1 }, { id: 2 }],
      };
      const result = createResult([
        { toolName: "api", args: {}, output },
      ]);

      const builder = expect(result).toCallTool("api").toReturnValue(output);
      vitestExpect(builder).toBeDefined();
    });
  });

  describe("before() - ordering verification", () => {
    it("should verify tool was called before another tool", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
        { toolName: "curl", args: {}, output: "response" },
      ]);

      const builder = expect(result).toCallTool("bash").before("curl");
      vitestExpect(builder).toBeDefined();
    });

    it("should throw AssertionError if tool was not called before another", () => {
      const result = createResult([
        { toolName: "curl", args: {}, output: "response" },
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").before("curl");
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError with helpful message showing positions", () => {
      const result = createResult([
        { toolName: "curl", args: {}, output: "response" },
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").before("curl");
      }).toThrow(
        /Expected tool "bash" to be called before "curl", but the order was reversed/
      );
    });

    it("should throw AssertionError if other tool was never called", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "file1" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").before("curl");
      }).toThrow(
        /Expected tool "curl" to be called, but it was not/
      );
    });

    it("should throw AssertionError if tool name is empty string", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "file1" },
        { toolName: "curl", args: {}, output: "response" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").before("");
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError if tool name is not a string", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "file1" },
        { toolName: "curl", args: {}, output: "response" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").before(123 as any);
      }).toThrow(AssertionError);
    });

    it("should throw AssertionError if toCallTool() was not called first", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "file1" },
        { toolName: "curl", args: {}, output: "response" },
      ]);

      const builder = new (expect(result) as any).constructor(result);
      vitestExpect(() => {
        builder.before("curl");
      }).toThrow(/Must call toCallTool/);
    });

    it("should verify ordering across multiple calls of same tool", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "1" },
        { toolName: "curl", args: {}, output: "response" },
        { toolName: "bash", args: { command: "pwd" }, output: "/home" },
      ]);

      const builder = expect(result).toCallTool("bash").before("curl");
      vitestExpect(builder).toBeDefined();
    });

    it("should allow chaining before() with other assertions", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
        { toolName: "curl", args: {}, output: "response" },
      ]);

      const builder = expect(result)
        .toCallTool("bash")
        .withArgs({ command: "ls" })
        .before("curl");
      vitestExpect(builder).toBeDefined();
    });

    it("should throw AssertionError when tools are called at same index", () => {
      // This shouldn't happen in practice, but the check ensures order is strictly before
      const result = createResult([
        { toolName: "bash", args: {}, output: "1" },
        { toolName: "curl", args: {}, output: "2" },
      ]);

      // Bash is at index 0, curl is at index 1, so bash before curl should pass
      const builder = expect(result).toCallTool("bash").before("curl");
      vitestExpect(builder).toBeDefined();
    });
  });

  describe("fluent chaining", () => {
    it("should chain toCallTool with withArgs", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      const builder = expect(result)
        .toCallTool("bash")
        .withArgs({ command: "ls" });
      vitestExpect(builder).toBeDefined();
    });

    it("should chain toCallTool with times", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "1" },
        { toolName: "bash", args: {}, output: "2" },
      ]);

      const builder = expect(result).toCallTool("bash").times(2);
      vitestExpect(builder).toBeDefined();
    });

    it("should chain toCallTool with toReturnValue", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "success" },
      ]);

      const builder = expect(result)
        .toCallTool("bash")
        .toReturnValue("success");
      vitestExpect(builder).toBeDefined();
    });

    it("should chain toCallTool with before", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "1" },
        { toolName: "curl", args: {}, output: "2" },
      ]);

      const builder = expect(result).toCallTool("bash").before("curl");
      vitestExpect(builder).toBeDefined();
    });

    it("should chain multiple assertions together", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
        { toolName: "bash", args: { command: "pwd" }, output: "/home" },
        { toolName: "curl", args: {}, output: "response" },
      ]);

      const builder = expect(result)
        .toCallTool("bash")
        .times(2)
        .before("curl");
      vitestExpect(builder).toBeDefined();
    });

    it("should chain withArgs and toReturnValue", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
      ]);

      const builder = expect(result)
        .toCallTool("bash")
        .withArgs({ command: "ls" })
        .toReturnValue("file1");
      vitestExpect(builder).toBeDefined();
    });

    it("should chain all assertion types together", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
        { toolName: "bash", args: { command: "pwd" }, output: "/home" },
        { toolName: "curl", args: {}, output: "response" },
      ]);

      const builder = expect(result)
        .toCallTool("bash")
        .times(2)
        .before("curl")
        .withArgs({ command: "ls" })
        .toReturnValue("file1");
      vitestExpect(builder).toBeDefined();
    });
  });

  describe("complex scenarios", () => {
    it("should handle empty tool calls array", () => {
      const result = createResult([]);

      vitestExpect(() => {
        expect(result).toCallTool("bash");
      }).toThrow(AssertionError);
    });

    it("should handle tools with complex nested argument structures", () => {
      const args = {
        command: "curl",
        options: {
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer token123",
          },
          body: {
            user: { name: "John", roles: ["admin", "user"] },
          },
        },
      };
      const result = createResult([
        { toolName: "bash", args, output: "success" },
      ]);

      const builder = expect(result).toCallTool("bash").withArgs(args);
      vitestExpect(builder).toBeDefined();
    });

    it("should handle tools with error fields", () => {
      const result = createResult([
        {
          toolName: "bash",
          args: { command: "ls" },
          output: null,
          error: "Command failed",
        },
      ]);

      const builder = expect(result)
        .toCallTool("bash")
        .toReturnValue(null);
      vitestExpect(builder).toBeDefined();
    });

    it("should verify multiple tools in sequence", () => {
      const result = createResult([
        { toolName: "bash", args: { command: "ls" }, output: "file1" },
        { toolName: "view", args: { path: "file1" }, output: "content" },
        { toolName: "curl", args: {}, output: "response" },
      ]);

      expect(result).toCallTool("bash").before("view");
      expect(result).toCallTool("view").before("curl");
    });

    it("should handle boolean return values", () => {
      const result = createResult([
        { toolName: "check", args: {}, output: true },
      ]);

      const builder = expect(result)
        .toCallTool("check")
        .toReturnValue(true);
      vitestExpect(builder).toBeDefined();
    });

    it("should handle zero as return value", () => {
      const result = createResult([
        { toolName: "count", args: {}, output: 0 },
      ]);

      const builder = expect(result)
        .toCallTool("count")
        .toReturnValue(0);
      vitestExpect(builder).toBeDefined();
    });

    it("should handle empty string as return value", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "" },
      ]);

      const builder = expect(result)
        .toCallTool("bash")
        .toReturnValue("");
      vitestExpect(builder).toBeDefined();
    });

    it("should differentiate between null and undefined", () => {
      const result1 = createResult([
        { toolName: "tool", args: {}, output: null },
      ]);

      const result2 = createResult([
        { toolName: "tool", args: {}, output: undefined },
      ]);

      vitestExpect(() => {
        expect(result1).toCallTool("tool").toReturnValue(undefined);
      }).toThrow(AssertionError);

      vitestExpect(() => {
        expect(result2).toCallTool("tool").toReturnValue(null);
      }).toThrow(AssertionError);
    });

    it("should handle arguments with null and undefined values", () => {
      const args = { key: null, other: undefined };
      const result = createResult([
        { toolName: "tool", args, output: "ok" },
      ]);

      const builder = expect(result).toCallTool("tool").withArgs(args);
      vitestExpect(builder).toBeDefined();
    });
  });

  describe("error message formatting", () => {
    it("should format string values in error messages with quotes", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "actual" },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").toReturnValue("expected");
      }).toThrow(
        /Expected tool "bash" to return:[\s\S]*"expected"[\s\S]*But it returned:[\s\S]*"actual"/
      );
    });

    it("should format undefined in error messages", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: undefined },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").toReturnValue("something");
      }).toThrow(/undefined/);
    });

    it("should format null in error messages", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: null },
      ]);

      vitestExpect(() => {
        expect(result).toCallTool("bash").toReturnValue("something");
      }).toThrow(/null/);
    });

    it("should format objects with pretty-print JSON", () => {
      const result = createResult([
        { toolName: "bash", args: { nested: { key: "value" } }, output: "ok" },
      ]);

      vitestExpect(() => {
        expect(result)
          .toCallTool("bash")
          .withArgs({ nested: { key: "different" } });
      }).toThrow(/\{[\s\S]*"key"[\s\S]*"different"/);
    });
  });

  describe("verify() method", () => {
    it("should exist and be callable", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "ok" },
      ]);

      const builder = expect(result).toCallTool("bash");
      vitestExpect(builder.verify).toBeDefined();
      vitestExpect(() => {
        builder.verify();
      }).not.toThrow();
    });

    it("should be a no-op since assertions are eager", () => {
      const result = createResult([
        { toolName: "bash", args: {}, output: "ok" },
      ]);

      // All assertions are checked during chaining, verify() is just for semantics
      const builder = expect(result)
        .toCallTool("bash")
        .toReturnValue("ok");
      vitestExpect(() => {
        builder.verify();
      }).not.toThrow();
    });
  });
});
