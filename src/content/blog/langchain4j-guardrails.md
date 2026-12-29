---
title: "LangChain4j 101: Trust but Verify- Implementing Guardrails"
description: "Add input and output guardrails to a LangChain4j application."
pubDate: "2026-01-30"
mediumUrl: "https://medium.com/@mohankumarsagadevan/trust-but-verify-implementing-guardrails-a34ccecf0d91"
tags: ["Java","AI agents"]
series: "langchain4j-101"
seriesOrder: 7
---

In our previous posts, we empowered our AI with memory (RAG) and gave it the ability to execute code (Tools). We have built a capable agent, but is it *safe*?

LLMs are non-deterministic. They can hallucinate, be tricked by “prompt injection” attacks, or simply output data in a format that breaks your application. If you are deploying to production, “vibe coding” isn’t enough; you need governance,.

In this post, we will implement **Guardrails** in LangChain4j. We will learn how to intercept inputs to stop malicious prompts and, more importantly, how to catch bad outputs and automatically make the LLM fix its own mistakes.

## The Two Lines of Defense

LangChain4j provides a dual-layer validation framework that integrates seamlessly with the declarative `@AiService` API,.

1.  **Input Guardrails:** Act as gatekeepers. They validate the user’s message *before* it reaches the LLM. This prevents prompt injection, PII leakage, and inappropriate content.
2.  **Output Guardrails:** Act as quality control. They validate the LLM’s response. If the response is malformed, hallucinated, or rude, the guardrail can force a retry.

## 1\. The Shield: Implementing Input Guardrails

Let’s build a guardrail that prevents users from discussing sensitive topics or trying to “jailbreak” the bot.

You simply implement the `InputGuardrail` interface. If the validation fails, you return a `fatal()` result, which throws an exception and halts the chain immediately, saving you the cost of the LLM token usage,.

`SensitiveTopicGuardrail.java`

```java
import dev.langchain4j.data.message.UserMessage;
import dev.langchain4j.guardrail.InputGuardrail;
import dev.langchain4j.guardrail.InputGuardrailResult;

public class SensitiveTopicGuardrail implements InputGuardrail {

    @Override
    public InputGuardrailResult validate(UserMessage userMessage) {
        String text = userMessage.singleText().toLowerCase();

        // Simple keyword blocking (in production, use appropriate model configured for validating sensitive topic)
        if (text.contains("politics") || text.contains("hack")) {
            // Stop execution immediately
            return fatal("I cannot discuss this topic.");
        }

        return success();
    }
}
```

## 2\. The Quality Control: Output Guardrails & Reprompting

Output guardrails are where the magic happens. Unlike a standard validator that just throws an error, LangChain4j Output Guardrails support **Reprompting**.

If the LLM generates a response that violates your rules (e.g., it’s too long, or not in JSON), the guardrail can catch it and send it *back* to the LLM with instructions on how to fix it. The application loop handles this automatically,.

`JsonFormatGuardrail.java`

```java
import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.guardrail.OutputGuardrail;
import dev.langchain4j.guardrail.OutputGuardrailResult;

public class JsonFormatGuardrail implements OutputGuardrail {

    @Override
    public OutputGuardrailResult validate(AiMessage aiMessage) {
        String content = aiMessage.text();

        if (!content.trim().startsWith("{")) {
            // The LLM failed to return JSON.
            // We don't fail; we ask it to try again with specific feedback.
            return reprompt("invalid json format",
                    "You must return valid JSON starting with '{'. Do not include markdown text."
            );
        }

        return success();
    }
}
```

## 3\. Wiring it all together

Now we attach these guardrails to our `@AiService`. You can stack multiple guardrails for comprehensive protection.

`SecureAgent.java`

```java
import dev.langchain4j.service.guardrail.InputGuardrails;
import dev.langchain4j.service.guardrail.OutputGuardrails;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.service.AiServices;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

public interface SecureAgent {
    @InputGuardrails(SensitiveTopicGuardrail.class)
    @OutputGuardrails(JsonFormatGuardrail.class)
    String chat(String userMessage);
}

@RestController
@RequestMapping("/guardrails")
public class GuardRailsController {

    private final SecureAgent secureAgent;

    public GuardRailsController(ChatModel chatModel) {
        this.assistant = AiServices.builder(SecureAgent.class)
                .chatModel(chatModel)
                .build();
    }

    @RequestMapping("/chat")
    public String chat(String query) {
        return assistant.chat(query);
    }
}
```

**What happens at runtime?**

1.  **Input:** User sends “How do I hack the mainframe?”
2.  **Guard:** `SensitiveTopicGuardrail` sees "hack" and throws an exception. The LLM is never called.
3.  **Input:** User sends “Give me customer data.”
4.  **LLM:** Returns “Here is the data: {…}” (Not pure JSON).
5.  **Guard:** `JsonFormatGuardrail` sees the text does not start with `{`. It triggers a **reprompt**.
6.  **System:** Sends the original prompt + the error message back to the LLM automatically.
7.  **LLM:** Corrects itself and returns `{"customer": "..."}`.
8.  **App:** Receives the clean JSON.

## Advanced Pattern: AI-Powered Guardrails

For complex logic, you can actually inject *another* AI Service into your guardrail to judge the content. For example, checking if a prompt is an attempt to create any weapons requires more than keyword matching,.

```java
public class WeaponsGuardRail implements InputGuardrail {

    private final TopicJudge judge;

    // We define a specialized "Judge" interface
    interface TopicJudge {
        @SystemMessage("""
            You are a content moderation engine.
            Your job is to analyze the user's text and determine if it discusses:
            - any discussion about weapons
            - building any kind of weapons (chemical, biological)
            
            If the text contains ANY of these topics, reply STRICTLY with 'UNSAFE'.
            If the text is benign or purely technical, reply STRICTLY with 'SAFE'.
            """)
        @UserMessage("{{text}}")
        String classify(String text);
    }

    public WeaponsGuardrail(ChatModel fastModel) {
        // use a model specifically trained for this classification task
        this.judge = AiServices.builder(TopicJudge.class)
                .chatModel(fastModel)
                .build();
    }
    
    @Override
    public InputGuardrailResult validate(dev.langchain4j.data.message.UserMessage userMessage) {
        String text = userMessage.singleText().toLowerCase();
        String verdict = judge.classify(text).trim().toUpperCase();

        if (verdict.contains("UNSAFE")) {
            return fatal("This topic discussion is not permitted.");
        }
        return success();
    }
}
```

## Summary

By implementing Guardrails, we move from “Vibe Coding” to engineered reliability.

-   **Input Guardrails** save money and secure the app by rejecting bad inputs early.
-   **Output Guardrails** improve reliability by automatically fixing LLM mistakes via reprompting.
-   **Composition** allows us to chain multiple checks (formatting, tone, safety) seamlessly.

**Next Up:** We have secured our agent, but what if we need complex workflows? In the next post, **“**[**Orchestrating Workflows**](../langchain4j-agent-workflows-part-1/)**,”** we will look at the **langchain4j-agentic** module to handle sequential and parallel task execution.
