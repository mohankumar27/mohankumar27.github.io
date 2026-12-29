---
title: "Spring AI 101: Bridging the Gap Between Java and Generative AI"
description: "Set up a Spring Boot application and make a first call to a generative AI model."
pubDate: "2026-01-04"
mediumUrl: "https://medium.com/@mohankumarsagadevan/spring-ai-101-bridging-the-gap-between-java-and-generative-ai-f920af1473a1"
tags: ["Java","Spring Boot"]
series: "spring-ai-101"
seriesOrder: 1
---

For the last few years, the generative AI landscape has been dominated by Python. If you wanted to build an LLM-powered application, you likely reached for LangChain or LlamaIndex and dusted off your Python skills. But for enterprise developers, the reality is different: mission-critical business logic, security, and scalability often live in the Java ecosystem.

<figure>
<img src="../../images/medium/figure-dedc735ca95bd63aafec1ffe.png" alt="Spring AI connects Java and Kotlin applications to language models, image models, and vector stores." width="2752" height="1536" loading="lazy" decoding="async">
</figure>

Just as Spring Data simplified database access by abstracting away the boilerplate of JDBC, **Spring AI** applies that same philosophy to artificial intelligence. It allows you to treat AI models not as black-box anomalies, but as standard components within your Spring Boot application — injectable, portable, and testable.

In this first installment of **Spring AI 101**, we will explore the framework’s core philosophy, solve the configuration puzzle, and get a “Hello World” AI application running in minutes.

## The Philosophy: Portability and Modular Design

The core ethos of Spring AI is **portability**. Today, OpenAI’s GPT-5 might be the market leader. Tomorrow, it might be Anthropic’s Claude opus 4.5, or perhaps a privacy-compliant local model like Gemma 3 running on Ollama.

If you hardcode your application to a specific provider’s SDK, migrating becomes a refactoring nightmare. Spring AI solves this by providing a unified abstraction layer. You code against standard interfaces like `ChatModel` and `ChatClient`, and the framework handles the translation to the underlying provider’s API.

This means you can swap an OpenAI implementation for an Azure or AWS Bedrock implementation simply by changing a Maven/Gradle dependency and a few lines in `application.properties`—often without touching your Java code at all.

## The Core Challenge: Connecting Data to Models

Spring AI isn’t just about sending text to a chatbot; it addresses the fundamental challenge of enterprise AI integration: **connecting your data and APIs with AI models**.

Models are trained on public data and have a knowledge cutoff. To make them useful for business, they need access to *your* live data. Spring AI facilitates this through a rich ecosystem of components that we will explore in this series, including:

-   **Vector Stores:** For retrieving document context (RAG).
-   **Function/Tool Calling:** For allowing the AI to execute your Java methods to fetch real-time data.

## Getting Started:

## 1\. The Bill of Materials (BOM)

Spring AI uses a BOM to ensure all your AI dependencies (OpenAI, Ollama, Vector Stores, etc.) are compatible.

**Maven (**`pom.xml`**):**

```xml
<dependencyManagement>
    <dependencies>
        <dependency>
            <groupId>org.springframework.ai</groupId>
            <artifactId>spring-ai-bom</artifactId>
            <version>1.0.1</version> <!-- Check for the latest version -->
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>
```

**Gradle** (`build.gralde`)

```groovy
dependencyManagement {
 imports {
  mavenBom "org.springframework.ai:spring-ai-bom:1.0.1"
 }
}
```

## 2\. Choosing Your Starters

Spring AI embraces Spring Boot’s “starter” philosophy. To use OpenAI, for example, you simply add the specific starter dependency. This triggers auto-configuration to create the necessary beans for you.

**Maven (**`pom.xml`**):**

```xml
<dependency>
    <groupId>org.springframework.ai</groupId>
    <artifactId>spring-ai-starter-model-openai</artifactId>
</dependency>
```

**Gradle** (`build.gralde`)

```groovy
dependencies {
 implementation 'org.springframework.ai:spring-ai-starter-model-openai'
}
```

*Tip: If you prefer to run models locally to save on API costs and keep data private, you can swap this for* `*spring-ai-starter-model-ollama*`*.*

## 3\. Configuration

Instead of instantiating clients manually, you provide your API keys via configuration properties. Spring Boot’s auto-configuration detects these properties and injects a fully configured `ChatModel` into your application context.

`application.properties`**:**

```ini
spring.application.name=spring-ai-demo
spring.ai.openai.api-key=${OPENAI_API_KEY}
spring.ai.openai.chat.options.model=gpt-5
```

## Your First AI Interaction: The `ChatClient`

At the center of your developer experience is the `ChatClient`. It offers a fluent API for communicating with AI models, designed to feel idiomatic to Java developers—similar to `WebClient` or `RestClient`.

Here is a simple controller that exposes an endpoint to chat with the AI:

```java
@RestController
public class ChatController {
private final ChatClient chatClient;
    // Spring AI auto-configures the ChatClient.Builder
    public ChatController(ChatClient.Builder chatClientBuilder) {
        this.chatClient = chatClientBuilder.build();
    }
    @GetMapping("/ai/simple")
    public String generate(@RequestParam(value = "message", defaultValue = "Tell me a joke") String message) {
        return this.chatClient.prompt()
                .user(message)
                .call()
                .content();
    }
}
```

## What is happening here?

1.  **Injection:** We inject `ChatClient.Builder`. Spring AI has already configured this builder with the default settings (like the OpenAI API key and model options) derived from your properties file.
2.  **Fluent API:** We start a `prompt()`, set the `user()` message, execute the `call()`, and retrieve the string `content()`.
3.  **Abstraction:** Notice there is no mention of “OpenAI” in the Java code. If you changed your dependencies and properties to use Anthropic Claude, this code would still work perfectly.

## Conclusion

Spring AI bridges the gap between the stability of the JVM and the innovation of Generative AI. By standardizing interactions across models, it allows you to focus on building value rather than wrestling with HTTP clients and JSON parsing.

In the [next](../spring-ai-hello-world/) post, **“Hello World with ChatClient,”** we will dive deeper into the `ChatClient` API, exploring how to effectively use System and User messages, manage PromptTemplates, and configure parameters like "Temperature" to control creativity.
