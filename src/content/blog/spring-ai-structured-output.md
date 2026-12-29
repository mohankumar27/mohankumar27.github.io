---
title: "Spring AI 101: Beyond Plain Text — Structured Output Mapping to Java Records"
description: "Map model responses into typed Java records."
pubDate: "2026-01-09"
mediumUrl: "https://medium.com/@mohankumarsagadevan/spring-ai-101-beyond-plain-text-structured-output-mapping-to-java-records-ef26e9f08150"
tags: ["Java","Structured output"]
series: "spring-ai-101"
seriesOrder: 3
---

In our previous post, **“**[**Hello World with ChatClient**](../spring-ai-hello-world/)**,”** we mastered the art of sending prompts and receiving text responses. While getting a string back like “The capital of France is Paris” is great for a chatbot UI, it is terrible for application integration.

If you want to save that data to a database, pass it to a frontend via REST, or use it in business logic, you don’t want to parse unstructured text with Regex. You want strongly typed Java objects.

Spring AI solves this with **Structured Output Converters**. It turns the LLM into a data generation machine that fits perfectly into your Java architecture.

## The Problem: LLMs Speak English, Java Speaks Objects

By default, Large Language Models (LLMs) return strings. If you ask for a list of books, the LLM might format it as a numbered list, a markdown table, or a comma-separated line depending on its “mood” (or temperature).

To make AI useful in software engineering, we need it to speak JSON that maps strictly to our Java classes. Spring AI automates this entire negotiation process.

## The Solution: `BeanOutputConverter`

The [`BeanOutputConverter`](https://docs.spring.io/spring-ai/reference/structured-output/converters.html#_available_converters) is the heavy lifter here. It performs three critical tasks behind the scenes:

1.  **Schema Generation:** It analyzes your Java class (POJO or Record) and generates a JSON schema.
2.  **Prompt Augmentation:** It injects strict instructions into your prompt, telling the AI to output JSON adhering to that specific schema.
3.  **Deserialization:** It parses the raw text response back into your Java object.

## Implementation: The Fluent `.entity()` API

The easiest way to use structured output is via the `ChatClient` fluent API. You define your data structure, and Spring AI handles the rest.

## 1\. Define Your Data Structure

Java **Records** are perfect for this. They are concise, immutable, and carry data structure clearly.

Let’s say we want to generate a cooking recipe:

```java
import java.util.List;
public record Recipe(
    String title,
    List<String> ingredients,
    List<String> instructions,
    int prepTimeMinutes
) {}
```

## 2\. Request the Entity

Instead of calling `.content()` to get a String, we call `.entity()` and pass our class.

```java
@RestController
public class RecipeController {
    private final ChatClient chatClient;

    public RecipeController(ChatClient.Builder builder) {
        this.chatClient = builder.build();
    }

    @GetMapping("/recipe")
    public Recipe generateRecipe(@RequestParam String ingredients) {
        return this.chatClient.prompt()
            .user(u -> u.text("Create a recipe using these ingredients: {ingredients}")
                        .param("ingredients", ingredients))
            .call()
            .entity(Recipe.class); // <--- The Magic Happens Here
    }
}
```

When you hit this endpoint, you won’t get a markdown string. You will get a JSON object that strictly matches your `Recipe` record structure.

## Handling Collections

What if you want a *list* of objects? Spring AI supports Java Generics via [`ParameterizedTypeReference`](https://docs.spring.io/spring-ai/reference/structured-output/converters.html#_generic_types).

```java
@GetMapping("/top-recipes")
public List<Recipe> getTopRecipes() {
    return this.chatClient.prompt()
        .user("Generate 3 unique pasta recipes.")
        .call()
        .entity(new ParameterizedTypeReference<List<Recipe>>() {});
}
```

This tells the AI to return a JSON Array of objects, which Spring AI automatically maps to a `List<Recipe>`.

## Guiding the AI: Metadata Annotations

Sometimes the AI needs help understanding what a field *means*. Field names like `title` are obvious, but what if you have a field like `score`? Is it 0-10 or 0-100?

You can guide the LLM using Jackson annotations directly on your Java Record. Spring AI includes these descriptions in the generated schema sent to the model.

```java
import com.fasterxml.jackson.annotation.JsonPropertyDescription;
public record MovieRecommendation(
    @JsonPropertyDescription("The full title of the movie")
    String title,
    @JsonPropertyDescription("A sentiment score between 0.0 (hate) and 1.0 (love)")
    double sentimentScore,
    @JsonPropertyDescription("The primary genre, e.g., Sci-Fi, Drama")
    String genre
) {}
```

By adding `@JsonPropertyDescription`, you significantly reduce "hallucinations" regarding data format and intent.

## The Future: Native Structured Output

Historically, Spring AI worked by “stuffing” the JSON schema into the prompt text as a system instruction (this can be verified by logging request sent to LLM using *SimpleLoggerAdvisor*). While effective, it consumed context tokens and wasn’t 100% reliable with less capable models.

However, modern models like **GPT-4o** and **Claude 3.5 Sonnet** now support [**Native Structured Output**](https://developers.openai.com/api/docs/guides/structured-outputs). They allow you to send the schema solely as a configuration parameter (not part of the text prompt), and the model *guarantees* the output matches that schema.

Spring AI supports this via `AdvisorParams`:

```java
Recipe recipe = chatClient.prompt()
    .advisors(AdvisorParams.ENABLE_NATIVE_STRUCTURED_OUTPUT) // Enable Native Mode
    .user("Generate a lasagna recipe.")
    .call()
    .entity(Recipe.class);
```

This approach is cleaner, faster, and more reliable because the model’s underlying engine enforces the JSON structure rather than just “trying its best” based on text instructions.

## Conclusion

We have successfully bridged the gap between the probabilistic world of AI and the deterministic world of Java type safety.

-   We used **Java Records** to define our data contract.
-   We used `ChatClient.entity()` to automatically convert AI responses.
-   We used **Annotations** to document our fields for the AI.

Now that we can generate structured data, we are ready to expand our horizons. In the next post, **“**[**Empowering AI with Tools**](../spring-ai-function-calling/)**”** we will stop limiting ourselves to text generation and see how to use LLM to take action (e.g., booking a flight or querying an API).
