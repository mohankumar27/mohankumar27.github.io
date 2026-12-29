---
title: "Langchain4j 101: The Magic of @AiService: Declarative AI in Java"
description: "Define Java interfaces for model calls, dynamic prompts, and structured outputs."
pubDate: "2026-01-25"
mediumUrl: "https://medium.com/@mohankumarsagadevan/the-magic-of-aiservice-declarative-ai-in-java-f4d12c344b8f"
tags: ["Java","Spring Boot"]
series: "langchain4j-101"
seriesOrder: 2
---

In our [previous](../langchain4j-hello-world/) post, we built a simple chatbot using the low-level `ChatModel` API. While the low-level API is powerful, it forces us to write a lot of “glue code.” We have to manually concatenate Strings for prompts, manage system and user messages, and — worst of all — parse the AI’s response text back into Java objects.

Enter **AI Services**.

This is LangChain4j’s “killer feature” for Java developers. It allows you to interact with LLMs using **interfaces** and **annotations**, effectively turning the AI into just another method call in your service layer,.

## The Declarative Paradigm

If you have used Spring Data JPA, Retrofit, or Feign, you are familiar with the **Proxy Pattern**. You define an interface, and the framework provides the implementation at runtime.

LangChain4j does the same for AI. You define *what* you want the AI to do (via an interface), and LangChain4j handles the *how* (prompt engineering, model calls, JSON parsing, and error handling),.

## Step 1: The Basic Assistant

Let’s recreate our “Pirate Assistant” from our last blog post, but this time using an AI Service.

1.  Add necessary dependencies

**Maven (**`pom.xml`**):**

```xml
<dependencies>
    <dependency>
        <groupId>dev.langchain4j</groupId>
        <artifactId>langchain4j-spring-boot-starter</artifactId>
    </dependency>
</dependencies>
```

**Gradle (**`build.gradle`**):**

```bash
dependencies {
 implementation "dev.langchain4j:langchain4j-spring-boot-starter"
}
```

**2\. Define the Interface** We create a Java interface and annotate it with `@AiService`. We can also use `@SystemMessage` to define the AI's persona or instructions,.

```java
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.spring.AiService; // or generic annotation if not using Spring

@AiService
public interface PirateAssistant {
    @SystemMessage("You are a friendly pirate. End every sentence with 'Arrr'.")
    String chat(String userMessage);
}
```

**3\. Create the Instance** In a standard Java application, we use the `AiServices` builder to wire it up,.

```java
@RestController
public class ChatController {

    private final PirateAssistant pirateAssistant;

    public ChatController(PirateAssistant pirateAssistant) {
        this.pirateAssistant = pirateAssistant;
    }

    @GetMapping("/simple")
    public String helloWorld(@RequestParam String query) {
        // Look how clean this is now!
        return pirateAssistant.chat(query);
    }
}
```

## Step 2: Dynamic Prompts with `@UserMessage`

Hardcoding prompts is rarely useful. Usually, we need to inject user data into the prompt. We can use the `@UserMessage` annotation with Mustache-style syntax `{{variable}}` to template our requests, similar to `PromptTemplates`discussed in our previous blog post.

```java
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import dev.langchain4j.service.spring.AiService;

@AiService
public interface EmailDrafter {
    @UserMessage("Write a polite email to {{name}} regarding {{topic}}.")
    String draftEmail(@V("name") String name, @V("topic") String topic);
}
```

When you call `draftEmail("Alice", "the project deadline")`, LangChain4j constructs the prompt: *"Write a polite email to Alice regarding the project deadline,"* sends it to the LLM, and returns the generated email string.

## Step 3: Structured Outputs (The Real Magic)

The biggest friction point in AI development is **parsing**. LLMs output text (Strings), but Java developers want Objects (POJOs).

In the past, you had to ask the LLM to “reply in JSON,” then use Jackson/Gson to parse that string, and pray the LLM didn’t add extra text like “Here is your JSON:”.

`@AiService` handles this automatically. If you change the return type of your interface method from `String` to a Java class (like a `Record`), LangChain4j will:

1.  Instruct the LLM to output specific JSON matching your schema.
2.  Parse the returned JSON into your Java object.
3.  Handle errors if the format is wrong,,.

**Example: extracting data from unstructured text**

Let’s say we want to extract customer details from a messy email.

**1\. Define the Record**

```java
public record Customer(String firstName, String lastName, Sentiment sentiment) {
    public enum Sentiment { HAPPY, ANGRY, NEUTRAL }
}
```

**2\. Define the Service**

```java
@AiService
public interface CustomerExtractor {
    @UserMessage("Extract information from this text: {{text}}")
    Customer extract(@V("text") String text);
}
```

**3\. Run it**

```java
@Autowired
private CustomerExtractor extractor

String text = "I am extremely frustrated! My name is John Doe and my order is late.";
Customer customer = extractor.extract(text);
System.out.println(customer.firstName()); // John
System.out.println(customer.lastName());  // Doe
System.out.println(customer.sentiment()); // ANGRY
```

This effectively turns the LLM into a flexible, fuzzy-logic parser for your application.

## Conclusion

The `AiService` API shifts AI development from **imperative** (managing strings and calls) to **declarative** (defining intent).

-   **Interfaces** define the interaction.
-   **Annotations** (`@SystemMessage`, `@UserMessage`) manage the prompts.
-   **Return Types** drive the structured data extraction.

**Next Up:** You might notice that if you try to have a back-and-forth conversation, the model forgets everything you just said. In the next post, we will tackle **Chat Memory** and how to manage context in stateful conversations
