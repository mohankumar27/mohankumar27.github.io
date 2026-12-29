---
title: "Spring AI 101: Empowering AI with Tools — The @Tool Annotation and Function Calling"
description: "Expose Spring Boot methods as tools that a model can call."
pubDate: "2026-01-10"
mediumUrl: "https://medium.com/@mohankumarsagadevan/spring-ai-101-empowering-ai-with-tools-the-tool-annotation-and-function-calling-aa4f9fe64d50"
tags: ["Java","AI agents"]
series: "spring-ai-101"
seriesOrder: 4
---

In our previous installment, **“**[**Beyond Plain Text,**](../spring-ai-structured-output/)**”** we taught our AI to speak JSON, allowing it to return structured data like Java Records. But even with structured output, the AI remains isolated — a “brain in a box” cut off from the real world. It doesn’t know the current time, it can’t check your database stock levels, and it certainly can’t book a flight.

To build true AI assistants, we need to give the model “hands.” We do this through **Tool Calling** (formerly known as Function Calling).

In this post, we will explore the new `@Tool` **annotation** introduced in recent Spring AI milestones. We will move away from the verbose `FunctionCallback` configuration and embrace a declarative, "Spring-native" approach to letting AI execute your Java code.

## The Problem: The Frozen Knowledge Base

Large Language Models (LLMs) are frozen in time. If you ask GPT-4o “What is the price of Apple stock right now?”, it will likely hallucinate or tell you it doesn’t have real-time access.

Tool Calling bridges this gap. It allows the model to:

1.  **Recognize** that it needs external data to answer a prompt.
2.  **Request** the execution of a specific client-side function (Tool).
3.  **Pause** generation while your Spring application executes that Java method.
4.  **Incorporate** the method’s return value into its final response.

Crucially, **the AI never executes code directly**. It simply requests that *you* execute it, maintaining security and control on the server side.

## The Old Way vs. The New Way

If you have looked at older Spring AI tutorials, you likely saw `FunctionCallback.builder()`, manual schema definitions, and verbose bean registration.

As of **Spring AI 1.0.0-M6** and the **1.1** releases, the framework has shifted to a cleaner `ToolCallback` **API**. The recommended approach is now the declarative `@Tool` **annotation**, which drastically reduces boilerplate and aligns with Spring's dependency injection philosophy.

## Implementation: Defining Tools Declaratively

Let’s build a simple **Bookstore Assistant**. We want the AI to check our inventory database before recommending a book.

## 1\. Define the Service

We start with a standard Spring `@Service`. We annotate the methods we want to expose to the AI with `@Tool`.

```java
import org.springframework.ai.tool.annotation.Tool;
import org.springframework.ai.tool.annotation.ToolParam;
import org.springframework.stereotype.Service;

@Service
public class BookService {
    // Simulating a database lookup
    @Tool(description = "Get the number of copies available for a specific book title")
    public int getBookInventory(@ToolParam(description = "The exact title of the book") String title) {
        System.out.println("AI requested inventory for: " + title);
        if ("Spring AI in Action".equalsIgnoreCase(title)) {
            return 5;
        }
        return 0;
    }
    @Tool(description = "Reserve a book for a customer")
    public String reserveBook(String title, String customerName) {
        return "Reserved " + title + " for " + customerName;
    }
}
```

**Key Annotations:**

-   `@Tool`: Marks the method as accessible to the AI. The `description` is **paramount**; it is the specific instruction the LLM uses to decide *when* to call this method.
-   `@ToolParam`: Describes individual arguments. If a parameter is nullable, the AI treats it as optional; otherwise, it is required.

## 2\. Registering Tools with `ChatClient`

You don’t need to manually wrap these methods in callbacks anymore. You simply inject your service bean and pass it to the `ChatClient`.

```java
@RestController
public class BookstoreController {
      private final ChatClient chatClient;
      private final BookService bookService;
      public BookstoreController(ChatClient.Builder builder, BookService bookService) {
          this.chatClient = builder.build();
          this.bookService = bookService;
      }
      @GetMapping("/book/chat")
      public String chat(@RequestParam String message) {
          return chatClient.prompt()
                  .user(message)
                  .tools(bookService) // Register the bean containing @Tool methods
                  .call()
                  .content();
      }
}
```

When you pass `bookService` to `.tools()`, Spring AI automatically scans the bean, finds the `@Tool` annotations, generates the JSON schema for the method signatures, and provides them to the LLM.

## 3\. Seeing it in Action

If you send the prompt: **“Do you have ‘Spring AI in Action’ in stock? If so, reserve a copy for Ram.”**

Here is what happens under the hood:

1.  **First Pass:** The LLM analyzes the prompt and sees it matches the descriptions of your tools.
2.  **Tool Request:** It pauses and tells Spring AI: *“Call* `*getBookInventory*` *with title='Spring AI in Action'"*.
3.  **Execution:** Spring AI calls your Java method. Your console prints: `AI requested inventory for: Spring AI in Action`. The method returns `5`.
4.  **Second Pass:** The LLM receives `5`. It sees the logic condition ("If so...") is met.
5.  **Tool Request:** It tells Spring AI: *“Call* `*reserveBook*` *with title='Spring AI in Action', customerName='Alice'"*.
6.  **Final Response:** The LLM wraps it all up into natural language: *“Good news! We have 5 copies. I have reserved one for Alice.”*

## Advanced Configuration

## Return Direct

Sometimes, you don’t want the LLM to summarize the tool’s output; you just want the raw result sent back to the user (e.g., searching for a document). You can enable this via the annotation:

```java
@Tool(description = "Search documentation", returnDirect = true)
public String searchDocs(String query) { ... }
```

If the model calls this tool, the execution cycle stops immediately after the Java method returns, and that return value is sent to the client.

## Explicit Tool Names

By default, the tool name is the method name. You can override this if you need to be specific or avoid collisions:

```java
@Tool(name = "check_stock_level", description = "...")
public int getInventory(...) { ... }
```

## Migration Note: Goodbye `FunctionCallback`

If you are migrating from an older version of Spring AI (pre-1.0.0-M6), note that `FunctionCallback` has been deprecated in favor of `ToolCallback`. The new API aligns "Functions" (a programming term) with "Tools" (an industry-standard AI term).

While you can still define tools programmatically using `MethodToolCallback`, the declarative `@Tool` annotation is the preferred path for most Spring Boot applications due to its simplicity and readability.

## Conclusion

By using the `@Tool` annotation, we have transformed our application from a passive text generator into an **Agent** capable of performing business logic. We have effectively connected the probabilistic world of LLMs with the deterministic world of our Java service layer.

In the next post of **Spring AI 101**, we will tackle **“**[**The MCP Client API**](../spring-ai-model-context-protocol/)**,”** where we will dive into the **Model Context Protocol (MCP)** and demonstrate how to integrate MCP clients in Spring AI connecting to a broader ecosystem of standardized tools
