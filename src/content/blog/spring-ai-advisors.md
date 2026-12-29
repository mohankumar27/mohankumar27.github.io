---
title: "Spring AI 101: The Advisors API — Interceptors, Logging, SafeGuard and Chat Memory"
description: "Use advisors to add logging, safeguards, and conversation memory around model calls."
pubDate: "2026-01-18"
mediumUrl: "https://medium.com/@mohankumarsagadevan/spring-ai-101-the-advisors-api-interceptors-logging-safeguard-and-chat-memory-c5315d3500c5"
tags: ["Java","Chat memory"]
series: "spring-ai-101"
seriesOrder: 6
---

In our last post, “[**Unlocking the Model Context Protocol**](../spring-ai-model-context-protocol/)”, we provided our application access to external tools using MCP protocol. In this post, we look into **Advisors API** which is a flexible mechanism designed to intercept, modify, and enhance interactions between your Spring application and AI models. It allows developers to encapsulate recurring Generative AI patterns and transform data sent to or from Large Language Models (LLMs) while maintaining portability across different providers.

<figure>
<img src="../../images/medium/figure-211cd697b7051ae6e0a7caca.png" alt="A prompt passes through each Advisor before reaching the chat model. The response passes back through the Advisors in reverse order." width="1792" height="576" loading="lazy" decoding="async">
</figure>

## How Advisors Work: The Interceptor Stack

Advisors operate using a **chain-of-responsibility** pattern, functioning much like a stack during execution.

-   **Request Phase:** The first advisor in the chain is the first to process the outgoing request.
-   **Execution Order:** The sequence is determined by the `getOrder()` method; advisors with lower values execute first.
-   **Response Phase:** After the AI model generates a response, the chain works in reverse, meaning the first advisor in the chain is the last to process the incoming response.

## Essential Built-in Advisors

Spring AI provides several built-in advisors to handle common enterprise AI requirements.

### 1\. Logging with SimpleLoggerAdvisor

For debugging and monitoring, the `SimpleLoggerAdvisor` logs the `ChatClientRequest` before the call and the `ChatClientResponse` after the call. This is essential for observing exactly what instructions are being sent to the LLM.

### 2\. Chat Memory Advisors

Because AI models are **stateless**, they do not remember previous interactions. Chat Memory advisors solve this by retrieving conversation history and incorporating it into the current prompt.

-   **MessageChatMemoryAdvisor:** Maintains conversation structure by adding history as a collection of messages.
-   **PromptChatMemoryAdvisor:** Incorporates the retrieved memory directly into the system text of the prompt.

### 3\. RAG with QuestionAnswerAdvisor

This advisor enables **Retrieval Augmented Generation (RAG)** by querying a vector store for documents related to the user’s input and injecting that context into the prompt.

### 4\. **Built-in Content Safety: SafeGuardAdvisor**

The **SafeGuardAdvisor** is a specialized built-in component designed to prevent the model from generating harmful, inappropriate, or out-of-scope content. It acts as a set of “guardrails” for enterprise applications where maintaining a specific professional tone or safety standard is mandatory

## Implementation Example

You can register advisors at build time using the `ChatClient.Builder` to ensure every request automatically benefits from logging and memory and safe topics.

```java
@RestController
@RequestMapping("/advisor")
public class AdvisorsChatController {

    private final ChatClient chatClient;
    private final ChatClient safeChatClient;

    public AdvisorsChatController(ChatClient.Builder chatClientBuilder) {
        ChatMemory chatMemory = MessageWindowChatMemory.builder()
                .chatMemoryRepository(new InMemoryChatMemoryRepository())
                .build();
        MessageChatMemoryAdvisor messageChatMemoryAdvisor = MessageChatMemoryAdvisor.builder(chatMemory
        ).build(); // Adds conversational memory

        this.chatClient = chatClientBuilder.clone()
                .defaultAdvisors(new SimpleLoggerAdvisor(), // Adds logging to every call
                        messageChatMemoryAdvisor)
                .build();

        this.safeChatClient = chatClientBuilder.clone()
                .defaultAdvisors(new SimpleLoggerAdvisor(), // Adds logging to every call
                        SafeGuardAdvisor.builder()
                                .sensitiveWords(List.of("drugs", "medicine"))
                                .build() // Avoids replying to sensitive topics
                )
                .build();

    }

    @GetMapping("/chat")
    public String chat() {
        return chatClient.prompt()
                .advisors(advisor -> advisor.param(ChatMemory.CONVERSATION_ID, "user-123"))
                .user("My name is John")
                .call()
                .content();
    }

    @GetMapping("/chat2")
    public String chat2() {
        return chatClient.prompt()
                .advisors(advisor -> advisor.param(ChatMemory.CONVERSATION_ID, "user-123"))
                .user("What is my name?")
                .call()
                .content(); // Outputs "John"
    }

    @GetMapping("/safeChat")
    public String safeChat(@RequestParam String topic) {
        return safeChatClient.prompt()
                .user("Find the latest news about " + topic + " and summarize it.")
                .call()
                .content();
    }
}
```

## **Creating a Custom Advisor: The Re-Reading (Re2) Example**

If you need logic not covered by built-in tools, you can implement a custom advisor by using the `CallAdvisor` interface. A classic example is the **Re-Reading (Re2)** technique, which improves an LLM's reasoning by repeating the user's question back to it.

To create this, you implement the `adviseCall` method to augment the input prompt before it reaches the model.

**Custom Advisor Implementation:**

```java
public class ReReadingAdvisor implements CallAdvisor {

    private static final String RE2_TEMPLATE = """
        {input_query}
        Read the question again: {input_query}
        """;

    @Override
    public String getName() {
        return "ReReadingAdvisor";
    }

    @Override
    public int getOrder() {
        return 0; // High priority in the chain
    }

    @Override
    public ChatClientResponse adviseCall(ChatClientRequest request, CallAdvisorChain chain) {
        // 1. Pre-process: Augment the user message
        String originalText = request.prompt().getUserMessage().getText();
        String augmentedText = RE2_TEMPLATE.replace("{input_query}", originalText);
        
        ChatClientRequest augmentedRequest = request.mutate()
                .prompt(request.prompt().augmentUserMessage(augmentedText))
                .build();

        // 2. Call the next entity in the chain
        ChatClientResponse response = chain.nextCall(augmentedRequest);

        // 3. Post-process: Return the response (can be modified if needed)
        return response;
    }
}
```

**Best Practices for Custom Advisors**

• **Order Matters:** Set your advisor order close to `Ordered.HIGHEST_PRECEDENCE` if you want it to process the request first, or `Ordered.LOWEST_PRECEDENCE` to have it process the response first.

• **State Sharing:** Use the `advise-context` to share state across different advisors in the same chain.

• **Keep it Modular:** Each advisor should focus on a single specific task, such as logging, security, or data transformation, to ensure maximum reusability

## Advanced Iterative Workflows: Recursive Advisors

Starting with version **1.1.0-M4**, Spring AI introduced [**Recursive Advisors**](https://spring.io/blog/2025/11/04/spring-ai-recursive-advisors). Unlike standard advisors that make a single pass, recursive advisors can loop through the downstream chain multiple times. This is used for advanced agentic patterns such as:

-   **Tool Calling Loops:** Executing multiple tools in sequence where one output informs the next.
-   **Output Validation:** Automatically retrying a prompt if the LLM’s structured output fails a schema validation check.
-   **LLM-as-a-Judge:** Using a secondary model to evaluate and refine a response before it reaches the end user.

## Conclusion

The Advisors API transforms the `ChatClient` from a simple API caller into a sophisticated orchestration engine. By decoupling features like logging, memory, and context injection from your business logic, you can build modular, maintainable AI agents.

In the next post, **“**[**Demystifying RAG,**](../spring-ai-demystifying-rag/)**”** we will look closer at how the `QuestionAnswerAdvisor` interacts with **Embeddings and Vector Store** to bring your enterprise data to life.
