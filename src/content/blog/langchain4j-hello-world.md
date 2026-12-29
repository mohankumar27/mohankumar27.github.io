---
title: "Langchain4j 101: Hello World with ChatClient — Mastering API and Prompts"
description: "Make your first LangChain4j model call and learn how to structure prompts."
pubDate: "2026-01-24"
mediumUrl: "https://medium.com/@mohankumarsagadevan/langchain4j-101-hello-world-with-chatclient-mastering-api-acae956a1f8b"
tags: ["Java","Spring Boot"]
series: "langchain4j-101"
seriesOrder: 1
---

For years, the artificial intelligence landscape has been dominated by Python. While Python libraries like LangChain streamlined AI development, Java developers — the backbone of enterprise systems — were often left watching from the sidelines or forced to write complex “sidecar” architectures to access generative capabilities.

<figure>
<img src="../../images/medium/figure-e8058dba55040b599b5422fc.png" alt="LangChain4j connects Java and Kotlin application code to language models, image generation models, and vector stores." width="1376" height="768" loading="lazy" decoding="async">
</figure>

Enter [**LangChain4j**](https://docs.langchain4j.dev/).

LangChain4j is not just a port of the Python library; it is a Java-native framework designed to simplify the integration of Large Language Models (LLMs) into the JVM ecosystem. In this first post of our *LangChain4j 101* series, we will explore the framework’s core philosophy — the **Unified API** — and build your first AI-powered “Hello World” application. We will also look into different **ChatModel APIs** that LangChain4j offers.

## The Problem: API Fragmentation

The current AI landscape is fragmented. OpenAI, Google Gemini, Anthropic, and Ollama all have unique, incompatible APIs. To switch from GPT-4 to Llama3, a developer typically has to rewrite their integration code, learn a new SDK, and handle different response formats. This creates significant vendor lock-in and technical debt.

## The Solution: The Unified Model API

LangChain4j solves this by abstracting model interactions into a set of standard interfaces. The most important one for beginners is `ChatModel`.

This interface acts as a consistent facade. Whether you are calling a cloud-based model like GPT-4 or a local model running on your laptop via Ollama, your application code remains exactly the same; only the configuration changes. This design aligns with standard Java idioms, utilizing strong typing and standardized builders.

## Tutorial: Your First AI “Hello World”

Let’s build a minimal Java application that connects to an LLM.

### 1\. Dependencies

First, add the LangChain4j Bill of Materials (BOM) and the specific model implementation to your project. We will use OpenAI for this example, but the concepts apply universally.

**Maven (**`pom.xml`**):**

```xml
<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>dev.langchain4j</groupId>
            <artifactId>langchain4j-bom</artifactId>
            <version>1.10.0</version> <!-- Check for latest version -->
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>

<dependencies>
    <dependency>
        <groupId>dev.langchain4j</groupId>
        <artifactId>langchain4j</artifactId>
    </dependency>
    <dependency>
        <groupId>dev.langchain4j</groupId>
        <artifactId>langchain4j-open-ai-spring-boot-starter</artifactId>
    </dependency>
</dependencies>
```

**Gradle (**`build.gradle`**):**

```groovy
dependencyManagement {
 imports {
  mavenBom "dev.langchain4j:langchain4j-bom:1.10.0"
 }
}

dependencies {
 implementation "dev.langchain4j:langchain4j"
 implementation "dev.langchain4j:langchain4j-open-ai-spring-boot-starter"
}
```

*Tip: If you prefer to run models locally to save on API costs and keep data private, you can swap this for* `*langchain4j-ollama-spring-boot-starter*`*.*

## 3\. Configuration

Instead of instantiating clients manually, you provide your API keys via configuration properties. Spring Boot’s auto-configuration detects these properties and injects a fully configured `ChatModel` into your application context.

`application.properties`**:**

```ini
spring.application.name=langchain4j-101

langchain4j.open-ai.chat-model.api-key={OPEN_AI_KEY}
langchain4j.open-ai.chat-model.model-name=gpt-5
```

## Your First AI Interaction: The `ChatModel`

At the center of your developer experience is the `ChatModel`. It offers a fluent API for communicating with AI models, designed to feel idiomatic to Java developers—similar to `WebClient` or `RestClient`.

Here is a simple controller that exposes an endpoint to chat with the AI:

```java
@RestController
@RequestMapping("/chat")
public class SimpleChatController {

    private final ChatModel chatModel;

    public SimpleChatController(ChatModel chatModel) {
        this.chatModel = chatModel;
    }

    @GetMapping("/simple")
    public String helloWorld(@RequestParam String query) {
        return chatModel.chat(query);
    }
}
```

## What is happening here?

1.  **Injection:** We inject `ChatModel`. LangChain4j has already configured this builder with the default settings (like the OpenAI API key and model options) derived from your properties file.
2.  **Fluent API:** We start a `chat()`, and set the user query.
3.  **Abstraction:** Notice there is no mention of “OpenAI” in the Java code. If you changed your dependencies and properties to use Anthropic Claude, this code would still work perfectly.

## User vs. System Messages

In the example above, we passed a simple string to `model.chat()`. Under the hood, LangChain4j wraps this string in a `UserMessage`.

One of the most powerful concepts in prompt engineering is the distinction between **System** and **User** messages.

-   **System Messages:** These guide the AI’s behavior, style, and limitations. They set the “persona”.
-   **User Messages:** These are the specific inputs or questions from the end-user.

If you were building a customer support bot for a travel agency, you wouldn’t want to repeat “You are a helpful travel assistant…” in every single request. Spring AI solves this with **Default System Texts**.

LangChain4J uses `ChatRequest` to build User and System messages.

```java
@GetMapping("system-chat")
public String systemChat(@RequestParam String query) {
    // 1. Create the request with multiple messages
    ChatRequest request = ChatRequest.builder()
            .messages(
                    SystemMessage.from("You are a helpful assistant who speaks like a Pirate."),
                    UserMessage.from(query)
            )
            .build();

    // 2. Call the new .chat() method
    ChatResponse response = chatModel.chat(request);

    // 3. Extract the text
    return response.aiMessage().text();
}
```

## Controlling Creativity: `ChatRequestParameters`

Sometimes you want a factual answer (e.g., “What is the capital of France?”), and other times you want a creative story. This is controlled by the **Temperature** setting.

-   **Low Temperature (e.g., 0.3):** Focused, deterministic, and conservative.
-   **High Temperature (e.g., 0.8):** Creative, random, and diverse.

Langchain4j allows you to set these options globally (in `application.properties`)

```ini
langchain4j.open-ai.chat-model.temperature=0.7
```

or per request using `ChatRequestParameters`

```java
@GetMapping("/creative-chat")
public String creativeChat(@RequestParam String query) {
    // 1. Create parameters
    ChatRequestParameters params = ChatRequestParameters.builder()
            .temperature(0.7)
            .build();

    // 2. Build the request with messages AND parameters
    ChatRequest request = ChatRequest.builder()
            .messages(UserMessage.from(query))
            .parameters(params)
            .build();

    // 3. Execute
    ChatResponse response = chatModel.chat(request);
    return response.aiMessage().text();
}
```

## Dynamic Prompts: Using Templates

Hardcoding strings is a bad practice in software development, and it’s a bad practice in AI engineering. We need prompts that are dynamic.

Langchain4j supports **PromptTemplates** natively. Instead of concatenating strings (which is prone to injection attacks and formatting errors), we use placeholders (like `{{variable}}`) and replace them at runtime.

Here is how you pass variables to a user message:

```java
@GetMapping("/prompt-chat")
public String promptChat(@RequestParam String city) {
    // 1. Create the prompt template
    PromptTemplate template = PromptTemplate.from("I am visiting {{city}}. What are the top 3 destination places?");
    Prompt prompt = template.apply(Map.of("city", city));

    // 2. Create the request with the prompt
    ChatRequest request = ChatRequest.builder()
            .messages(
                    SystemMessage.from("You are a helpful Travel Assistant"),
                    UserMessage.from(prompt.text())
            )
            .build();

    // 3. Execute
    ChatResponse response = chatModel.chat(request);

    // 4. Extract the text
    return response.aiMessage().text();
}
```

Under the hood, LangChain4j uses a `PromptTemplate` engine to perform this substitution safely before sending the request to the model

## Synchronous vs. Streaming

So far, we have used `.chat()` which blocks the thread until the AI generates the full response. For long responses, this can leave the user staring at a loading spinner for seconds.

To improve the user experience, we can use **Streaming**. This delivers the response chunk-by-chunk as it is generated, similar to how ChatGPT types out answers in real-time.

Streaming in LangChain4j requires a different interface (`StreamingChatModel`) and a different configuration block than the standard blocking chat.

`application.properties`**:**

```ini
# --- Streaming Model ---
langchain4j.open-ai.streaming-chat-model.api-key=${OPEN_AI_KEY}
langchain4j.open-ai.streaming-chat-model.model-name=gpt-5
```

```java
private final StreamingChatModel streamingChatModel;

public SimpleChatController(StreamingChatModel streamingChatModel) {
    this.streamingChatModel = streamingChatModel;
}

@GetMapping(value = "/stream")
public void manualStream(@RequestParam String query) {

    streamingChatModel.chat(query, new StreamingChatResponseHandler() {
        @Override
        public void onPartialResponse(String partialResponse) {
            // This prints tokens one by one as they arrive
            System.out.print(partialResponse);
        }

        @Override
        public void onCompleteResponse(ChatResponse completeResponse) {
            System.out.println("\nDone!");
        }

        @Override
        public void onError(Throwable error) {
            error.printStackTrace();
        }
    });
}
```

## Summary

You have now successfully:

1.  Understood the value of the **Unified Model API**.
2.  Instantiated a `ChatModel`.
3.  Generated text using a simple “Hello World” prompt.

We have also moved beyond simple text generation. By using `ChatModel` to define personas (SystemMessages, UserMessages), `PromptTemplate` to handle dynamic inputs, and `ChatRequestParameters` to control behavior, we are now building robust AI interactions.

**Next Up:** You might notice that if you try to have a back-and-forth conversation, the model forgets everything you just said. In the next post, we will look into **AiService** annotation offered by Langchain4j which is a declarative way of interacting with LLMs.
