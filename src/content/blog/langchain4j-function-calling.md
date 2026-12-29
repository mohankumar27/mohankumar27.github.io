---
title: "Langchain4j 101:Giving Your AI Hands: Function Calling with @Tool"
description: "Let a chat model call Java methods using LangChain4j’s tool annotation."
pubDate: "2026-01-26"
mediumUrl: "https://medium.com/@mohankumarsagadevan/langchain4j-101-giving-your-ai-hands-function-calling-with-tool-ce3598695231"
tags: ["Java","AI agents"]
series: "langchain4j-101"
seriesOrder: 4
---

In our [previous](../langchain4j-chat-memory/) posts, we built a chatbot that can converse naturally and gave it a “memory” so it remembers your name. We even taught it to read your documents using RAG.

However, up until now, our AI has been a “brain in a jar.” It can *talk* about things, but it cannot *do* anything. It cannot check the current weather, query a live database, or book a meeting on your calendar. If you ask it *“What is 432 multiplied by 19.5?”* or *“What is the stock price of Apple right now?”*, it will either hallucinate a convincing lie or politely refuse.

In this post, we will give your AI “hands” using **Tools** (also known as Function Calling). We will use LangChain4j’s declarative annotations to let the LLM execute Java code.

## The Concept: How LLMs “Run” Code

It is important to understand that the LLM does not execute your Java code directly. It doesn’t have access to your JVM.

Instead, the process works like this:

1.  **Describe:** You provide the LLM with a list of available tools (e.g., `add(a, b)`), including descriptions of what they do.
2.  **Reason:** When you ask a question, the LLM decides if it needs a tool. If it does, it pauses and returns a structured request (e.g., “Please run `add` with `a=5` and `b=10`").
3.  **Execute:** LangChain4j intercepts this request, runs your Java method, and captures the return value.
4.  **Answer:** LangChain4j feeds the result back to the LLM, which generates the final natural language response.

LangChain4j automates this entire “execution loop” for you, so it feels like magic.

## Step 1: Defining the Tools

Let’s build a simple calculator. While LLMs are bad at math, they are excellent at determining *which* math operation to perform.

In a Spring Boot application, a tool is simply a bean method annotated with `@Tool`.

`CalculatorTool.java`

```java
import dev.langchain4j.agent.tool.Tool;

public class CalculatorTool {
    @Tool("Calculates the sum of two numbers")
    public double add(double a, double b) {
        System.out.println("Called add(" + a + ", " + b + ")");
        return a + b;
    }
    @Tool("Calculates the square root of a number")
    public double squareRoot(double number) {
        System.out.println("Called squareRoot(" + number + ")");
        return Math.sqrt(number);
    }
}
```

**Crucial Detail:** The String inside `@Tool("...")` is not just a comment for humans; it is the instruction for the LLM. The model reads this description to understand *when* and *why* to call this method. Be precise!

## Step 2: Registering Tools with `@AiService`

**If using Spring Boot (Auto-Configuration):** LangChain4j is smart. If your `@AiService` and your `@Tool` class are both Spring beans, it effectively wires them up automatically (depending on your specific starter version/config). However, explicit wiring is often safer for clarity.

`MathAssistant.java (Manual Building)`

```java
import dev.langchain4j.service.SystemMessage;

public interface MathAssistant {
    @SystemMessage("You are a strict math tutor. Only answer with numbers.")
    String chat(String userMessage);
}

// Usage
MathAssistant agent = AiServices.builder(MathAssistant.class)
    .chatLanguageModel(model) // Your configured OpenAiChatModel
    .tools(new CalculatorTool()) // <--- Register the tool instance here!
    .build();
```

## Step 3: Seeing it in Action

Let’s create a simple controller to test our agent.

`MathController.java`

```java
@RestController
@RequestMapping("/math")
public class MathController {
    private final MathAssistant mathAssistant;
    public MathController(MathAssistant mathAssistant) {
        this.mathAssistant = mathAssistant;
    }
    @GetMapping
    public String solve(@RequestParam String problem) {
        // We simply pass the natural language string to the AI
        return mathAssistant.chat(problem);
    }
}
```

**The Test:** If you make a request: `GET /math?problem=What is the square root of 48 plus 2?`

**What happens in the logs:**

1.  The LLM analyzes the text. It sees “square root” and “plus”.
2.  It realizes it needs to do `48 + 2` first.
3.  **Log:** `Called add(48.0, 2.0)` -> Returns `50.0`.
4.  The LLM receives `50.0`. It now knows it needs the square root of 50.
5.  **Log:** `Called squareRoot(50.0)` -> Returns `7.071...`.
6.  **Final Output:** “The square root of 48 plus 2 is approximately 7.07.”.

## Advanced: Dynamic Tools with `P` (Parameter) Annotations

Sometimes the parameter names in your Java code (`arg0`, `arg1`) aren't descriptive enough for the LLM to understand what to pass. You can use the `@P` annotation to give hints.

```java
import dev.langchain4j.agent.tool.P;

public class WeatherTool {

    @Tool("Gets the weather forecast for a specific location")
    public String getWeather(
        @P("The city name, e.g., 'Paris' or 'New York'") String city, 
        @P("The unit of temperature: 'C' for Celsius, 'F' for Fahrenheit") String unit
    ) {
        // Call actual weather API here...
        return "It is currently 25 degrees " + unit + " in " + city;
    }
}
```

## Real-World Use Cases

While a calculator is a simple example, this pattern is incredibly powerful for enterprise applications:

-   **Database Access:** Create a tool `findCustomerByEmail(String email)` that runs a SQL query. The AI can then answer "What is the status of Bob's last order?" by looking up the data dynamically.
-   **API Gateways:** Create tools that wrap external REST APIs (e.g., Stripe, Jira, or a Weather API). The LLM becomes an orchestrator that calls these services based on user intent.
-   **Legacy Code:** Wrap complex, legacy business logic in a `@Tool` method. You don't need to rewrite your business logic in Python; just expose your existing Java methods to the AI.

## Summary

By adding the `@Tool` annotation, you have transformed your application from a passive text generator into an **Agent** that can interact with the world.

-   `@Tool`: Exposes Java methods to the LLM.
-   **Descriptions**: Critical for helping the LLM understand *when* to use the tool.
-   **Automation**: LangChain4j handles the JSON serialization and execution loop automatically.

**Next Up:** In the next post, **“The MCP Client API,”** we will dive into the **Model Context Protocol (MCP)** and demonstrate how to integrate MCP clients in LangChain4j connecting to a broader ecosystem of standardized tools
