---
title: "Langchain4j 101: Managing Chat Memory and State"
description: "Give a Java chatbot conversation history using bounded chat memory."
pubDate: "2026-01-25"
mediumUrl: "https://medium.com/@mohankumarsagadevan/langchain4j-101-managing-chat-memory-and-state-79cee021110b"
tags: ["Java","Chat memory"]
series: "langchain4j-101"
seriesOrder: 3
---

In our previous post, we understood the declarative approach of creating chat model with Langchain4j.But If you tried to have a follow-up conversation with your AI, you likely noticed a glaring problem: **it has no memory.**

If you tell the AI your name, and then ask “What is my name?” in the next request, it will likely apologize and say it doesn’t know. This is because Large Language Models (LLMs) are **stateless**. Every request is a blank slate; the model does not retain information from one interaction to the next.

To fix this, we need **Chat Memory**. In this post, we will implement stateful conversations in a Spring Boot application using LangChain4j’s declarative `@AiService`.

## The Concept: Sliding Windows

Since the LLM can’t remember, *we* must remember for it. We store the conversation history (User and AI messages) and send the *entire* history back to the LLM with every new prompt.

However, we can’t send infinite history because:

1.  **Context Windows are limited:** Models have a limit on how much text they can process at once.
2.  **Cost:** You pay per token. Sending a novel’s worth of history for every “Hello” is expensive.

LangChain4j solves this with eviction policies, typically a **Sliding Window**, keeping only the most relevant recent messages.

## Step 1: The Spring Boot Configuration

In a Spring Boot environment, LangChain4j makes memory management seamless. We don’t need to manually build lists of messages. Instead, we define a `ChatMemoryProvider` bean.

When you use `@AiService`, LangChain4j looks for this provider to automatically create and manage memory for your agents.

`ChatMemoryConfig.java`

```java
import dev.langchain4j.memory.chat.ChatMemoryProvider;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ChatMemoryConfig {
    @Bean
    public ChatMemoryProvider chatMemoryProvider() {
        // This provider creates a new InMemory storage to store the ChatMemory for every conversation/user.
        // We use a MessageWindow to keep the last 10 messages.
        return memoryId -> MessageWindowChatMemory
                .builder()
                .id(memoryId)
                .maxMessages(10)
                .build();
    }
}
```

*Note:* `*MessageWindowChatMemory*` *evicts the oldest messages once the limit is reached, but it is smart enough to always preserve the System Message (instructions), so your bot doesn't forget its personality.*

## Step 2: The Stateful `@AiService`

Now, let’s create our AI Assistant. We use the same `@AiService` annotation as before, but this time we introduce the `@MemoryId` annotation.

In a web application, you have multiple users. You don’t want User A’s conversation leaking into User B’s session. The `@MemoryId` tells LangChain4j which memory store to retrieve for the current request.

`Assistant.java`

```java
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.spring.AiService;
import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.UserMessage;

@AiService
public interface Assistant {
    @SystemMessage("You are a helpful customer support agent. Be concise.")
    String chat(@MemoryId String userId, @UserMessage String userMessage);
}
```

## Step 3: Running the Conversation

Let’s see this in action within a simple REST Controller. We will pass a `userId` (or session ID) to maintain separate conversations.

`ChatController.java`

```java
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/chat")
public class ChatController {
    private final Assistant assistant;
    public ChatController(Assistant assistant) {
        this.assistant = assistant;
    }
    @PostMapping("/{userId}")
    public String chat(@PathVariable String userId, @RequestBody String message) {
        // LangChain4j automatically retrieves the memory for this specific userId
        // adds the new message, sends the full context to the LLM,
        // and adds the LLM's response back to memory.
        return assistant.chat(userId, message);
    }
}
```

## Advanced: Message Window vs. Token Window

In the example above, we used `MessageWindowChatMemory`. However, messages vary in length. A window of "10 messages" could be 50 words or 5,000 words.

If you are using paid models (like OpenAI) or have strict context limits, you might prefer `TokenWindowChatMemory`. This keeps the last *N* *tokens* (roughly parts of words), ensuring you never accidentally exceed the model's hard limits.

```java
import dev.langchain4j.memory.chat.TokenWindowChatMemory;
import dev.langchain4j.model.openai.OpenAiTokenizer;

// Inside your @Configuration
return memoryId -> TokenWindowChatMemory.builder()
        .maxTokens(1000, new OpenAiTokenizer("gpt-4o"))
        .build();
```

## Storage

By default, `MessageWindowChatMemory` `TokenWindowChatMemory` and stores chats in **RAM**. If you restart your Java app, the memory is lost.

To fix this, you need a `ChatMemoryStore`.

### 1\. Implement the interface:

```java
@Component
public class PersistentStore implements ChatMemoryStore {

    @Override
    public List<ChatMessage> getMessages(Object memoryId) {
        // TODO: Load JSON from Database/Redis by memoryId
    }

    @Override
    public void updateMessages(Object memoryId, List<ChatMessage> messages) {
        // TODO: Save List<ChatMessage> as JSON to Database/Redis
    }

    @Override
    public void deleteMessages(Object memoryId) {
        // TODO: Delete JSON from Database/Redis by memoryId
    }
}
```

### 2\. Connect storage to chatMemory

```java
@Bean
public ChatMemoryProvider chatMemoryProvider(PersistentStore store) {
    return memoryId -> MessageWindowChatMemory.builder()
            .id(memoryId)
            .maxMessages(20)
            .chatMemoryStore(store) // <--- Connect the DB here
            .build();
}
```

## Summary

By adding a `ChatMemoryProvider` and using `@MemoryId`, we have transformed a stateless LLM into a stateful conversational partner.

-   `ChatMemory` acts as the short-term memory.
-   `@MemoryId` ensures thread-safety and user isolation.
-   **Eviction Policies** prevent us from crashing the context window.

We also explored persistent storage of chats via `ChatMemoryStore`

**Next Up:** Now that your chatbot can remember the past, it’s time to give it the power to act on the present. In the next post, we’ll dive into [**Tool Calling**](../langchain4j-function-calling/), transforming your AI from a passive conversationalist into an active agent that can fetch real-time data.
